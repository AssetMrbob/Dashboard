set local lock_timeout='3s';
-- One qc_items row and one existing qc_rounds row per round, independent of asset count.
-- Immutable bundles identify ordered asset versions through qc_rounds.file_url.
create schema if not exists qc_design_private;
revoke all on schema qc_design_private from public, anon;
grant usage on schema qc_design_private to authenticated, service_role, anon;
create table qc_design_private.server_config (
 singleton boolean primary key default true check(singleton),
 token_hash bytea not null check(octet_length(token_hash)=32)
);
alter table qc_design_private.server_config enable row level security;
revoke all on qc_design_private.server_config from public,anon,authenticated,service_role;
create function qc_design_private.check_token(p_token text)
returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_token is null or length(p_token)<>64 or not exists(
  select 1 from qc_design_private.server_config c where c.singleton and c.token_hash=sha256(convert_to(p_token,'UTF8'))
 ) then raise exception 'Akses penyimpanan ditolak' using errcode='42501';end if;
end $$;
revoke all on function qc_design_private.check_token(text) from public,anon,authenticated;
create table public.qc_design_versions (
 id uuid primary key,
 owner_id uuid not null references public.profiles(id),
 name text not null check (length(name) between 1 and 200),
 mime text not null check (mime in ('image/jpeg','image/png','image/webp','application/pdf')),
 size integer not null check (size between 1 and 20971520),
 stage_cleaned_at timestamptz,
 status text not null default 'pending' check (status in ('pending','ready','deleting','deleted')),
 object_key text,
 created_at timestamptz not null default now(),
 check (status <> 'ready' or object_key is not null)
);
create table public.qc_design_bundles (
 id uuid primary key default gen_random_uuid(),
 item_id uuid references public.qc_items(id) on delete restrict,
 owner_id uuid not null references public.profiles(id),
 created_at timestamptz not null default now()
);
create table public.qc_design_bundle_assets (
 bundle_id uuid not null references public.qc_design_bundles(id) on delete restrict,
 asset_id uuid not null,
 version_id uuid not null references public.qc_design_versions(id) on delete restrict,
 position integer not null check (position between 1 and 20),
 primary key(bundle_id,asset_id),
 unique(bundle_id,position),
 unique(bundle_id,version_id)
);
create index qc_design_bundle_item_idx on public.qc_design_bundles(item_id);
create index qc_design_bundle_version_idx on public.qc_design_bundle_assets(version_id);
create index qc_design_version_cleanup_idx on public.qc_design_versions(status,created_at);
alter table public.qc_design_versions enable row level security;
alter table public.qc_design_bundles enable row level security;
alter table public.qc_design_bundle_assets enable row level security;
revoke all on public.qc_design_versions,public.qc_design_bundles,public.qc_design_bundle_assets from public,anon,authenticated;
grant select on public.qc_design_versions,public.qc_design_bundles,public.qc_design_bundle_assets to authenticated;
grant select,insert,update on public.qc_design_versions,public.qc_design_bundles,public.qc_design_bundle_assets to service_role;
create policy qc_design_bundles_read on public.qc_design_bundles for select to authenticated using (
 exists(select 1 from public.qc_items i where i.id=item_id)
);
create policy qc_design_bundle_assets_read on public.qc_design_bundle_assets for select to authenticated using (
 exists(select 1 from public.qc_design_bundles b where b.id=bundle_id)
);
create policy qc_design_versions_read on public.qc_design_versions for select to authenticated using (
 public.my_role() is not null and (
 owner_id=auth.uid() or exists(select 1 from public.qc_design_bundle_assets a where a.version_id=id)
 )
);
-- Scoped server credential + authenticated session: clients cannot forge verified media.
create function qc_design_private.prepare_upload(p_token text,p_id uuid,p_name text,p_mime text,p_size integer)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
begin
 perform qc_design_private.check_token(p_token);
 if actor is null or public.my_role() is null then raise exception 'Akses ditolak' using errcode='42501';end if;
 if p_id is null then raise exception 'ID tidak valid';end if;
 perform pg_advisory_xact_lock(hashtextextended('qc-design-upload:'||actor::text,0));
 if (select count(*) from public.qc_design_versions v where v.owner_id=actor and v.created_at>now()-interval '1 hour')>=80 then raise exception 'Batas upload tercapai' using errcode='54000';end if;
 insert into public.qc_design_versions(id,owner_id,name,mime,size) values(p_id,actor,p_name,p_mime,p_size);
 return p_id;
