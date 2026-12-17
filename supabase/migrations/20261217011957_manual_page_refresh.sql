-- DRAFT ONLY. Apply only after owner approval; no existing RLS policy is changed.
create table public.dashboard_comment_versions (
  kind text not null check (kind in ('qc', 'content', 'ad')),
  item_id uuid not null,
  revision bigint not null default 1,
  primary key (kind, item_id)
);

alter table public.dashboard_comment_versions enable row level security;
revoke all on public.dashboard_comment_versions from public, anon, authenticated;
grant select on public.dashboard_comment_versions to authenticated;
create policy dashboard_comment_versions_read on public.dashboard_comment_versions
  for select to authenticated using (
    (kind = 'qc' and exists (select 1 from public.qc_items where id = item_id)) or
    (kind = 'content' and exists (select 1 from public.content_items where id = item_id)) or
    (kind = 'ad' and exists (select 1 from public.ad_scripts where id = item_id))
  );

create schema if not exists dashboard_page_private;
revoke all on schema dashboard_page_private from public, anon, authenticated;
create function dashboard_page_private.mark_comment_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare k text; target_id uuid;
begin
  if tg_table_name = 'qc_rounds' then
    if old.decision is null or new.decision is null or
       new.annotations is not distinct from old.annotations then return new; end if;
    k := 'qc'; target_id := new.item_id;
  elsif tg_table_name = 'script_comments' then
    k := 'content'; target_id := case when tg_op = 'DELETE' then old.content_id else new.content_id end;
  elsif tg_table_name = 'ad_script_comments' then
    k := 'ad'; target_id := case when tg_op = 'DELETE' then old.script_id else new.script_id end;
  else
    raise exception 'Unsupported comment table';
  end if;
  insert into public.dashboard_comment_versions(kind, item_id, revision)
  values (k, target_id, 1)
  on conflict (kind, item_id) do update
    set revision = public.dashboard_comment_versions.revision + 1;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke all on function dashboard_page_private.mark_comment_change() from public, anon, authenticated;

create trigger dashboard_qc_comment_mark after update of annotations on public.qc_rounds
  for each row execute function dashboard_page_private.mark_comment_change();
create trigger dashboard_script_comment_mark after insert or update or delete on public.script_comments
  for each row execute function dashboard_page_private.mark_comment_change();
create trigger dashboard_ad_comment_mark after insert or update or delete on public.ad_script_comments
  for each row execute function dashboard_page_private.mark_comment_change();

-- One small RPC per opened item. Each lookup uses a primary key and existing RLS.
create function public.dashboard_open_page_versions(p_kind text, p_id uuid, p_qc_id uuid default null)
returns table(document_version timestamptz, comment_revision bigint,
              qc_version timestamptz, qc_comment_revision bigint)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_kind = 'content' then
    select updated_at into document_version from public.content_items where id = p_id;
  elsif p_kind = 'ad' then
    select updated_at into document_version from public.ad_scripts where id = p_id;
  elsif p_kind = 'qc' then
    select updated_at into document_version from public.qc_items where id = p_id;
  else
    raise exception 'Invalid page kind' using errcode = '22023';
  end if;
  select revision into comment_revision from public.dashboard_comment_versions
    where kind = p_kind and item_id = p_id;
  if p_qc_id is not null and p_kind <> 'qc' then
    select updated_at into qc_version from public.qc_items where id = p_qc_id;
    select revision into qc_comment_revision from public.dashboard_comment_versions
      where kind = 'qc' and item_id = p_qc_id;
  end if;
  return next;
end $$;
revoke all on function public.dashboard_open_page_versions(text, uuid, uuid) from public, anon;
grant execute on function public.dashboard_open_page_versions(text, uuid, uuid) to authenticated;
