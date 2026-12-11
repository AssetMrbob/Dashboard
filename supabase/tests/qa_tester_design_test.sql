-- Database-only QC design workflow; synthetic storage keys, all writes rolled back.
begin;
do $test$
declare qa uuid; bayu uuid; item uuid; asset_a uuid:=gen_random_uuid(); asset_b uuid:=gen_random_uuid();
  version_a uuid:=gen_random_uuid(); version_b uuid:=gen_random_uuid(); version_b2 uuid:=gen_random_uuid();
  expected timestamptz; regular_before bigint;
begin
 select id into bayu from public.profiles where nickname='Bayu' and role='super_admin' and active;
 qa:=public.admin_create_user('qa-design-rollback-'||replace(gen_random_uuid()::text,'-','')||'@example.invalid',
   encode(gen_random_bytes(24),'hex'),'QA Design Rollback',
   'QaDesign'||substr(replace(gen_random_uuid()::text,'-',''),1,12),
   'Quality Assurance','member',(select id from public.teams limit 1),false);
 update public.profiles set qa_only=true,team_id=null,fills_daily=false where id=qa;
 insert into public.qc_design_versions(id,owner_id,name,mime,size,status,object_key) values
   (version_a,qa,'a.png','image/png',100,'ready','qc-design/'||qa||'/'||version_a||'/'||gen_random_uuid()),
   (version_b,qa,'b.png','image/png',100,'ready','qc-design/'||qa||'/'||version_b||'/'||gen_random_uuid());
 perform set_config('request.jwt.claim.sub',qa::text,true);
 item:=public.qc_submit_design_assets('QA design rollback','Request',bayu,'Two files',
   jsonb_build_array(jsonb_build_object('assetId',asset_a,'versionId',version_a),
                     jsonb_build_object('assetId',asset_b,'versionId',version_b)));
 if not exists(select 1 from public.qc_items where id=item and qa_only and layer=2) then raise exception 'Design QA route failed'; end if;
 if (select count(*) from public.qc_design_bundle_assets a join public.qc_design_bundles b on b.id=a.bundle_id where b.item_id=item)<>2
   then raise exception 'Two-file bundle failed'; end if;
 perform set_config('request.jwt.claim.sub',bayu::text,true);
 perform public.qc_review(item,'revisi'::public.qc_status,'minor'::public.qc_jenis,array['Layout'],'Update layout','[]'::jsonb);
 insert into public.qc_design_versions(id,owner_id,name,mime,size,status,object_key)
   values(version_b2,qa,'b-v2.png','image/png',100,'ready','qc-design/'||qa||'/'||version_b2||'/'||gen_random_uuid());
 select updated_at into expected from public.qc_items where id=item;
 perform set_config('request.jwt.claim.sub',qa::text,true);
 perform public.qc_resubmit_design_assets(item,expected,'Updated second file',
   jsonb_build_array(jsonb_build_object('assetId',asset_a,'versionId',version_a),
                     jsonb_build_object('assetId',asset_b,'versionId',version_b2)));
 if (select count(*) from public.qc_rounds where item_id=item and layer=2)<>2 then raise exception 'Design revision round failed'; end if;
 if (select count(*) from public.qc_design_bundles where item_id=item)<>2 then raise exception 'Design version history failed'; end if;
 perform set_config('request.jwt.claim.sub',bayu::text,true);
 perform public.qc_review(item,'acc'::public.qc_status,null,array[]::text[],'Final ACC','[]'::jsonb);
 if not exists(select 1 from public.qc_design_finished where item_id=item) then raise exception 'Final design cleanup was not queued'; end if;
 select count(*) into regular_before from public.qc_items where not qa_only;
 perform public.qa_delete_all_qc();
 if exists(select 1 from public.qc_items where creator_id=qa)
   or exists(select 1 from public.qc_design_versions where owner_id=qa)
   then raise exception 'Design QA cleanup failed'; end if;
 if (select count(*) from public.qc_items where not qa_only)<>regular_before then raise exception 'Regular QC changed'; end if;
end $test$;
rollback;
