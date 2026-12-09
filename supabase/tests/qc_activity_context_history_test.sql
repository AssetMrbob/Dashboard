\set ON_ERROR_STOP 1
begin;
select test.login('Cindy');
set role authenticated;
insert into public.content_items(title,platform,script_status,content) values('QA QC activity','instagram','draft','[{"id":"qa-original","type":"paragraph","content":[{"type":"text","text":"Original"}]}]') returning id as cid \gset
select public.qc_submit('QA QC activity','naskah','grafis',test.uid('Dewi'),'https://creative.lkbimrbob.com/preview-dashboard/scripts-v3/'||:'cid','') as qid \gset
select test.check('qc68: initial submission snapshot',(select script_snapshot->'content'->0->'content'->0->>'text'='Original' from public.qc_rounds where item_id=:'qid'));
select test.check('qc68: member not given reviewer todo',not exists(select 1 from public.todos where user_id=auth.uid() and qc_activity_type is not null));
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('qc68: submission notification links to script',exists(select 1 from public.notifications where user_id=auth.uid() and kind='qc_submission' and link='/naskah/'||:'cid'));
select public.qc_review(:'qid','revisi','minor','{}','QA note','[]'::jsonb);
select test.check('qc68: actual reviewer gets completed QC todo',exists(select 1 from public.todos where user_id=auth.uid() and date=public.today_wib() and qc_activity_type='naskah' and done and progress=100 and output_type is null and qc_activity_items @> jsonb_build_array(jsonb_build_object('id',:'qid','decision','revisi'))));
select test.check('qc68: generated row cannot be edited manually',test.fails('update public.todos set title=''fake'' where user_id=auth.uid() and qc_activity_type=''naskah'''));
reset role;
select test.login('Cindy');
set role authenticated;
update public.content_items set content='[{"id":"qa-original","type":"paragraph","content":[{"type":"text","text":"Revised"}]}]' where id=:'cid';
select public.qc_resubmit(:'qid','https://creative.lkbimrbob.com/preview-dashboard/scripts-v3/'||:'cid','QA done');
reset role;
select test.login('Dewi');
set role authenticated;
select public.qc_review(:'qid','acc',null,'{}','','[]'::jsonb);
select test.check('qc68: repeated same-day review does not duplicate work',(select count(*)=1 from public.todos where user_id=auth.uid() and date=public.today_wib() and qc_activity_type='naskah' and qc_activity_items @> jsonb_build_array(jsonb_build_object('id',:'qid','decision','acc'))));
select test.check('qc68: original version remains unchanged',(select script_snapshot->'content'->0->'content'->0->>'text'='Original' from public.qc_rounds where item_id=:'qid' and round_no=1 and layer=1));
select test.check('qc68: second version saved',(select script_snapshot->'content'->0->'content'->0->>'text'='Revised' from public.qc_rounds where item_id=:'qid' and round_no=2 and layer=1));
select public.qc_forward(:'qid');
reset role;
select test.login('Bayu');
set role authenticated;
select public.qc_review(:'qid','acc',null,'{}','','[]'::jsonb);
select test.check('qc68: SPV has separate reviewer log',exists(select 1 from public.todos where user_id=auth.uid() and qc_activity_type='naskah' and qc_activity_items @> jsonb_build_array(jsonb_build_object('id',:'qid','decision','acc'))));
select test.check('qc68: leader scoring unaffected',(select jenis='minor' and total_revisi=1 and spv_jenis='no_revisi' from public.qc_items where id=:'qid'));
reset role;
do $$begin if exists(select 1 from test.results where name like 'qc68:%' and not ok) then raise exception 'QC activity QA failed';end if;end$$;
rollback;
