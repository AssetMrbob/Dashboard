\set ON_ERROR_STOP 1
begin;

-- Reproduce the exact old broadcast alongside a legitimate direct request.
insert into public.notifications(user_id, kind, title, body, link) values
 (test.uid('Bayu'), 'qc_submission', 'Pengajuan QC: QA recipient legacy', 'Mario mengajukan karya untuk dinilai. Review awal oleh Leader.', '/qc'),
 (test.uid('Dewi'), 'qc_submission', 'Pengajuan QC: QA recipient legacy', 'Mario mengajukan karya untuk dinilai.', '/qc'),
 (test.uid('Bayu'), 'booking', 'QA recipient unrelated', 'Mario mengajukan karya untuk dinilai. Review awal oleh Leader.', '/booking');

\ir ../migrations/20261211080725_qc_notification_recipients.sql

select test.check('qc-recipient: invalid historical broadcast removed',not exists(select 1 from public.notifications where user_id=test.uid('Bayu') and title='Pengajuan QC: QA recipient legacy'));
select test.check('qc-recipient: legitimate historical notification preserved',exists(select 1 from public.notifications where user_id=test.uid('Dewi') and title='Pengajuan QC: QA recipient legacy'));
select test.check('qc-recipient: unrelated notification preserved',exists(select 1 from public.notifications where kind='booking' and title='QA recipient unrelated'));

select test.login('Mario');
set role authenticated;
select public.qc_submit('QA recipient leader','desain','Feed',test.uid('Dewi'),'https://example.invalid/qa','') as leader_qc \gset
select public.qc_submit('QA recipient direct SPV','video','Feed',test.uid('Bayu'),'https://example.invalid/qa','') as spv_qc \gset
reset role;

select test.check('qc-recipient: only selected leader gets initial request',(select count(*)=1 and bool_and(user_id=test.uid('Dewi')) from public.notifications where kind='qc_submission' and title='Pengajuan QC: QA recipient leader'));
select test.check('qc-recipient: only SPV gets direct request',(select count(*)=1 and bool_and(user_id=test.uid('Bayu')) from public.notifications where kind='qc_submission' and title='Pengajuan QC: QA recipient direct SPV'));

select test.login('Dewi');
set role authenticated;
select public.qc_review(:'leader_qc','revisi','minor','{}','QA note','[]'::jsonb);
reset role;
select test.login('Mario');
set role authenticated;
select public.qc_resubmit(:'leader_qc','https://example.invalid/qa-revision','QA revised');
reset role;
select test.check('qc-recipient: revision reaches only assigned leader',(select count(*)=1 and bool_and(user_id=test.uid('Dewi')) from public.notifications where kind='qc_resubmit' and title like '%: QA recipient leader'));

select test.login('Dewi');
set role authenticated;
select public.qc_review(:'leader_qc','acc',null,'{}','','[]'::jsonb);
select public.qc_forward(:'leader_qc');
reset role;
select test.check('qc-recipient: explicitly forwarded request reaches SPV',(select count(*)=1 and bool_and(user_id=test.uid('Bayu')) from public.notifications where kind='qc_forward' and title='QC untuk SPV: QA recipient leader'));
select test.check('qc-recipient: creator receives forwarding status',exists(select 1 from public.notifications where user_id=test.uid('Mario') and kind='qc_forward' and title='Diteruskan ke SPV: QA recipient leader'));

select test.logout();
do $$begin if exists(select 1 from test.results where name like 'qc-recipient:%' and not ok) then raise exception 'QC recipient regression failed';end if;end$$;
select case when ok then 'LULUS' else 'GAGAL' end as hasil,name as uji from test.results where name like 'qc-recipient:%' order by n;
rollback;
