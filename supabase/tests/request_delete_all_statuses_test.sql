\set ON_ERROR_STOP 1
begin;
select test.login('Ilham');
set role authenticated;
do $$
declare
  rid uuid;
  pid uuid;
  st text;
begin
  -- Test waiting, canceled, scheduled, working, revision and completed.
  foreach st in array array['antrian','canceled','dijadwalkan','dikerjakan','revisi','selesai'] loop
    insert into public.marketing_requests(requester_id,requester_name,division,title,brief)
    values(auth.uid(),'QA','Marketing','QA delete '||st,'QA all status delete') returning id into rid;
    pid := null;
    if st='canceled' then
      update public.marketing_requests set review_status='ditolak' where id=rid;
    elsif st<>'antrian' then
      update public.marketing_requests set review_status='disetujui' where id=rid;
      perform public.plan_marketing_request(rid,public.today_wib()+2,test.uid('Reni'));
      update public.marketing_requests set status=st where id=rid;
      select id into pid from public.projects where request_id=rid;
      if pid is null then raise exception 'Expected linked project for %',st; end if;
      perform test.check('request-all-status: direct child delete denied '||st,test.fails(format('delete from public.projects where id=%L',pid)));
    end if;
    perform test.check('request-all-status: leader deletes '||st,public.delete_marketing_request(rid));
    perform test.check('request-all-status: parent and child gone '||st,
      not exists(select 1 from public.marketing_requests where id=rid)
      and not exists(select 1 from public.projects where request_id=rid));
  end loop;
end $$;
-- Unauthorized actors still cannot delete an active request.
insert into public.marketing_requests(requester_id,requester_name,division,title,brief)
values(auth.uid(),'QA','Marketing','QA access active','QA authorization') returning id as req \gset
update public.marketing_requests set review_status='disetujui' where id=:'req';
select public.plan_marketing_request(:'req',public.today_wib()+2,test.uid('Reni'));
reset role;
select test.login('Reni');
set role authenticated;
select test.check('request-all-status: staff denied',test.fails(format('select public.delete_marketing_request(%L)',:'req')));
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('request-all-status: other leader denied',test.fails(format('select public.delete_marketing_request(%L)',:'req')));
reset role;
select test.logout();
set role anon;
select test.check('request-all-status: anon denied',test.fails(format('select public.delete_marketing_request(%L)',:'req')));
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('request-all-status: SPV deletes active',public.delete_marketing_request(:'req'));
reset role;
select case when ok then 'LULUS' else 'GAGAL' end as hasil,name from test.results where name like 'request-all-status:%' order by n;
do $$ begin if exists(select 1 from test.results where name like 'request-all-status:%' and not ok) then raise exception 'Request all-status QA failed'; end if; end $$;
rollback;