end $$;
create function qc_design_private.complete_upload(p_token text,p_id uuid,p_key text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); prefix text;
begin
 perform qc_design_private.check_token(p_token);
 if actor is null or public.my_role() is null then raise exception 'Akses ditolak' using errcode='42501';end if;
 prefix:='qc-design/'||actor::text||'/'||p_id::text||'/';
 if p_key is null or left(p_key,length(prefix))<>prefix or substring(p_key from length(prefix)+1)!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'Key tidak valid';end if;
 update public.qc_design_versions set status='ready',object_key=p_key where id=p_id and owner_id=actor and status='pending' and created_at>now()-interval '1 hour';
 return found;
end $$;
revoke all on function qc_design_private.prepare_upload(text,uuid,text,text,integer),qc_design_private.complete_upload(text,uuid,text) from public,anon,authenticated;
grant execute on function qc_design_private.prepare_upload(text,uuid,text,text,integer),qc_design_private.complete_upload(text,uuid,text) to authenticated;
create function public.qc_prepare_design_upload(p_token text,p_id uuid,p_name text,p_mime text,p_size integer)
returns uuid language sql security invoker set search_path=pg_catalog as $$ select qc_design_private.prepare_upload(p_token,p_id,p_name,p_mime,p_size) $$;
create function public.qc_complete_design_upload(p_token text,p_id uuid,p_key text)
returns boolean language sql security invoker set search_path=pg_catalog as $$ select qc_design_private.complete_upload(p_token,p_id,p_key) $$;
revoke all on function public.qc_prepare_design_upload(text,uuid,text,text,integer),public.qc_complete_design_upload(text,uuid,text) from public,anon;
grant execute on function public.qc_prepare_design_upload(text,uuid,text,text,integer),public.qc_complete_design_upload(text,uuid,text) to authenticated;
-- Validate and lock all versions before referencing them. Previously attached versions may
-- only be reused in the same logical slot of the immediately preceding bundle.
create function qc_design_private.make_bundle(p_assets jsonb,p_item uuid,p_previous uuid)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare
 b uuid; e jsonb; a uuid; v uuid; vr public.qc_design_versions%rowtype; pos int:=0;
begin
 if auth.uid() is null or public.my_role() is null then raise exception 'Akses ditolak' using errcode='42501';end if;
 if p_assets is null or jsonb_typeof(p_assets) is distinct from 'array' or jsonb_array_length(p_assets) not between 1 and 20 then raise exception 'Jumlah aset tidak valid';end if;
 if p_previous is not null and (select count(*) from public.qc_design_bundle_assets where bundle_id=p_previous)<>jsonb_array_length(p_assets) then raise exception 'Jumlah aset revisi harus sama';end if;
 -- Deterministic order avoids deadlocks between concurrent bundle submissions.
 perform 1 from public.qc_design_versions where id in(select (x->>'versionId')::uuid from jsonb_array_elements(p_assets) x) order by id for update;
 insert into public.qc_design_bundles(item_id,owner_id) values(p_item,auth.uid()) returning id into b;
 for e in select value from jsonb_array_elements(p_assets) loop
  a:=(e->>'assetId')::uuid; v:=(e->>'versionId')::uuid; pos:=pos+1;
  if a is null or v is null then raise exception 'Aset tidak valid';end if;
  select * into vr from public.qc_design_versions where id=v;
  if not found or vr.status<>'ready' then raise exception 'File belum siap';end if;
  if p_previous is not null and not exists(select 1 from public.qc_design_bundle_assets where bundle_id=p_previous and asset_id=a) then raise exception 'Identitas aset revisi tidak valid';end if;
  if not exists(select 1 from public.qc_design_bundle_assets where bundle_id=p_previous and asset_id=a and version_id=v) then
   if vr.owner_id<>auth.uid() or exists(select 1 from public.qc_design_bundle_assets where version_id=v) then raise exception 'File tidak dapat digunakan' using errcode='42501';end if;
  end if;
  insert into public.qc_design_bundle_assets(bundle_id,asset_id,version_id,position) values(b,a,v,pos);
 end loop;
 return b;
