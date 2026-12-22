\set ON_ERROR_STOP 1
begin;
select test.login('Mario');
select 'qc/'||test.uid('Mario')||'/'||gen_random_uuid()||'-leader-withdraw.mp4' as leader_key \gset
set role authenticated;
select public.qc_submit('QA role leader','video','Request',test.uid('Dewi'),'https://example.invalid/?qcv='||replace(:'leader_key','/','%2F'),'') as leader_item \gset
select updated_at as leader_expected from public.qc_items where id=:'leader_item' \gset
select public.qc_submit('QA role review','video','Request',test.uid('Dewi'),'https://example.invalid/review','') as reviewed \gset
select public.qc_submit('QA role rejected','video','Request',test.uid('Dewi'),'https://example.invalid/rejected','') as rejected \gset
reset role;
select test.login('Cindy');
set role authenticated;
select test.check('qc-role: staff cannot delete peer',test.fails(format('select public.qc_delete_pending(%L,%L)',:'leader_item',:'leader_expected')));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('qc-role: cross-team Leader denied',test.fails(format('select public.qc_delete_pending(%L,%L)',:'leader_item',:'leader_expected')));
reset role;
select test.login('Dewi');
set role authenticated;
select public.qc_review(:'reviewed','acc',null,'{}','','[]'::jsonb);
select public.qc_review(:'rejected','ditolak',null,'{}','QA reject','[]'::jsonb);
select updated_at as reviewed_expected from public.qc_items where id=:'reviewed' \gset
select updated_at as rejected_expected from public.qc_items where id=:'rejected' \gset
select test.check('qc-role: Leader cannot delete ACC',test.fails(format('select public.qc_delete_pending(%L,%L)',:'reviewed',:'reviewed_expected')));
select test.check('qc-role: Leader cannot delete rejected',test.fails(format('select public.qc_delete_pending(%L,%L)',:'rejected',:'rejected_expected')));
reset role;
create temp table qc_role_scored_before as select id,to_jsonb(i) snapshot from public.qc_items i where acc_at is not null or spv_acc_at is not null;
create temp table qc_role_todo_before as select id,to_jsonb(t) snapshot from public.todos t where qc_activity_type is not null;
select test.login('Dewi');
set role authenticated;
select public.qc_delete_pending(:'leader_item',:'leader_expected');
reset role;
select test.check('qc-role: same-team Leader deleted pending item',not exists(select 1 from public.qc_items where id=:'leader_item'));
select test.check('qc-role: Leader queues creator video',exists(select 1 from qc_cancel_private.media_queue where item_id=:'leader_item' and object_key=:'leader_key'));
select gen_random_uuid() as version_id,gen_random_uuid() as asset_id \gset
insert into public.qc_design_versions(id,owner_id,name,mime,size,status,object_key)
values(:'version_id',test.uid('Reni'),'withdraw.png','image/png',100,'ready','qc-design/'||test.uid('Reni')||'/'||:'version_id'||'/'||gen_random_uuid());
select test.login('Reni');
set role authenticated;
select public.qc_submit_design_assets('QA SPV marketing','Request',test.uid('Ilham'),'QA',jsonb_build_array(jsonb_build_object('assetId',:'asset_id','versionId',:'version_id'))) as spv_item \gset
select updated_at as spv_expected from public.qc_items where id=:'spv_item' \gset
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('qc-role: SPV cannot delete ACC',test.fails(format('select public.qc_delete_pending(%L,%L)',:'reviewed',:'reviewed_expected')));
select test.check('qc-role: SPV cannot delete rejected',test.fails(format('select public.qc_delete_pending(%L,%L)',:'rejected',:'rejected_expected')));
select public.qc_delete_pending(:'spv_item',:'spv_expected');
reset role;
select test.check('qc-role: SPV deleted Marketing pending item',not exists(select 1 from public.qc_items where id=:'spv_item'));
select test.check('qc-role: SPV queues creator design and staging',(select count(*)=2 from qc_cancel_private.media_queue where item_id=:'spv_item' and version_id=:'version_id'));
select test.check('qc-role: scored rows unchanged',not exists(select 1 from qc_role_scored_before b left join public.qc_items i on i.id=b.id where to_jsonb(i) is distinct from b.snapshot));
select test.check('qc-role: reviewer activity unchanged',not exists(select 1 from qc_role_todo_before b left join public.todos t on t.id=b.id where to_jsonb(t) is distinct from b.snapshot));
select test.check('qc-role: anon still denied',not has_function_privilege('anon','public.qc_delete_pending(uuid,timestamptz)','execute'));
select test.logout();
do $$begin if exists(select 1 from test.results where name like 'qc-role:%' and not ok) then raise exception 'QC role regression failed';end if;end$$;
rollback;
