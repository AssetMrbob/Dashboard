-- Draft: review and apply only after disposable RLS tests; no KPI formula changes.
create schema if not exists qc_cancel_private;
revoke all on schema qc_cancel_private from public,anon,authenticated;
grant usage on schema qc_cancel_private to authenticated;

create table qc_cancel_private.media_queue (
 object_key text primary key,item_id uuid not null,version_id uuid,
 final_after timestamptz not null default now(),retry_after timestamptz not null default now(),deleted_at timestamptz
);
alter table qc_cancel_private.media_queue enable row level security;
revoke all on qc_cancel_private.media_queue from public,anon,authenticated;

create function qc_cancel_private.decode_ascii(p text) returns text language plpgsql immutable set search_path='' as $fn$
declare result text:=''; i int:=1; part text; n int;
begin
 while i<=length(p) loop
  part:=substring(p from i for 3);
  if part ~ '^%[0-9a-fA-F]{2}$' then
   n:=get_byte(decode(substring(part from 2),'hex'),0);
   if n=0 or n>127 then return null;end if;
   result:=result||chr(n);i:=i+3;
  else
   result:=result||case substring(p from i for 1) when '+' then ' ' else substring(p from i for 1) end;i:=i+1;
  end if;
 end loop;
 return result;
end $fn$;
create function qc_cancel_private.video_key(p_url text) returns text language plpgsql immutable set search_path='' as $fn$
declare part text; k text; q text;
begin
 q:=substring(split_part(p_url,'#',1) from '\?(.*)$');
 foreach part in array string_to_array(coalesce(q,''),'&') loop
  if qc_cancel_private.decode_ascii(split_part(part,'=',1))='qcv' then
   k:=qc_cancel_private.decode_ascii(substring(part from position('=' in part)+1));
   if k ~ '^qc/[0-9a-f-]{36}/[0-9a-f-]{36}-[A-Za-z0-9._-]{1,110}$' then return k;end if;
   return null;
  end if;
 end loop;
 return null;
end $fn$;
revoke all on function qc_cancel_private.decode_ascii(text),qc_cancel_private.video_key(text) from public,anon,authenticated;
-- Tombstone, then remove; new rounds cannot refer to a queued or deleted video.
create function qc_cancel_private.guard_video_ref() returns trigger language plpgsql security definer set search_path='' as $fn$
declare k text:=qc_cancel_private.video_key(new.file_url);
begin
 if k is null then return new;end if;
 perform pg_advisory_xact_lock(hashtextextended('qc-cancel-video:'||k,0));
 if exists(select 1 from qc_cancel_private.media_queue where object_key=k) then raise exception 'Video sudah dihapus; unggah ulang';end if;
 return new;
end $fn$;
revoke all on function qc_cancel_private.guard_video_ref() from public,anon,authenticated;
create trigger qc_cancel_video_guard before insert or update of file_url on public.qc_rounds for each row execute function qc_cancel_private.guard_video_ref();

create function qc_cancel_private.pending_media(p_token text,p_item uuid,p_limit int) returns table(object_key text) language plpgsql security definer set search_path='' as $fn$
begin
 perform qc_design_private.check_token(p_token);
 return query select m.object_key from qc_cancel_private.media_queue m where m.deleted_at is null and m.retry_after<=now() and (p_item is null or m.item_id=p_item) order by m.retry_after,m.object_key limit greatest(1,least(coalesce(p_limit,50),100));
end $fn$;
create function qc_cancel_private.mark_media(p_token text,p_key text) returns boolean language plpgsql security definer set search_path='' as $fn$
declare v uuid;
begin
 perform qc_design_private.check_token(p_token);
 update qc_cancel_private.media_queue m set deleted_at=case when now()>=m.final_after then now() else null end,retry_after=greatest(now(),m.final_after) where m.object_key=p_key and m.deleted_at is null returning m.version_id into v;
 if not found then return exists(select 1 from qc_cancel_private.media_queue where object_key=p_key and deleted_at is not null);end if;
 if v is not null and not exists(select 1 from qc_cancel_private.media_queue where version_id=v and deleted_at is null) then
  update public.qc_design_versions set status='deleted',object_key=null,stage_cleaned_at=now() where id=v and status='deleting';
 end if;
 return true;
end $fn$;
revoke all on function qc_cancel_private.pending_media(text,uuid,int),qc_cancel_private.mark_media(text,text) from public,anon,authenticated;
grant usage on schema qc_cancel_private to anon;
grant execute on function qc_cancel_private.pending_media(text,uuid,int),qc_cancel_private.mark_media(text,text) to anon;
create function public.qc_cancel_pending_media(p_token text,p_item uuid,p_limit int) returns table(object_key text) language sql security invoker set search_path='' as $fn$ select * from qc_cancel_private.pending_media(p_token,p_item,p_limit) $fn$;
create function public.qc_cancel_mark_media(p_token text,p_key text) returns boolean language sql security invoker set search_path='' as $fn$ select qc_cancel_private.mark_media(p_token,p_key) $fn$;
revoke all on function public.qc_cancel_pending_media(text,uuid,int),public.qc_cancel_mark_media(text,text) from public,anon,authenticated;
grant execute on function public.qc_cancel_pending_media(text,uuid,int),public.qc_cancel_mark_media(text,text) to anon;

create function qc_cancel_private.delete_pending(p_item uuid,p_expected timestamptz)
returns void language plpgsql security definer set search_path='' as $fn$
declare it public.qc_items; rd public.qc_rounds; actor uuid:=auth.uid(); k text; v public.qc_design_versions; version_ids uuid[];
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

  k:=qc_cancel_private.video_key(rd.file_url);
  if it.type='video' and k is not null and split_part(k,'/',2)=actor::text then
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
  for v in select * from public.qc_design_versions where id=any(version_ids) and owner_id=actor and status='ready' loop
   if not exists(select 1 from public.qc_design_bundle_assets where version_id=v.id) and v.object_key ~ ('^qc-design/'||actor::text||'/'||v.id::text||'/[0-9a-f-]{36}$') then
    update public.qc_design_versions set status='deleting' where id=v.id;
    insert into qc_cancel_private.media_queue(object_key,item_id,version_id,final_after) values
      (v.object_key,it.id,v.id,now()),('qc-design-stage/'||actor::text||'/'||v.id::text,it.id,v.id,now()+interval '1 hour') on conflict do nothing;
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
revoke all on function qc_cancel_private.delete_pending(uuid,timestamptz) from public,anon,authenticated;
grant execute on function qc_cancel_private.delete_pending(uuid,timestamptz) to authenticated;

create function public.qc_delete_pending(p_item uuid,p_expected timestamptz)
returns void language sql security invoker set search_path='' as $fn$
  select qc_cancel_private.delete_pending(p_item,p_expected)
$fn$;
revoke all on function public.qc_delete_pending(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.qc_delete_pending(uuid,timestamptz) to authenticated;