end $$;
revoke all on function qc_design_private.make_bundle(jsonb,uuid,uuid) from public,anon,authenticated;
-- Bind a reserved bundle URL to its item in the same transaction, including forwarding.
create function qc_design_private.guard_round() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare b public.qc_design_bundles%rowtype; bid uuid; ann jsonb; media text; actor_name text; clean jsonb:='[]'::jsonb; previous_url text;
begin
 if tg_op='INSERT' and exists(
  select 1 from public.qc_design_bundles x join public.qc_design_bundle_assets a on a.bundle_id=x.id
  join public.qc_design_versions v on v.id=a.version_id where x.item_id=new.item_id and v.status in ('deleting','deleted')
 ) then raise exception 'Riwayat aset telah melewati masa retensi';end if;
 if tg_op='INSERT' then
  select r.file_url into previous_url from public.qc_rounds r where r.item_id=new.item_id order by r.layer desc,r.round_no desc limit 1;
  if previous_url like 'https://qc-design.invalid/%' and new.file_url not like 'https://qc-design.invalid/%' then raise exception 'Gunakan revisi aset desain';end if;
 end if;
 if new.file_url not like 'https://qc-design.invalid/%' then return new; end if;
 bid:=substring(new.file_url from length('https://qc-design.invalid/')+1)::uuid;
 select * into b from public.qc_design_bundles where id=bid for update;
 if not found then raise exception 'Bundle desain tidak ditemukan';end if;
 if b.item_id is null then
  if b.owner_id<>auth.uid() or not exists(select 1 from public.qc_items i where i.id=new.item_id and i.type='desain' and i.creator_id=b.owner_id) then raise exception 'Bundle tidak sah' using errcode='42501';end if;
  update public.qc_design_bundles set item_id=new.item_id where id=bid;
 elsif b.item_id<>new.item_id then raise exception 'Bundle tidak sah' using errcode='42501';
 end if;
 if tg_op='INSERT' then
  if new.layer=1 and new.round_no=1 and previous_url is not null then raise exception 'Putaran desain tidak valid';end if;
  if new.round_no>1 and new.file_url=previous_url then raise exception 'Buat versi revisi desain baru';end if;
  -- Prevent forwarding or reusing a bundle whose media has expired.
  perform 1 from public.qc_design_versions where id in(select version_id from public.qc_design_bundle_assets where bundle_id=bid) order by id for update;
  if exists(select 1 from public.qc_design_bundle_assets a join public.qc_design_versions v on v.id=a.version_id where a.bundle_id=bid and v.status<>'ready') then raise exception 'File desain sudah tidak tersedia';end if;
 else
  if new.annotations is distinct from old.annotations then
   if jsonb_typeof(new.annotations) is distinct from 'array' or jsonb_array_length(new.annotations)>100 then raise exception 'Jumlah anotasi tidak valid';end if;
   select nickname into actor_name from public.profiles where id=auth.uid() and active;
   if actor_name is null then raise exception 'Akses ditolak' using errcode='42501';end if;
   for ann in select value from jsonb_array_elements(new.annotations) loop
    select v.mime into media from public.qc_design_bundle_assets a join public.qc_design_versions v on v.id=a.version_id where a.bundle_id=bid and a.asset_id::text=ann->>'assetId' and a.version_id::text=ann->>'versionId';
    if not found then raise exception 'Anotasi tidak sesuai aset dan versi';end if;
    if coalesce(ann->>'category','') not in ('Layout','Font','Warna','Typo','Ornament','Foto','Grading foto') or length(btrim(coalesce(ann->>'text',''))) not between 1 and 500 or jsonb_typeof(ann->'x') is distinct from 'number' or jsonb_typeof(ann->'y') is distinct from 'number' then raise exception 'Isi anotasi tidak valid';end if;
    if media='application/pdf' then
     if (ann->>'x')::numeric<>-1 or (ann->>'y')::numeric<>-1 or coalesce(ann->>'page','') !~ '^[1-9][0-9]{0,2}$' then raise exception 'Halaman PDF tidak valid';end if;
    elsif (ann->>'x')::numeric not between 0 and 100 or (ann->>'y')::numeric not between 0 and 100 or ann ? 'page' then raise exception 'Koordinat desain tidak valid';end if;
    clean:=clean||jsonb_build_array(ann||jsonb_build_object('author',actor_name,'resolved',false,'createdAt',now()));
   end loop;
   new.annotations:=clean;
  end if;
 end if;
 return new;
