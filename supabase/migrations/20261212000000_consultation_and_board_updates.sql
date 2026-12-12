-- Guided consultation sessions (email at start + server access key + OTP merge),
-- contact-form submissions, request-board status, and visitor-UUID empathy.
-- All access goes through Edge Functions with the service role; anon receives
-- no direct table or RPC access. Apply this migration before deploying the
-- updated chat-inbox / public-content functions (they send policy version
-- 2026-12-12 and select the new board columns).

-- ---------------------------------------------------------------------------
-- Request board: status, finished-tool link, empathy
-- ---------------------------------------------------------------------------

alter table public.tool_requests
  add column if not exists status text not null default 'reviewing'
    check (status in ('reviewing', 'planned', 'done', 'unavailable')),
  add column if not exists tool_url text
    check (tool_url is null or tool_url ~* '^https?://[^[:space:]]+$');

create table if not exists public.tool_request_empathy (
  request_id uuid not null references public.tool_requests(id) on delete cascade,
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  primary key (request_id, visitor_hash)
);

alter table public.tool_request_empathy enable row level security;
revoke all on table public.tool_request_empathy from public, anon, authenticated;
grant all on table public.tool_request_empathy to service_role;

create or replace function public.record_tool_request_empathy(
  p_request_id uuid,
  p_visitor_hash text,
  p_actor_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_recent_count integer;
  v_inserted integer;
  v_count bigint;
begin
  if p_visitor_hash !~ '^[0-9a-f]{64}$' or p_actor_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  if not exists (select 1 from public.tool_requests where id = p_request_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_actor_hash || ':empathy', 0));
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text || ':' || p_visitor_hash, 0));

  if exists (
    select 1 from public.tool_request_empathy
    where request_id = p_request_id and visitor_hash = p_visitor_hash
  ) then
    v_inserted := 0;
  else
    delete from public.public_action_events
      where created_at < now() - interval '24 hours';
    select count(*) into v_recent_count
      from public.public_action_events
      where actor_hash = p_actor_hash
        and action = 'empathy'
        and created_at > now() - interval '1 hour';
    if v_recent_count >= 30 then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
    insert into public.public_action_events (actor_hash, action)
      values (p_actor_hash, 'empathy');
    insert into public.tool_request_empathy (request_id, visitor_hash)
      values (p_request_id, p_visitor_hash)
      on conflict (request_id, visitor_hash) do nothing;
    get diagnostics v_inserted = row_count;
  end if;

  select count(*) into v_count
    from public.tool_request_empathy
    where request_id = p_request_id;
  return jsonb_build_object('count', v_count, 'reacted', v_inserted = 1);
end;
$$;

