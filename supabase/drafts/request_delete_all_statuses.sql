-- Allow deletion in every request status; preserve role, team, parent cascade and QC safeguards.
begin;
create or replace function public.guard_delete_request_project() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.request_id is not null and (
    auth.uid() is null or not public.can_manage_marketing_requests()
    or (not public.is_super_admin() and old.team_id is distinct from public.my_team_id())
    or pg_trigger_depth() < 2
    or exists(select 1 from public.marketing_requests where id=old.request_id)
  ) then raise exception 'Hapus request induk melalui aksi Hapus request & project' using errcode='42501'; end if;
  return old;
end $$;
revoke all on function public.guard_delete_request_project() from public, anon, authenticated;

create or replace function public.delete_marketing_request(p_request uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r public.marketing_requests; p public.projects; doc_id uuid; doc_pattern text; qc_ids uuid[];
begin
  if auth.uid() is null or not public.can_manage_marketing_requests() then
    raise exception 'Hanya SPV atau Leader Marketing dapat menghapus request' using errcode='42501';
  end if;
  select * into r from public.marketing_requests where id=p_request for update;
  if not found then raise exception 'Request tidak ditemukan'; end if;
  select * into p from public.projects where request_id=r.id for update;
  if found and not public.is_super_admin() and p.team_id is distinct from public.my_team_id() then
    raise exception 'Project terkait harus dapat dikelola' using errcode='42501';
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