end $$;
revoke all on function qc_design_private.guard_round() from public,anon,authenticated;
create trigger qc_design_guard_round before insert or update of file_url,annotations on public.qc_rounds for each row execute function qc_design_private.guard_round();
create function qc_design_private.submit_design(p_title text,p_format text,p_leader uuid,p_note text,p_assets jsonb)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare b uuid; i uuid;
begin
 b:=qc_design_private.make_bundle(p_assets,null,null);
 i:=public.qc_submit(p_title,'desain'::public.qc_type,p_format,p_leader,'https://qc-design.invalid/'||b::text,p_note);
 if not exists(select 1 from public.qc_design_bundles where id=b and item_id=i) then raise exception 'Bundle tidak terhubung';end if;
 return i;
end $$;
create function qc_design_private.resubmit_design(p_item uuid,p_expected timestamptz,p_note text,p_assets jsonb)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare i public.qc_items%rowtype; previous_id uuid; b uuid; u text;
begin
 select * into i from public.qc_items where id=p_item for update;
 if not found or public.my_role() is null or (i.creator_id<>auth.uid() and not public.is_super_admin()) then raise exception 'Akses ditolak' using errcode='42501';end if;
 if i.type<>'desain' or i.status not in ('revisi','ditolak') or i.updated_at is distinct from p_expected then raise exception 'QC berubah; muat ulang';end if;
 select file_url into u from public.qc_rounds where item_id=i.id order by layer desc,round_no desc limit 1;
 if u not like 'https://qc-design.invalid/%' then raise exception 'Bundle sebelumnya tidak tersedia';end if;
 previous_id:=substring(u from length('https://qc-design.invalid/')+1)::uuid;
 if not exists(select 1 from public.qc_design_bundles where id=previous_id and item_id=i.id) then raise exception 'Bundle tidak sah';end if;
 b:=qc_design_private.make_bundle(p_assets,p_item,previous_id);
 perform public.qc_resubmit(p_item,'https://qc-design.invalid/'||b::text,p_note);
end $$;
revoke all on function qc_design_private.submit_design(text,text,uuid,text,jsonb),qc_design_private.resubmit_design(uuid,timestamptz,text,jsonb) from public,anon,authenticated;
grant execute on function qc_design_private.submit_design(text,text,uuid,text,jsonb),qc_design_private.resubmit_design(uuid,timestamptz,text,jsonb) to authenticated;
create function public.qc_submit_design_assets(p_title text,p_format text,p_leader uuid,p_note text,p_assets jsonb)
returns uuid language sql security invoker set search_path=pg_catalog as $$ select qc_design_private.submit_design(p_title,p_format,p_leader,p_note,p_assets) $$;
create function public.qc_resubmit_design_assets(p_item uuid,p_expected timestamptz,p_note text,p_assets jsonb)
returns void language sql security invoker set search_path=pg_catalog as $$ select qc_design_private.resubmit_design(p_item,p_expected,p_note,p_assets) $$;
revoke all on function public.qc_submit_design_assets(text,text,uuid,text,jsonb),public.qc_resubmit_design_assets(uuid,timestamptz,text,jsonb) from public,anon;
grant execute on function public.qc_submit_design_assets(text,text,uuid,text,jsonb),public.qc_resubmit_design_assets(uuid,timestamptz,text,jsonb) to authenticated;

