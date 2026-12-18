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
select test.logout();
do $$begin if exists(select 1 from test.results where name like 'qc-delete:%' and not ok) then raise exception 'QC withdrawal regression failed';end if;end$$;
rollback;
