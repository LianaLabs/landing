-- Read approximate article view totals in one service-role-only query.
create or replace function public.get_blog_post_view_counts(p_slugs text[])
returns table (slug text, views bigint)
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select view_rows.slug, count(*)::bigint as views
    from public.blog_post_views as view_rows
    where view_rows.slug = any(p_slugs)
    group by view_rows.slug;
$$;

revoke all on function public.get_blog_post_view_counts(text[])
  from public, anon, authenticated;
grant execute on function public.get_blog_post_view_counts(text[]) to service_role;
