-- Public tool-request board and privacy-minimal blog view counts.
-- All public reads and writes go through the public-content Edge Function.
-- Anonymous clients receive no direct table or RPC access.

create table if not exists public.tool_requests (
  id uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(author_name) between 1 and 60),
  title text not null check (char_length(title) between 3 and 120),
  body text not null check (char_length(body) between 10 and 3000),
  created_at timestamptz not null default now()
);

create table if not exists public.tool_request_replies (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.tool_requests(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 60),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists tool_requests_created_at_idx
  on public.tool_requests (created_at desc);

create index if not exists tool_request_replies_request_created_idx
  on public.tool_request_replies (request_id, created_at asc);

create table if not exists public.blog_post_views (
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  viewer_hash text not null check (viewer_hash ~ '^[0-9a-f]{64}$'),
  viewed_at timestamptz not null default now(),
  primary key (slug, viewer_hash)
);

create index if not exists blog_post_views_slug_viewed_idx
  on public.blog_post_views (slug, viewed_at desc);

create table if not exists public.public_action_events (
  id bigint generated always as identity primary key,
  actor_hash text not null check (actor_hash ~ '^[0-9a-f]{64}$'),
  action text not null check (action in ('request', 'reply', 'blog_view')),
  created_at timestamptz not null default now()
);

create index if not exists public_action_events_actor_action_created_idx
  on public.public_action_events (actor_hash, action, created_at desc);

create index if not exists public_action_events_created_at_idx
  on public.public_action_events (created_at);

alter table public.tool_requests enable row level security;
alter table public.tool_request_replies enable row level security;
alter table public.blog_post_views enable row level security;
alter table public.public_action_events enable row level security;

revoke all on table
  public.tool_requests,
  public.tool_request_replies,
  public.blog_post_views,
  public.public_action_events
from public, anon, authenticated;

grant all on table
  public.tool_requests,
  public.tool_request_replies,
  public.blog_post_views,
  public.public_action_events
to service_role;

create or replace function public.create_tool_request(
  p_actor_hash text,
  p_author_name text,
  p_title text,
  p_body text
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
    or char_length(btrim(p_title)) not between 3 and 120
    or char_length(btrim(p_body)) not between 10 and 3000 then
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
  insert into public.tool_requests (author_name, title, body)
    values (btrim(p_author_name), btrim(p_title), btrim(p_body))
    returning * into v_request;

  return to_jsonb(v_request);
end;
$$;

create or replace function public.create_tool_request_reply(
  p_actor_hash text,
  p_request_id uuid,
  p_author_name text,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_reply public.tool_request_replies;
  v_recent_count integer;
begin
  if p_actor_hash !~ '^[0-9a-f]{64}$'
    or char_length(btrim(p_author_name)) not between 1 and 60
    or char_length(btrim(p_body)) not between 1 and 2000 then
    raise exception 'invalid_request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_actor_hash, 0));
  delete from public.public_action_events
    where created_at < now() - interval '24 hours';

  select count(*) into v_recent_count
    from public.public_action_events
    where actor_hash = p_actor_hash
      and action = 'reply'
      and created_at > now() - interval '1 hour';
  if v_recent_count >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  insert into public.public_action_events (actor_hash, action)
    values (p_actor_hash, 'reply');
  insert into public.tool_request_replies (request_id, author_name, body)
    values (p_request_id, btrim(p_author_name), btrim(p_body))
    returning * into v_reply;

  return to_jsonb(v_reply);
end;
$$;

create or replace function public.record_blog_post_view(
  p_slug text,
  p_viewer_hash text,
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
  v_view_count bigint;
begin
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    or char_length(p_slug) > 100
    or p_viewer_hash !~ '^[0-9a-f]{64}$'
    or p_actor_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_actor_hash || ':blog_view', 0));
  perform pg_advisory_xact_lock(hashtextextended(p_slug || ':' || p_viewer_hash, 0));
  if not exists (
    select 1
      from public.blog_post_views
      where slug = p_slug and viewer_hash = p_viewer_hash
  ) then
    delete from public.public_action_events
      where created_at < now() - interval '24 hours';
    select count(*) into v_recent_count
      from public.public_action_events
      where actor_hash = p_actor_hash
        and action = 'blog_view'
        and created_at > now() - interval '1 hour';
    if v_recent_count < 60 then
      insert into public.public_action_events (actor_hash, action)
        values (p_actor_hash, 'blog_view');
      insert into public.blog_post_views (slug, viewer_hash)
        values (p_slug, p_viewer_hash)
        on conflict (slug, viewer_hash) do nothing;
      get diagnostics v_inserted = row_count;
    else
      v_inserted := 0;
    end if;
  else
    v_inserted := 0;
  end if;

  select count(*) into v_view_count
    from public.blog_post_views
    where slug = p_slug;
  return jsonb_build_object('views', v_view_count, 'counted', v_inserted = 1);
end;
$$;

revoke all on function public.create_tool_request(text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.create_tool_request_reply(text, uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.record_blog_post_view(text, text, text)
  from public, anon, authenticated;

grant execute on function public.create_tool_request(text, text, text, text) to service_role;
grant execute on function public.create_tool_request_reply(text, uuid, text, text) to service_role;
grant execute on function public.record_blog_post_view(text, text, text) to service_role;
