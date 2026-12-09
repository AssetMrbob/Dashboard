\set ON_ERROR_STOP 1
begin;
select test.login('Cindy');
set role authenticated;
insert into public.content_items(title,platform,script_status) values('QA QC status','instagram','draft') returning id as cid \gset
select public.qc_submit('QA QC status','naskah','grafis',test.uid('Dewi'),'https://creative.lkbimrbob.com/preview-dashboard/scripts-v3/'||:'cid','') as qid \gset
reset role;
select test.login('Dewi');
set role authenticated;
select public.qc_review(:'qid','revisi','minor','{}','QA revisi', '[]'::jsonb);
select test.check('qc-single: QC revision updates actual script',(select script_status::text='revisi' and revision_count=1 from public.content_items where id=:'cid'));
reset role;
select test.login('Cindy');
set role authenticated;
select public.qc_resubmit(:'qid','https://creative.lkbimrbob.com/preview-dashboard/scripts-v3/'||:'cid','QA revisi selesai');
reset role;
select test.login('Dewi');
set role authenticated;
select public.qc_review(:'qid','acc',null,'{}','', '[]'::jsonb);
select test.check('qc-single: QC ACC updates actual script status',(select script_status::text='naskah_acc' and revision_count=1 from public.content_items where id=:'cid'));
reset role;
do $$ begin if exists(select 1 from test.results where name like 'qc-single:%' and not ok) then raise exception 'QC synchronization QA failed';end if;end $$;
rollback;
