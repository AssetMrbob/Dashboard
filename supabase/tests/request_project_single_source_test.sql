\set ON_ERROR_STOP 1
-- Candidate-specific tests on disposable DB only; no production data.
begin;
select test.login('Ilham');
set role authenticated;
insert into public.marketing_requests(requester_id,requester_name,division,title,brief)
values (auth.uid(),'QA','Marketing','QA request parent','Brief pengujian parent dan project') returning id as req \gset
update public.marketing_requests set review_status='disetujui' where id=:'req';
select public.plan_marketing_request(:'req', public.today_wib()+2, test.uid('Reni'));
select id as proj from public.projects where request_id=:'req' \gset
select public.plan_marketing_request(:'req', public.today_wib()+3, test.uid('Reni'));
select test.check('request-single: one project after repeated assign',(select count(*)=1 from public.projects where request_id=:'req'));
insert into public.ad_scripts(team_id,title,platform,request_id,content) values(public.my_team_id(),'QA request parent','other',:'req','[{"type":"paragraph"}]') returning id as doc \gset
select public.create_script_share('ad',:'doc','view') as share_token \gset
update public.marketing_requests set title='QA parent renamed', requested_deadline=public.today_wib()+7 where id=:'req';
select test.check('request-single: parent title & deadline projected',(select title='QA parent renamed' and deadline=public.today_wib()+7 from public.projects where id=:'proj') and (select title='QA parent renamed' from public.ad_scripts where id=:'doc'));
select test.check('request-single: child title cannot diverge',test.fails(format('update public.projects set title=''divergent'' where id=%L',:'proj')));
select test.check('request-single: child document cannot diverge',test.fails(format('update public.projects set content=''[{"type":"paragraph"}]'' where id=%L',:'proj')));
select test.check('request-single: direct child delete blocked',test.fails(format('delete from public.projects where id=%L',:'proj')));
select test.check('request-single: active parent delete blocked',test.fails(format('select public.delete_marketing_request(%L)',:'req')));
-- Baseline account tests intentionally deactivate Amar; retain the rejection and use an active teammate.
select test.check('request-single: inactive member cannot be added',test.fails(format('select public.project_add_member(%L,%L,''anggota'')',:'proj',test.uid('Amar'))));
select public.project_add_member(:'proj',test.uid('Ilham'),'anggota');
insert into public.project_tasks(project_id,title,pic_id) values(:'proj','QA linked task',test.uid('Ilham'));
insert into public.ad_script_comments(script_id,body) values(:'doc','QA linked comment');
update public.marketing_requests set status='selesai' where id=:'req';
select test.check('request-single: status stays synchronized',(select status::text='selesai' from public.projects where id=:'proj'));
reset role;
select test.login('Reni');
set role authenticated;
select test.check('request-single: staff cannot delete parent',test.fails(format('select public.delete_marketing_request(%L)',:'req')));
select test.check('request-single: staff cannot delete linked child',test.fails(format('delete from public.projects where id=%L',:'proj')));
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('request-single: social leader cannot delete parent',test.fails(format('select public.delete_marketing_request(%L)',:'req')));
reset role;
select test.logout();
set role anon;
select test.check('request-single: anon cannot delete',test.fails(format('select public.delete_marketing_request(%L)',:'req')));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('request-single: marketing leader deletes parent',public.delete_marketing_request(:'req'));
reset role;
select test.check('request-single: both records & children gone',
  not exists(select 1 from public.marketing_requests where id=:'req') and not exists(select 1 from public.projects where id=:'proj')
  and not exists(select 1 from public.marketing_request_tracking where id=:'req') and not exists(select 1 from public.project_members where project_id=:'proj')
  and not exists(select 1 from public.project_tasks where project_id=:'proj') and not exists(select 1 from public.ad_scripts where id=:'doc')
  and not exists(select 1 from public.ad_script_comments where script_id=:'doc') and not exists(select 1 from public.script_shares where script_id=:'doc' and script_kind='ad'));
select test.login('Bayu');
set role authenticated;
insert into public.marketing_requests(requester_name,division,title,brief,external_source,external_id)
values('QA','Marketing','QA legacy','Brief pengujian import','sheet_2026','qa-request-single-deletion') returning id as legacy \gset
update public.marketing_requests set review_status='disetujui' where id=:'legacy';
select public.plan_marketing_request(:'legacy',public.today_wib()+2,test.uid('Reni'));
update public.marketing_requests set status='selesai' where id=:'legacy';
select test.check('request-single: SPV can delete',public.delete_marketing_request(:'legacy'));
select test.check('request-single: deleted import tombstone readable by manager','qa-request-single-deletion'=any(public.deleted_legacy_request_ids()));
select test.check('request-single: reimport blocked',test.fails('insert into public.marketing_requests(requester_name,division,title,brief,external_source,external_id) values(''QA'',''Marketing'',''QA legacy'',''Brief pengujian import'',''sheet_2026'',''qa-request-single-deletion'')'));
insert into public.projects(user_id,title) values(test.uid('Bayu'),'QA regular project unchanged') returning id as regular \gset
with d as(delete from public.projects where id=:'regular' returning id) select test.check('request-single: regular project deletion unchanged',exists(select 1 from d));
reset role;
select case when ok then 'LULUS' else 'GAGAL' end as hasil,name from test.results where name like 'request-single:%' order by n;
do $$ begin if exists(select 1 from test.results where name like 'request-single:%' and not ok) then raise exception 'Request single source QA failed'; end if; end $$;
rollback;
