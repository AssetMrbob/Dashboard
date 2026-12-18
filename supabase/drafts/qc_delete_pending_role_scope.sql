-- Extend pending QC withdrawal to the same-team Leader and SPV. No data migration.
-- R2 cleanup remains scoped to the submission creator, not the deleting reviewer.
create or replace function qc_cancel_private.delete_pending(p_item uuid,p_expected timestamptz)
returns void language plpgsql security definer set search_path='' as $fn$
declare it public.qc_items; rd public.qc_rounds; actor uuid:=auth.uid(); actor_profile public.profiles; k text; v public.qc_design_versions; version_ids uuid[];
begin
  select * into actor_profile from public.profiles p where p.id=actor and p.active and not p.qa_only;
  if actor is null or not found then
    raise exception 'Akses ditolak' using errcode='42501';
  end if;
  -- The review/resubmit functions acquire this same lock before updating rounds.
  select * into it from public.qc_items where id=p_item for update;
  if not found or it.qa_only or not (
    it.creator_id=actor or actor_profile.role='super_admin' or
    (actor_profile.role='leader' and actor_profile.team_id is not null and it.team_id is not null
      and actor_profile.team_id=it.team_id)
  ) then raise exception 'Akses ditolak' using errcode='42501';end if;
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

  k:=qc_cancel_private.video_key(rd.file_url);
  if it.type='video' and k is not null and split_part(k,'/',2)=it.creator_id::text then
   perform pg_advisory_xact_lock(hashtextextended('qc-cancel-video:'||k,0));
   if not exists(select 1 from public.qc_rounds x where x.item_id<>it.id and qc_cancel_private.video_key(x.file_url)=k) then
    insert into qc_cancel_private.media_queue(object_key,item_id,final_after) values(k,it.id,now()+interval '1 hour') on conflict do nothing;
   end if;
  end if;
  -- Lock versions before detaching bundles. Shared assets stay untouched.
  select array_agg(distinct a.version_id) into version_ids from public.qc_design_bundle_assets a join public.qc_design_bundles b on b.id=a.bundle_id where b.item_id=it.id;
  perform 1 from public.qc_design_versions where id=any(version_ids) order by id for update;
  delete from public.qc_design_bundle_assets a using public.qc_design_bundles b where a.bundle_id=b.id and b.item_id=it.id;
  delete from public.qc_design_bundles where item_id=it.id;
  for v in select * from public.qc_design_versions where id=any(version_ids) and owner_id=it.creator_id and status='ready' loop
   if not exists(select 1 from public.qc_design_bundle_assets where version_id=v.id) and v.object_key ~ ('^qc-design/'||it.creator_id::text||'/'||v.id::text||'/[0-9a-f-]{36}$') then
    update public.qc_design_versions set status='deleting' where id=v.id;
    insert into qc_cancel_private.media_queue(object_key,item_id,version_id,final_after) values
      (v.object_key,it.id,v.id,now()),('qc-design-stage/'||it.creator_id::text||'/'||v.id::text,it.id,v.id,now()+interval '1 hour') on conflict do nothing;
   end if;
  end loop;
  -- Only exact submission links can be removed unambiguously. Leave naskah notifications
  -- referring to the source document untouched rather than guessing from title.
  delete from public.notifications where kind='qc_submission' and link='/qc?item='||it.id::text
    and user_id=it.target_leader_id;
  -- Cascades only to the untouched QC round; existing audit triggers retain the history.
  -- No external source files, content_items, ad_scripts, to-do, KPI or scores are mutated.
  delete from public.qc_items where id=it.id;
end $fn$;
