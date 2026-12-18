\set ON_ERROR_STOP 1
begin;
select test.login('Mario');
set role authenticated;
select public.qc_submit('QA withdraw pending','video','Request',test.uid('Dewi'),'https://example.invalid/qa-pending','') as pending \gset
select public.qc_submit('QA withdraw reviewed','desain','Request',test.uid('Dewi'),'https://example.invalid/qa-reviewed','') as reviewed \gset
select updated_at as expected from public.qc_items where id=:'pending' \gset
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('qc-delete: reviewer cannot delete another owner',test.fails(format('select public.qc_delete_pending(%L,%L)',:'pending',:'expected')));
select public.qc_review(:'reviewed','revisi','minor','{}','QA revision','[]'::jsonb);
reset role;
select test.login('Mario');
set role authenticated;
select public.qc_resubmit(:'reviewed','https://example.invalid/qa-resubmit','');
select updated_at as reviewed_version from public.qc_items where id=:'reviewed' \gset
select test.check('qc-delete: resubmitted waiting cannot be deleted',test.fails(format('select public.qc_delete_pending(%L,%L)',:'reviewed',:'reviewed_version')));
select test.check('qc-delete: stale version denied',test.fails(format('select public.qc_delete_pending(%L,%L)',:'pending','2000-01-01')));
reset role;
create temp table qc_scored_before as select id,to_jsonb(i) snapshot from public.qc_items i where acc_at is not null or spv_acc_at is not null;
create temp table qc_withdraw_before as select id, to_jsonb(t) as snapshot from public.todos t where qc_activity_type is not null;
select test.login('Mario');
set role authenticated;
select public.qc_delete_pending(:'pending',:'expected');
select test.check('qc-delete: repeat denied',test.fails(format('select public.qc_delete_pending(%L,%L)',:'pending',:'expected')));
reset role;
select test.check('qc-delete: target item removed',not exists(select 1 from public.qc_items where id=:'pending'));
select test.check('qc-delete: reviewed item unchanged',exists(select 1 from public.qc_items where id=:'reviewed' and status='menunggu' and total_revisi=1));
select test.check('qc-delete: related round removed',not exists(select 1 from public.qc_rounds where item_id=:'pending'));
select test.check('qc-delete: scored QC rows unchanged',not exists(select 1 from qc_scored_before b left join public.qc_items i on i.id=b.id where to_jsonb(i) is distinct from b.snapshot));
select test.check('qc-delete: reviewer activity unchanged',not exists(select 1 from qc_withdraw_before b left join public.todos t on t.id=b.id where to_jsonb(t) is distinct from b.snapshot));
select test.check('qc-delete: anonymous execute denied',not has_function_privilege('anon','public.qc_delete_pending(uuid,timestamptz)','execute'));

-- Simulated R2 metadata only. No real object calls.
select test.login('Mario');
select 'qc/'||test.uid('Mario')||'/'||gen_random_uuid()||'-withdraw.mp4' as video_key \gset
select 'qc/'||test.uid('Mario')||'/'||gen_random_uuid()||'-shared.mp4' as shared_key \gset
set role authenticated;
select public.qc_submit('QA R2 video','video','Request',test.uid('Dewi'),'https://example.invalid/?qcv='||replace(:'video_key','/','%2F'),'') as vid \gset
select public.qc_submit('QA R2 shared 1','video','Request',test.uid('Dewi'),'https://example.invalid/?qcv='||:'shared_key','') as shared1 \gset
select public.qc_submit('QA R2 shared 2','video','Request',test.uid('Dewi'),'https://example.invalid/?%71cv='||replace(:'shared_key','/','%2f'),'') as shared2 \gset
select public.qc_delete_pending(:'vid',(select updated_at from public.qc_items where id=:'vid'));
select public.qc_delete_pending(:'shared1',(select updated_at from public.qc_items where id=:'shared1'));
select test.check('qc-delete: tombstoned video cannot be resubmitted',test.fails(format('select public.qc_submit(%L,%L,%L,%L,%L,%L)','reuse','video','Request',test.uid('Dewi'),'https://example.invalid/?qcv='||:'video_key','')));
reset role;
select test.check('qc-delete: unique video queued',exists(select 1 from qc_cancel_private.media_queue where object_key=:'video_key' and item_id=:'vid' and deleted_at is null));
select test.check('qc-delete: shared video preserved',not exists(select 1 from qc_cancel_private.media_queue where object_key=:'shared_key'));
select test.login('Mario');
set role authenticated;
select public.qc_delete_pending(:'shared2',(select updated_at from public.qc_items where id=:'shared2'));
reset role;
select test.check('qc-delete: last shared reference queued',exists(select 1 from qc_cancel_private.media_queue where object_key=:'shared_key'));
select gen_random_uuid() as version_id,gen_random_uuid() as asset_id \gset
insert into public.qc_design_versions(id,owner_id,name,mime,size,status,object_key)
values(:'version_id',test.uid('Mario'),'withdraw.png','image/png',100,'ready','qc-design/'||test.uid('Mario')||'/'||:'version_id'||'/'||gen_random_uuid());
select test.login('Mario');
set role authenticated;
select public.qc_submit_design_assets('QA design withdrawal','Request',test.uid('Dewi'),'QA',jsonb_build_array(jsonb_build_object('assetId',:'asset_id','versionId',:'version_id'))) as design_id \gset
select public.qc_delete_pending(:'design_id',(select updated_at from public.qc_items where id=:'design_id'));
reset role;
select test.check('qc-delete: design final and staging queued',(select count(*)=2 from qc_cancel_private.media_queue where item_id=:'design_id' and version_id=:'version_id'));
select test.check('qc-delete: cancelled design cannot be reused',exists(select 1 from public.qc_design_versions where id=:'version_id' and status='deleting'));
select test.check('qc-delete: invalid cleanup token denied',test.fails('select * from public.qc_cancel_pending_media(''invalid'',null,50)'));

select test.logout();
do $$begin if exists(select 1 from test.results where name like 'qc-delete:%' and not ok) then raise exception 'QC withdrawal regression failed';end if;end$$;
rollback;
