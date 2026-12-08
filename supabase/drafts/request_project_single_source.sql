-- CANDIDATE: Request = parent; Project = execution projection.
-- Apply ONLY after QA on an isolated database. Generate a tracked migration using the Supabase CLI.
-- All existing regular Project / Naskah / QC behavior is unchanged.
begin;
-- Refuse to discard legacy project documents or silently resolve existing drift.
do $$ begin
  if exists(select 1 from public.projects p join public.marketing_requests r on r.id=p.request_id
    where coalesce(p.content,'[]'::jsonb)<>'[]'::jsonb
      or p.title is distinct from r.title or p.user_id is distinct from r.pic_id
      or p.deadline is distinct from r.requested_deadline)
    or exists(select 1 from public.ad_scripts a join public.marketing_requests r on r.id=a.request_id where a.title is distinct from r.title)
  then raise exception 'Request/Project memiliki isi atau metadata berbeda. Rekonsiliasi manual dulu; tidak ada data yang dihapus.';
  end if;
end $$;

create schema if not exists request_work_private;
revoke all on schema request_work_private from public, anon, authenticated;

-- Existing child links are unique. Change parent deletion semantics without deleting any rows now.
alter table public.projects drop constraint projects_request_id_fkey;
alter table public.projects add constraint projects_request_id_fkey foreign key(request_id)
  references public.marketing_requests(id) on delete cascade;

-- A child must never disappear independently. The parent RPC verifies role, team and completion.
-- On the FK cascade the deleted parent is no longer visible in this transaction.
create or replace function public.guard_delete_request_project() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.request_id is not null and (
    auth.uid() is null or not public.can_manage_marketing_requests()
    or (not public.is_super_admin() and old.team_id is distinct from public.my_team_id())
    or old.status::text <> 'selesai'
    or pg_trigger_depth() < 2
    or exists(select 1 from public.marketing_requests where id=old.request_id)
  ) then raise exception 'Hapus request induk melalui aksi Hapus request & project' using errcode='42501'; end if;
  return old;
end $$;
revoke all on function public.guard_delete_request_project() from public, anon, authenticated;

-- Parent is authoritative for title, main PIC and deadline; existing status triggers remain.
create or replace function request_work_private.guard_project_projection() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.marketing_requests;
begin
  if tg_op='UPDATE' and old.request_id is not null and new.request_id is distinct from old.request_id then
    raise exception 'Project request tidak boleh dilepas atau dipindah dari parent' using errcode='42501';
  end if;
  if new.request_id is null then return new; end if;
  select * into r from public.marketing_requests where id=new.request_id;
  if not found or new.title is distinct from r.title or new.user_id is distinct from r.pic_id
     or new.deadline is distinct from r.requested_deadline
  then raise exception 'Ubah judul, PIC dan deadline dari Request induk' using errcode='42501'; end if;
  if coalesce(new.content,'[]'::jsonb)<>'[]'::jsonb then
    raise exception 'Gunakan dokumen Request yang sama, bukan dokumen Project terpisah' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function request_work_private.guard_project_projection() from public, anon, authenticated;
drop trigger if exists zz_request_project_projection on public.projects;
create trigger zz_request_project_projection before insert or update on public.projects
  for each row execute function request_work_private.guard_project_projection();

-- ad_scripts is the existing canonical document; its ID, comments, QC links and shares are preserved.
create or replace function request_work_private.guard_document_projection() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' and old.request_id is not null and new.request_id is distinct from old.request_id then
    raise exception 'Dokumen request tidak boleh dipindah dari parent' using errcode='42501';
  end if;
  if new.request_id is not null and not exists(
    select 1 from public.marketing_requests r where r.id=new.request_id and r.title=new.title
  ) then raise exception 'Judul dokumen mengikuti Request induk' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function request_work_private.guard_document_projection() from public, anon, authenticated;
drop trigger if exists zz_request_document_projection on public.ad_scripts;
create trigger zz_request_document_projection before insert or update on public.ad_scripts
  for each row execute function request_work_private.guard_document_projection();

create or replace function request_work_private.sync_parent_metadata() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if row(new.title,new.pic_id,new.requested_deadline) is distinct from row(old.title,old.pic_id,old.requested_deadline) then
    update public.projects set title=new.title,user_id=new.pic_id,deadline=new.requested_deadline
      where request_id=new.id and row(title,user_id,deadline) is distinct from row(new.title,new.pic_id,new.requested_deadline);
    if new.title is distinct from old.title then
      update public.ad_scripts set title=new.title where request_id=new.id and title is distinct from new.title;
    end if;
  end if;
  return new;
