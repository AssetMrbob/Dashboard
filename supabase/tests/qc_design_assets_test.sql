\set ON_ERROR_STOP 1
-- Run only on disposable QA database with the repository test.login/test.check helpers.
begin;
select test.login('Cindy');
-- Simulate verified media records; no R2 writes.
create temporary table qa_design_ids as
 select gen_random_uuid() asset_id,gen_random_uuid() version_id,n from generate_series(1,5) n;
grant select on qa_design_ids to authenticated;
insert into public.qc_design_versions(id,owner_id,name,mime,size,status,object_key)
select version_id,test.uid('Cindy'),'QA slide '||n||'.png','image/png',100,'ready','qa-only/'||version_id from qa_design_ids;
select jsonb_agg(jsonb_build_object('assetId',asset_id,'versionId',version_id) order by n) as asset_refs from qa_design_ids \gset
set role authenticated;
select public.qc_submit_design_assets('QA five assets','Request',test.uid('Dewi'),'QA',:'asset_refs'::jsonb) as qid \gset
select test.check('qc-design: five files one item and one round',(select count(*)=1 from public.qc_rounds where item_id=:'qid'));
select test.check('qc-design: five assets in the bundle',(select count(*)=5 from public.qc_design_bundle_assets a join public.qc_design_bundles b on b.id=a.bundle_id where b.item_id=:'qid'));
reset role;
select test.login('Dewi');
set role authenticated;
select public.qc_review(:'qid','revisi','minor',array['Layout'],'QA correction',
 jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'tool','comment','x',20,'y',30,'text','Move headline','category','Layout','assetId',(select asset_id from qa_design_ids where n=2),'versionId',(select version_id from qa_design_ids where n=2),'color','#2563eb','author','QA','resolved',false)));
select test.check('qc-design: one round of revision',(select total_revisi=1 and status='revisi' from public.qc_items where id=:'qid'));
reset role;
select test.login('Cindy');
create temporary table qa_design_replacement as select gen_random_uuid() version_id;
insert into public.qc_design_versions(id,owner_id,name,mime,size,status,object_key)
select version_id,test.uid('Cindy'),'QA slide 2 revised.png','image/png',100,'ready','qa-only/'||version_id from qa_design_replacement;
select jsonb_agg(jsonb_build_object('assetId',asset_id,'versionId',case when n=2 then (select version_id from qa_design_replacement) else version_id end) order by n) as new_refs from qa_design_ids \gset
set role authenticated;
select updated_at as expected from public.qc_items where id=:'qid' \gset
select public.qc_resubmit_design_assets(:'qid',:'expected','QA revised',:'new_refs'::jsonb);
select test.check('qc-design: resubmit makes exactly one new round',(select count(*)=2 from public.qc_rounds where item_id=:'qid'));
select test.check('qc-design: original and replacement coexist',(select count(distinct a.version_id)=6 from public.qc_design_bundle_assets a join public.qc_design_bundles b on b.id=a.bundle_id where b.item_id=:'qid'));
reset role;
select test.login('Dewi');
set role authenticated;
select public.qc_review(:'qid','acc',null,'{}','','[]');
select test.check('qc-design: still one QC score and one revision',(select jenis='minor' and total_revisi=1 from public.qc_items where id=:'qid'));
select public.qc_forward(:'qid');
select test.check('qc-design: SPV uses same bundle',(select count(distinct file_url)=2 from public.qc_rounds where item_id=:'qid'));
reset role;
select test.login('Bayu');
set role authenticated;
select public.qc_review(:'qid','acc',null,'{}','','[]');
select test.check('qc-design: leader KPI retained',(select jenis='minor' and total_revisi=1 and spv_jenis='no_revisi' from public.qc_items where id=:'qid'));
reset role;
do $$begin if exists(select 1 from test.results where name like 'qc-design:%' and not ok) then raise exception 'Design QC QA failed';end if;end$$;
rollback;
