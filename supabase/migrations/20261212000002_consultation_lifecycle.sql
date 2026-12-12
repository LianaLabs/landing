-- Keep the existing daily cron job. A contact has no session, and an old
-- merge may already have set session_id to null. Bound those rows by their
-- own timestamps as well as removing payloads of expired sessions.
create or replace function public.purge_consultation_data()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_expired uuid[];
begin
  select array_agg(id) into v_expired from (
    select id from public.consultation_sessions
      where (status = 'open' and last_activity_at <= now() - interval '7 days')
         or (status = 'submitted' and submitted_at <= now() - interval '1 year')
         or (submitted_at is null and expires_at <= now())
      for update
  ) as expired;

  delete from public.consultation_submissions
    where session_id = any(v_expired)
       or created_at <= now() - interval '1 year'
       or (session_id is null and kind = 'consultation' and emailed_at is null
           and created_at <= now() - interval '7 days');

  delete from public.consultation_sessions where id = any(v_expired);
  delete from public.consultation_otps where created_at <= now() - interval '30 days';
end;
$$;

-- A replay, its activity timestamp and its acknowledgement must agree.
-- The session row lock also serializes a save with key rotation or submission.
create or replace function public.save_consultation_flow(
  p_key_hash text, p_locale text, p_events jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_session public.consultation_sessions;
  v_saved integer;
begin
  update public.consultation_sessions
    set last_activity_at = greatest(last_activity_at, now()),
        expires_at = case when status = 'open'
          then greatest(last_activity_at, now()) + interval '7 days'
          else submitted_at + interval '1 year' end,
        locale = coalesce(p_locale, locale)
    where access_key_hash = p_key_hash and expires_at > now()
    returning * into v_session;
  if not found then return null; end if;

  insert into public.consultation_messages (session_id, client_id, role, kind, body, created_at)
    select v_session.id, event->>'client_id', event->>'role', event->>'kind', event->>'body',
           v_session.last_activity_at + ordinal * interval '1 microsecond'
    from jsonb_array_elements(p_events) with ordinality as events(event, ordinal)
    on conflict (session_id, client_id) do nothing;
  get diagnostics v_saved = row_count;
  return jsonb_build_object('saved', v_saved, 'expiresAt', v_session.expires_at);
end;
$$;

-- Link and rotate inside the same transaction as the merge. An expired,
-- unverified, or differently addressed source cannot contribute any data.
drop function if exists public.merge_consultation_sessions(uuid, text);
create or replace function public.merge_consultation_sessions(
  p_key_hash text, p_email text, p_new_key_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_session public.consultation_sessions;
  v_sources uuid[];
  v_moved integer;
  v_usage integer;
  v_submitted timestamptz;
  v_messages jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('merge:' || p_email, 0));
  select * into v_session from public.consultation_sessions
    where access_key_hash = p_key_hash and email = p_email and expires_at > now()
    for update;
  if not found then return null; end if;

  select array_agg(id), coalesce(sum(ai_usage_count), 0), min(submitted_at)
    into v_sources, v_usage, v_submitted
    from (
      select id, ai_usage_count, submitted_at from public.consultation_sessions
        where id <> v_session.id and email = p_email and email_verified_at is not null
          and expires_at > now()
          and (submitted_at is null or submitted_at + interval '1 year' > now())
        for update
    ) as sources;

  insert into public.consultation_messages (session_id, client_id, role, kind, body, created_at)
    select v_session.id, client_id, role, kind, body, created_at
    from public.consultation_messages where session_id = any(v_sources)
    order by created_at, id
    on conflict (session_id, client_id) do nothing;
  get diagnostics v_moved = row_count;

  update public.consultation_submissions set session_id = v_session.id
    where session_id = any(v_sources);
  delete from public.consultation_sessions where id = any(v_sources);

  v_submitted := least(v_session.submitted_at, v_submitted);
  update public.consultation_sessions
    set access_key_hash = p_new_key_hash,
        email_verified_at = now(),
        last_activity_at = now(),
        ai_usage_count = ai_usage_count + v_usage,
        status = case when v_submitted is null then 'open' else 'submitted' end,
        submitted_at = v_submitted,
        expires_at = coalesce(v_submitted + interval '1 year', now() + interval '7 days')
    where id = v_session.id
    returning * into v_session;

  select jsonb_agg(to_jsonb(m) - 'session_id' order by created_at, id) into v_messages
    from public.consultation_messages m where session_id = v_session.id;
  return jsonb_build_object('merged', v_moved, 'expiresAt', v_session.expires_at,
                            'messages', coalesce(v_messages, '[]'::jsonb));
end;
$$;

-- A follow-up does not restart the retention clock. Mark the delivery and
-- transition its session together, even if a restore moved the submission.
create or replace function public.mark_consultation_emailed(p_submission_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_expires timestamptz;
begin
  -- Serialize with a merge and always lock sessions before submissions.
  perform pg_advisory_xact_lock(hashtextextended('merge:' || s.email, 0))
    from public.consultation_sessions s join public.consultation_submissions sub
      on sub.session_id = s.id where sub.id = p_submission_id;
  update public.consultation_sessions
    set status = 'submitted', submitted_at = coalesce(submitted_at, now()),
        expires_at = coalesce(submitted_at, now()) + interval '1 year'
    where id = (select session_id from public.consultation_submissions
                where id = p_submission_id and kind = 'consultation')
    returning expires_at into v_expires;
  if not found then return null; end if;

  update public.consultation_submissions
    set emailed_at = coalesce(emailed_at, now()) where id = p_submission_id;
  return jsonb_build_object('expiresAt', v_expires);
end;
$$;

-- Count and reserve before any external delivery. The per-address OTP
-- resend limit uses the same lock as verification so only one code is live.
create or replace function public.reserve_consultation_action(p_actor_hash text, p_action text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_limit integer := case p_action when 'session' then 20 when 'otp' then 10 when 'contact' then 5 end;
begin
  if v_limit is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor_hash || ':' || p_action, 0));
  if (select count(*) from public.public_action_events
        where actor_hash = p_actor_hash and action = p_action
          and created_at >= now() - interval '1 hour') >= v_limit then
    return false;
  end if;
  insert into public.public_action_events(actor_hash, action) values (p_actor_hash, p_action);
  return true;
end;
$$;

create or replace function public.issue_consultation_otp(p_email text, p_code_hash text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('otp-verify:' || p_email, 0));
  if (select count(*) from public.consultation_otps where email = p_email
        and created_at >= now() - interval '1 hour') >= 3 then
    return false;
  end if;
  update public.consultation_otps set consumed_at = now()
    where email = p_email and consumed_at is null;
  insert into public.consultation_otps(email, code_hash, expires_at)
    values (p_email, p_code_hash, now() + interval '5 minutes');
  return true;
end;
$$;

revoke all on function
  public.save_consultation_flow(text, text, jsonb),
  public.merge_consultation_sessions(text, text, text),
  public.mark_consultation_emailed(uuid),
  public.reserve_consultation_action(text, text),
  public.issue_consultation_otp(text, text)
from public, anon, authenticated;
grant execute on function
  public.save_consultation_flow(text, text, jsonb),
  public.merge_consultation_sessions(text, text, text),
  public.mark_consultation_emailed(uuid),
  public.reserve_consultation_action(text, text),
  public.issue_consultation_otp(text, text)
to service_role;
