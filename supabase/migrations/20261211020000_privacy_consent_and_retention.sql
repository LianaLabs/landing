-- Keep request-board contact details private and record required consent.
-- Contact email is erased one year after the public request is created.

alter table public.tool_requests
  add column if not exists author_email text,
  add column if not exists email_consent_at timestamptz,
  add column if not exists public_post_consent_at timestamptz,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists international_transfer_consent_at timestamptz,
  add column if not exists email_consent_version text;

alter table public.tool_requests
  drop constraint if exists tool_requests_author_email_format;

alter table public.tool_requests
  add constraint tool_requests_author_email_format
  check (
    author_email is null
    or author_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
  );

alter table if exists public.conversations
  add column if not exists privacy_consent_at timestamptz,
  add column if not exists international_transfer_consent_at timestamptz,
  add column if not exists privacy_notice_version text;

drop function if exists public.create_tool_request(text, text, text, text);

create or replace function public.create_tool_request(
  p_actor_hash text,
  p_author_name text,
  p_author_email text,
  p_title text,
  p_body text,
  p_terms_accepted boolean,
  p_public_post_consent boolean,
  p_email_consent boolean,
  p_international_transfer_consent boolean,
  p_policy_version text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_request public.tool_requests;
  v_recent_count integer;
begin
  if p_actor_hash !~ '^[0-9a-f]{64}$'
    or char_length(btrim(p_author_name)) not between 1 and 60
    or p_author_email is null
    or p_author_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
    or char_length(p_author_email) > 254
    or char_length(btrim(p_title)) not between 3 and 120
    or char_length(btrim(p_body)) not between 10 and 3000
    or p_terms_accepted is not true
    or p_public_post_consent is not true
    or p_email_consent is not true
    or p_international_transfer_consent is not true
    or p_policy_version is distinct from '2026-12-11' then
    raise exception 'invalid_request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_actor_hash, 0));
  delete from public.public_action_events
    where created_at < now() - interval '24 hours';

  select count(*) into v_recent_count
    from public.public_action_events
    where actor_hash = p_actor_hash
      and action = 'request'
      and created_at > now() - interval '1 hour';
  if v_recent_count >= 3 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  insert into public.public_action_events (actor_hash, action)
    values (p_actor_hash, 'request');
  insert into public.tool_requests (
    author_name,
    author_email,
    title,
    body,
    email_consent_at,
    public_post_consent_at,
    terms_accepted_at,
    international_transfer_consent_at,
    email_consent_version
  )
    values (
      btrim(p_author_name),
      lower(btrim(p_author_email)),
      btrim(p_title),
      btrim(p_body),
      now(),
      now(),
      now(),
      now(),
      p_policy_version
    )
    returning * into v_request;

  return to_jsonb(v_request);
end;
$$;

revoke all on function public.create_tool_request(
  text, text, text, text, text, boolean, boolean, boolean, boolean, text
) from public, anon, authenticated;
grant execute on function public.create_tool_request(
  text, text, text, text, text, boolean, boolean, boolean, boolean, text
) to service_role;

create or replace function public.purge_expired_personal_data()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  delete from public.public_action_events
    where created_at < now() - interval '24 hours';

  delete from public.blog_post_views
    where viewed_at < now() - interval '2 years';

  update public.tool_requests
    set author_email = null
    where author_email is not null
      and created_at < now() - interval '1 year';

  if to_regclass('public.conversations') is not null
    and to_regclass('public.messages') is not null then
    execute $purge$
      delete from public.conversations as conversation
        where conversation.created_at < now() - interval '1 year'
          and not exists (
            select 1
              from public.messages as message
              where message.conversation_id = conversation.id
                and message.created_at >= now() - interval '1 year'
          )
    $purge$;
  end if;
end;
$$;

revoke all on function public.purge_expired_personal_data()
  from public, anon, authenticated;
grant execute on function public.purge_expired_personal_data() to service_role;

create extension if not exists pg_cron with schema pg_catalog;

do $$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid from cron.job where jobname = 'purge-expired-personal-data'
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'purge-expired-personal-data',
    '17 3 * * *',
    'select public.purge_expired_personal_data();'
  );
end;
$$;