revoke all on function public.record_tool_request_empathy(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.record_tool_request_empathy(uuid, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Rate-limit event actions + policy version bump for create_tool_request
-- ---------------------------------------------------------------------------

alter table public.public_action_events
  drop constraint if exists public_action_events_action_check;

alter table public.public_action_events
  add constraint public_action_events_action_check
  check (action in ('request', 'reply', 'blog_view', 'contact', 'empathy', 'otp', 'session'));

drop function if exists public.create_tool_request(
  text, text, text, text, text, boolean, boolean, boolean, boolean, text
);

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
    or p_policy_version is distinct from '2026-12-12' then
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

-- ---------------------------------------------------------------------------
-- Guided consultation: sessions, messages, OTP, submissions
-- Email typed at consultation start is a reply contact only, never a
-- credential. Access requires the server-issued secret key; only its
-- SHA-256 hash is stored. Email becomes linked to a session only after a
-- successful Resend OTP verification for that email.
-- ---------------------------------------------------------------------------

create table if not exists public.consultation_sessions (
  id uuid primary key default gen_random_uuid(),
  access_key_hash text not null unique check (access_key_hash ~ '^[0-9a-f]{64}$'),
  email text,
  email_verified_at timestamptz,
  locale text check (locale is null or locale in ('ko', 'en')),
  status text not null default 'open' check (status in ('open', 'submitted')),
  submitted_at timestamptz,
  ai_usage_count integer not null default 0 check (ai_usage_count >= 0),
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);

create table if not exists public.consultation_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.consultation_sessions(id) on delete cascade,
  client_id text not null check (char_length(client_id) between 1 and 128),
  role text not null check (role in ('user', 'agent', 'system')),
  kind text not null default 'note' check (kind in ('step', 'answer', 'note', 'system')),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  unique (session_id, client_id)
);

create index if not exists consultation_messages_session_created_idx
  on public.consultation_messages (session_id, created_at asc);

create table if not exists public.consultation_otps (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  attempts integer not null default 0 check (attempts >= 0),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists consultation_otps_email_created_idx
  on public.consultation_otps (email, created_at desc);

create table if not exists public.consultation_submissions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.consultation_sessions(id) on delete set null,
  client_id text not null unique check (char_length(client_id) between 1 and 128),
  kind text not null check (kind in ('consultation', 'contact')),
  payload jsonb not null,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.consultation_sessions enable row level security;
alter table public.consultation_messages enable row level security;
alter table public.consultation_otps enable row level security;
alter table public.consultation_submissions enable row level security;

revoke all on table
  public.consultation_sessions,
  public.consultation_messages,
  public.consultation_otps,
  public.consultation_submissions
from public, anon, authenticated;

grant all on table
  public.consultation_sessions,
  public.consultation_messages,
  public.consultation_otps,
  public.consultation_submissions
to service_role;

-- Atomically merge every OTP-verified session for one email into the
-- current session: messages move (deduplicated by client_id), usage sums
-- (never reset), the earliest submitted_at wins, and emptied source
-- sessions are removed. Unverified sessions are never touched.
create or replace function public.merge_consultation_sessions(
  p_current_session uuid,
  p_email text
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_source_ids uuid[];
  v_moved integer := 0;
  v_usage integer := 0;
  v_submitted timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended('merge:' || lower(btrim(p_email)), 0));

  select array_agg(id) into v_source_ids
    from public.consultation_sessions
    where id <> p_current_session
      and email = lower(btrim(p_email))
      and email_verified_at is not null;
  if v_source_ids is null then
    return 0;
  end if;

  select coalesce(sum(ai_usage_count), 0) into v_usage
    from public.consultation_sessions
    where id = any(v_source_ids);

  select min(submitted_at) into v_submitted
    from public.consultation_sessions
    where id = any(v_source_ids);

  with moved as (
    update public.consultation_messages as message
    set session_id = p_current_session
    where message.session_id = any(v_source_ids)
      and not exists (
        select 1
        from public.consultation_messages as existing
        where existing.session_id = p_current_session
          and existing.client_id = message.client_id
      )
    returning message.id
  )
  select count(*) into v_moved from moved;

  delete from public.consultation_messages
    where session_id = any(v_source_ids);

  update public.consultation_sessions
    set ai_usage_count = ai_usage_count + v_usage,
        submitted_at = case
          when submitted_at is null then v_submitted
          when v_submitted is null then submitted_at
          else least(submitted_at, v_submitted)
        end,
        status = case
          when submitted_at is not null or v_submitted is not null then 'submitted'
          else status
        end
    where id = p_current_session;

  delete from public.consultation_sessions
    where id = any(v_source_ids);

  return v_moved;
end;
$$;

revoke all on function public.merge_consultation_sessions(uuid, text)
  from public, anon, authenticated;
grant execute on function public.merge_consultation_sessions(uuid, text) to service_role;

-- Retention: unsubmitted sessions 7 days after last activity, submitted
-- sessions 1 year after submission, OTP rows 30 days. Existing board and
-- chat purge rules are superseded here for the new tables only.
create or replace function public.purge_consultation_data()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  delete from public.consultation_sessions
    where status = 'open'
      and last_activity_at < now() - interval '7 days';

  delete from public.consultation_sessions
    where status = 'submitted'
      and submitted_at is not null
      and submitted_at < now() - interval '1 year';

  delete from public.consultation_otps
    where created_at < now() - interval '30 days';
end;
$$;

revoke all on function public.purge_consultation_data()
  from public, anon, authenticated;
grant execute on function public.purge_consultation_data() to service_role;

do $$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid from cron.job where jobname = 'purge-consultation-data'
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'purge-consultation-data',
    '23 3 * * *',
    'select public.purge_consultation_data();'
  );
end;
$$;