-- Final ACC uses the same immediate deletion policy as QC video. Keep metadata, not media.
create table public.qc_design_finished (
 item_id uuid primary key references public.qc_items(id) on delete restrict,
 finalized_at timestamptz not null default now()
);
alter table public.qc_design_finished enable row level security;
revoke all on public.qc_design_finished from public,anon,authenticated;
grant select,insert,update,delete on public.qc_design_finished to service_role;
create function qc_design_private.queue_final_design(p_item uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not exists(select 1 from public.qc_design_bundles b where b.item_id=p_item) then return;end if;
 insert into public.qc_design_finished(item_id) values(p_item) on conflict do nothing;
 update public.qc_design_versions d set status='deleting' where d.status='ready' and exists(
  select 1 from public.qc_design_bundle_assets a join public.qc_design_bundles b on b.id=a.bundle_id where a.version_id=d.id and b.item_id=p_item
 );
end $$;
revoke all on function qc_design_private.queue_final_design(uuid) from public,anon,authenticated;
create function qc_design_private.finish_design(p_item uuid)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare i public.qc_items%rowtype;
begin
 select * into i from public.qc_items where id=p_item for update;
 if not found or public.my_role() is null or not (i.target_leader_id=auth.uid() or public.is_super_admin() or (i.team_id is not null and public.can_manage_team(i.team_id))) or (i.creator_id=auth.uid() and not public.is_super_admin()) then raise exception 'Akses ditolak' using errcode='42501';end if;
 if i.type<>'desain' or i.layer<>1 or i.status<>'acc' or i.forwarded_at is not null or not exists(select 1 from public.qc_design_bundles b where b.item_id=i.id) then raise exception 'QC belum dapat diselesaikan';end if;
 perform qc_design_private.queue_final_design(i.id);
end $$;
revoke all on function qc_design_private.finish_design(uuid) from public,anon,authenticated;
grant execute on function qc_design_private.finish_design(uuid) to authenticated;
create function public.qc_finish_design_assets(p_item uuid) returns void language sql security invoker set search_path=pg_catalog as $$ select qc_design_private.finish_design(p_item) $$;
revoke all on function public.qc_finish_design_assets(uuid) from public,anon;
grant execute on function public.qc_finish_design_assets(uuid) to authenticated;
create function qc_design_private.clear_finish() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.type='desain' and new.status='acc' and (old.status is distinct from new.status or old.layer is distinct from new.layer) and (
  new.layer=2 or public.is_super_admin() or exists(select 1 from public.profiles p where p.id=new.target_leader_id and p.role='super_admin')
 ) then
  perform qc_design_private.queue_final_design(new.id);
 end if;
 return new;
end $$;
revoke all on function qc_design_private.clear_finish() from public,anon,authenticated;
create trigger qc_design_clear_finish after update of status,layer on public.qc_items for each row execute function qc_design_private.clear_finish();

-- Claim orphan rows before deletion. Final versions are already claimed atomically by ACC.
-- Dry-run never writes status. Staging cleanup is independent and only starts after PUT URLs expire.
create function qc_design_private.claim_cleanup(p_token text,p_orphan_before timestamptz,p_final_before timestamptz,p_limit integer,p_dry boolean)
returns table(version_id uuid,owner_id uuid,object_key text,kind text)
language plpgsql security definer set search_path=pg_catalog as $$
declare v public.qc_design_versions%rowtype; i public.qc_items%rowtype; lim integer:=greatest(1,least(coalesce(p_limit,30),60)); n integer:=0;
begin
 perform qc_design_private.check_token(p_token);
 -- Always use conservative cutoffs, regardless of caller input.
 p_orphan_before:=least(coalesce(p_orphan_before,now()-interval '24 hours'),now()-interval '24 hours');
 -- Final assets are already claimed in the same transaction as final ACC.
 for v in select d.* from public.qc_design_versions d where d.stage_cleaned_at is null and d.created_at<p_orphan_before order by d.created_at limit lim loop
  version_id:=v.id;owner_id:=v.owner_id;object_key:=null;kind:='stage';return next;
 end loop;
 -- Lock/recheck orphans so a concurrent submission cannot claim a deleting version.
 for v in select d.* from public.qc_design_versions d where d.status in ('pending','ready') and d.created_at<p_orphan_before and not exists(select 1 from public.qc_design_bundle_assets a where a.version_id=d.id) order by d.created_at limit lim for update skip locked loop
  if not exists(select 1 from public.qc_design_bundle_assets a where a.version_id=v.id) then
   if not coalesce(p_dry,true) then update public.qc_design_versions d set status='deleting' where d.id=v.id;
   else version_id:=v.id;owner_id:=v.owner_id;object_key:=v.object_key;kind:='version';return next;n:=n+1;end if;
  end if;
 end loop;
 for v in select d.* from public.qc_design_versions d where d.status='deleting' order by d.created_at limit greatest(0,lim-n) loop
  version_id:=v.id;owner_id:=v.owner_id;object_key:=v.object_key;kind:='version';return next;
 end loop;
end $$;
revoke all on function qc_design_private.claim_cleanup(text,timestamptz,timestamptz,integer,boolean) from public,anon,authenticated;
grant execute on function qc_design_private.claim_cleanup(text,timestamptz,timestamptz,integer,boolean) to anon;
create function public.qc_claim_design_cleanup(p_token text,p_orphan_before timestamptz,p_final_before timestamptz,p_limit integer,p_dry boolean)
returns table(version_id uuid,owner_id uuid,object_key text,kind text) language sql security invoker set search_path=pg_catalog as $$
select * from qc_design_private.claim_cleanup(p_token,p_orphan_before,p_final_before,p_limit,p_dry) $$;
revoke all on function public.qc_claim_design_cleanup(text,timestamptz,timestamptz,integer,boolean) from public,anon,authenticated;
grant execute on function public.qc_claim_design_cleanup(text,timestamptz,timestamptz,integer,boolean) to anon;
create function qc_design_private.mark_cleanup(p_token text,p_id uuid,p_kind text,p_key text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform qc_design_private.check_token(p_token);
 if p_kind='stage' then
  update public.qc_design_versions set stage_cleaned_at=now() where id=p_id and created_at<now()-interval '24 hours';
 elsif p_kind='version' then
  update public.qc_design_versions set status='deleted',object_key=null,stage_cleaned_at=now() where id=p_id and status='deleting' and object_key is not distinct from p_key;
 else raise exception 'Jenis cleanup tidak valid';end if;
 return found;
end $$;
revoke all on function qc_design_private.mark_cleanup(text,uuid,text,text) from public,anon,authenticated;
grant execute on function qc_design_private.mark_cleanup(text,uuid,text,text) to anon;
create function public.qc_mark_design_cleanup(p_token text,p_id uuid,p_kind text,p_key text)
returns boolean language sql security invoker set search_path=pg_catalog as $$ select qc_design_private.mark_cleanup(p_token,p_id,p_kind,p_key) $$;
revoke all on function public.qc_mark_design_cleanup(text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.qc_mark_design_cleanup(text,uuid,text,text) to anon;

create function qc_design_private.final_objects(p_token text,p_item uuid)
returns table(version_id uuid,owner_id uuid,object_key text,kind text)
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform qc_design_private.check_token(p_token);
 return query select d.id,d.owner_id,d.object_key,'version'::text
 from public.qc_design_versions d
 where d.status='deleting' and exists(
  select 1 from public.qc_design_bundle_assets a join public.qc_design_bundles b on b.id=a.bundle_id
  join public.qc_design_finished f on f.item_id=b.item_id join public.qc_items i on i.id=b.item_id
  where a.version_id=d.id and i.status='acc' and (p_item is null or b.item_id=p_item)
 )
 order by d.created_at limit case when p_item is null then 60 else 10000 end;
end $$;
revoke all on function qc_design_private.final_objects(text,uuid) from public,anon,authenticated;
grant execute on function qc_design_private.final_objects(text,uuid) to anon;
create function public.qc_final_design_objects(p_token text,p_item uuid)
returns table(version_id uuid,owner_id uuid,object_key text,kind text)
language sql security invoker set search_path=pg_catalog as $$ select * from qc_design_private.final_objects(p_token,p_item) $$;
revoke all on function public.qc_final_design_objects(text,uuid) from public,anon,authenticated;
grant execute on function public.qc_final_design_objects(text,uuid) to anon;
