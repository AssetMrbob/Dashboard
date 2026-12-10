-- Design only: optional per-mark category; general comments without a pin; no media timestamp.
CREATE OR REPLACE FUNCTION qc_design_private.guard_round()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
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
    if (ann ? 'category' and coalesce(ann->>'category','') not in ('Layout','Font','Warna','Typo','Ornament','Foto','Grading foto')) or length(btrim(coalesce(ann->>'text',''))) not between 1 and 500 or jsonb_typeof(ann->'x') is distinct from 'number' or jsonb_typeof(ann->'y') is distinct from 'number' then raise exception 'Isi anotasi tidak valid';end if;
    if media='application/pdf' then
     if (ann->>'x')::numeric<>-1 or (ann->>'y')::numeric<>-1 or coalesce(ann->>'page','') !~ '^[1-9][0-9]{0,2}$' then raise exception 'Halaman PDF tidak valid';end if;
    elsif ann ? 'page' or not (((ann->>'x')::numeric between 0 and 100 and (ann->>'y')::numeric between 0 and 100) or ((ann->>'x')::numeric=-1 and (ann->>'y')::numeric=-1 and ann->>'tool'='comment' and not (ann ? 'width' or ann ? 'height'))) then raise exception 'Koordinat desain tidak valid';end if;
    clean:=clean||jsonb_build_array((ann-'timestamp'-'timestampFormatted')||jsonb_build_object('author',actor_name,'resolved',false,'createdAt',now()));
   end loop;
   new.annotations:=clean;
  end if;
 end if;
 return new;
end $function$;