end $$;
revoke all on function request_work_private.sync_parent_metadata() from public, anon, authenticated;
drop trigger if exists marketing_request_sync_parent_metadata on public.marketing_requests;
create trigger marketing_request_sync_parent_metadata after update of title,pic_id,requested_deadline on public.marketing_requests
  for each row execute function request_work_private.sync_parent_metadata();

-- Protect deletion of imported Requests from accidental resurrection on the next Sheets sync.
create table if not exists request_work_private.deleted_imports(
  external_source text not null, external_id text not null, deleted_at timestamptz not null default now(),
  primary key(external_source,external_id)
);
alter table request_work_private.deleted_imports enable row level security;
revoke all on request_work_private.deleted_imports from public, anon, authenticated;
create or replace function request_work_private.guard_deleted_import() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from request_work_private.deleted_imports d where d.external_source=new.external_source and d.external_id=new.external_id) then
    raise exception 'Request impor ini sudah dihapus permanen' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function request_work_private.guard_deleted_import() from public, anon, authenticated;
drop trigger if exists zz_request_deleted_import_guard on public.marketing_requests;
create trigger zz_request_deleted_import_guard before insert or update of external_source,external_id on public.marketing_requests
  for each row execute function request_work_private.guard_deleted_import();

create or replace function public.deleted_legacy_request_ids() returns text[]
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.can_manage_marketing_requests() then
    raise exception 'Tidak diizinkan' using errcode='42501';
  end if;
  return coalesce((select array_agg(external_id) from request_work_private.deleted_imports where external_source='sheet_2026'),'{}'::text[]);
end $$;
revoke all on function public.deleted_legacy_request_ids() from public, anon, authenticated;
grant execute on function public.deleted_legacy_request_ids() to authenticated;

-- One atomic deletion, regardless of the menu used. Keep audit_log for accountability.
-- QC is linked by document URL (not FK). Refuse deletion if a matching QC item also references another app document.
create or replace function public.delete_marketing_request(p_request uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r public.marketing_requests; p public.projects; doc_id uuid; doc_pattern text; qc_ids uuid[];
begin
  if auth.uid() is null or not public.can_manage_marketing_requests() then
    raise exception 'Hanya SPV atau Leader Marketing dapat menghapus request' using errcode='42501';
  end if;
  select * into r from public.marketing_requests where id=p_request for update;
  if not found then raise exception 'Request tidak ditemukan'; end if;
  if r.status <> 'selesai' then raise exception 'Request harus berstatus Selesai'; end if;
  select * into p from public.projects where request_id=r.id for update;
  if found and (p.status::text<>'selesai' or (not public.is_super_admin() and p.team_id is distinct from public.my_team_id())) then
    raise exception 'Project terkait harus selesai dan dapat dikelola' using errcode='42501';
  end if;
  select id into doc_id from public.ad_scripts where request_id=r.id for update;
  if doc_id is not null then
    doc_pattern := '/preview-dashboard/scripts-v3/ads/' || doc_id::text || '([/?#]|$)';
    select coalesce(array_agg(distinct qr.item_id),'{}'::uuid[]) into qc_ids
      from public.qc_rounds qr join public.qc_items qi on qi.id=qr.item_id
      where qi.type::text='naskah' and qr.file_url ~* doc_pattern;
    if exists(select 1 from public.qc_rounds qr where qr.item_id=any(qc_ids)
      and qr.file_url ~* '/preview-dashboard/scripts-v3/(ads/)?[0-9a-f-]{36}([/?#]|$)'
      and qr.file_url !~* doc_pattern) then
      raise exception 'QC terkait juga merujuk dokumen lain. Periksa sebelum menghapus.';
    end if;
    delete from public.qc_items where id=any(qc_ids);
    delete from public.script_shares where script_kind='ad' and script_id=doc_id;
  end if;
  if r.external_source is not null and r.external_id is not null then
    insert into request_work_private.deleted_imports(external_source,external_id)
      values(r.external_source,r.external_id) on conflict do nothing;
  end if;
  delete from public.marketing_requests where id=r.id;
  return found;
end $$;
revoke all on function public.delete_marketing_request(uuid) from public, anon, authenticated;
grant execute on function public.delete_marketing_request(uuid) to authenticated;
commit;
