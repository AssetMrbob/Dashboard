-- Draft: review and apply only after disposable RLS tests; no KPI formula changes.
create schema if not exists qc_cancel_private;
revoke all on schema qc_cancel_private from public,anon,authenticated;
grant usage on schema qc_cancel_private to authenticated;

create function qc_cancel_private.delete_pending(p_item uuid,p_expected timestamptz)
returns void language plpgsql security definer set search_path='' as $fn$
declare it public.qc_items; rd public.qc_rounds; actor uuid:=auth.uid();
begin
  if actor is null or not exists(select 1 from public.profiles p where p.id=actor and p.active and not p.qa_only) then
    raise exception 'Akses ditolak' using errcode='42501';
  end if;
  -- The review/resubmit functions acquire this same lock before updating rounds.
  select * into it from public.qc_items where id=p_item for update;
  if not found or it.creator_id<>actor or it.qa_only then raise exception 'Akses ditolak' using errcode='42501';end if;
  if p_expected is null or it.updated_at is distinct from p_expected
      or it.status<>'menunggu' or it.layer<>1 or it.total_revisi<>0 or it.spv_total_revisi<>0
      or it.acc_at is not null or it.spv_acc_at is not null or it.forwarded_at is not null
      or it.jenis is not null or it.spv_jenis is not null then
    raise exception 'QC sudah berubah atau pernah dinilai';
  end if;
  select * into rd from public.qc_rounds where item_id=it.id and layer=1 and round_no=1 for update;
  if not found or rd.decision is not null or rd.reviewed_by is not null or rd.reviewed_at is not null
    or rd.jenis is not null or cardinality(rd.kategori)>0 or rd.keterangan<>'' or jsonb_array_length(rd.annotations)>0
    or (select count(*) from public.qc_rounds where item_id=it.id)<>1
    or exists(select 1 from public.qc_design_finished where item_id=it.id) then
    raise exception 'QC sudah pernah dinilai';
  end if;
  -- Detach submission-specific bundle references. Version rows are deliberately preserved:
  -- the existing orphan cleanup will only collect versions not referenced by any other bundle.
  delete from public.qc_design_bundle_assets a using public.qc_design_bundles b
    where a.bundle_id=b.id and b.item_id=it.id;
  delete from public.qc_design_bundles where item_id=it.id;
  -- Only exact submission links can be removed unambiguously. Leave naskah notifications
  -- referring to the source document untouched rather than guessing from title.
  delete from public.notifications where kind='qc_submission' and link='/qc?item='||it.id::text
    and user_id=it.target_leader_id;
  -- Cascades only to the untouched QC round; existing audit triggers retain the history.
  -- No external media, content_items, ad_scripts, to-do, KPI or scores are mutated.
  delete from public.qc_items where id=it.id;
end $fn$;
revoke all on function qc_cancel_private.delete_pending(uuid,timestamptz) from public,anon,authenticated;
grant execute on function qc_cancel_private.delete_pending(uuid,timestamptz) to authenticated;

create function public.qc_delete_pending(p_item uuid,p_expected timestamptz)
returns void language sql security invoker set search_path='' as $fn$
  select qc_cancel_private.delete_pending(p_item,p_expected)
$fn$;
revoke all on function public.qc_delete_pending(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.qc_delete_pending(uuid,timestamptz) to authenticated;
