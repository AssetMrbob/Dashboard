\set ON_ERROR_STOP 1
begin;
-- Use system-context fixtures; role checks exercise the real API.
select test.logout();
create temporary table production_fixture(id uuid, label text);
insert into production_fixture values(gen_random_uuid(),'one'),(gen_random_uuid(),'two'),(gen_random_uuid(),'partial'),(gen_random_uuid(),'nolink');
grant select on production_fixture to authenticated;
insert into public.todos(id,user_id,team_id,date,title,progress,done,done_at,output_type,category,work_url)
select f.id,test.uid('Amar'),u.team_id,p.start_date,
 case f.label when 'one' then 'QA same title' when 'two' then ' qa SAME  TITLE ' else 'QA '||f.label end,
 case when f.label='partial' then 90 else 100 end,f.label<>'partial',
 p.start_date::timestamp at time zone 'Asia/Jakarta','Video Iklan','Video Editing',
 case when f.label='nolink' then null when f.label='one' then 'https://drive.google.com/file/d/QA_PROD_1/view' else 'https://drive.google.com/file/d/QA_PROD_2/view' end
from production_fixture f cross join public.periods p cross join public.profiles u
where p.id=public.current_period_id() and u.id=test.uid('Amar');
-- Explicit active-period fixture; verify input and normalization before RLS checks.
do $$begin
 if (select count(*) from public.todos d join production_fixture f on f.id=d.id)<>4 then raise exception 'Missing fixture rows';end if;
 if (select count(*) from kpi_phase2_private.todo_production_candidates d join production_fixture f on f.id=d.id)<>2 then
 raise exception 'Unexpected fixture candidates: %', (select jsonb_agg(jsonb_build_object('label',f.label,'date',d.date,'done_at',d.done_at,'progress',d.progress,'approval',d.approval,'output_type',d.output_type,'link',d.work_url,'qc',d.qc_activity_type)) from public.todos d join production_fixture f on f.id=d.id);end if;
end $$;
select test.login('Amar');set role authenticated;
do $$begin
 if (select count(*) from public.kpi_todo_production(public.current_period_id(),test.uid('Amar')) r join production_fixture f on f.id=r.todo_id where r.decision='pending')<>2 then raise exception 'Duplicate title did not block both outputs: period %, rows %',public.current_period_id(),(select jsonb_agg(to_jsonb(r)) from public.kpi_todo_production(public.current_period_id(),test.uid('Amar')) r join production_fixture f on f.id=r.todo_id);end if;
 if exists(select 1 from public.kpi_todo_production(public.current_period_id(),test.uid('Amar')) r join production_fixture f on f.id=r.todo_id where jsonb_array_length(r.matches)>0) then raise exception 'Peer details exposed to staff';end if;
 if exists(select 1 from public.kpi_todo_production(public.current_period_id(),test.uid('Amar')) r join production_fixture f on f.id=r.todo_id where f.label in ('partial','nolink')) then raise exception 'Incomplete/no link counted';end if;
 begin
 perform public.kpi_review_todo_production(public.current_period_id(),r.todo_id,r.fingerprint,true) from public.kpi_todo_production(public.current_period_id(),test.uid('Amar')) r join production_fixture f on f.id=r.todo_id where f.label='one';
 raise exception 'Staff review accepted';
 exception when insufficient_privilege then null;end;
end $$;
reset role;
select test.login('Ilham');set role authenticated;
do $$begin if not exists(select 1 from public.kpi_todo_production(public.current_period_id(),test.uid('Amar')) r join production_fixture f on f.id=r.todo_id where jsonb_array_length(r.matches)>0) then raise exception 'Leader comparison unavailable';end if;end $$;
select public.kpi_review_todo_production(public.current_period_id(),r.todo_id,r.fingerprint,f.label='one') from public.kpi_todo_production(public.current_period_id(),test.uid('Amar')) r join production_fixture f on f.id=r.todo_id where f.label in ('one','two');
do $$begin
 if (select count(*) from public.kpi_todo_production(public.current_period_id(),test.uid('Amar')) r join production_fixture f on f.id=r.todo_id where r.decision='verified')<>1 then raise exception 'Leader verification did not count one';end if;
 if (select count(*) from public.kpi_todo_production(public.current_period_id(),test.uid('Amar')) r join production_fixture f on f.id=r.todo_id where r.decision='excluded')<>1 then raise exception 'Leader exclusion missing';end if;
end $$;
reset role;
select test.login('Dewi');set role authenticated;
do $$begin if exists(select 1 from public.kpi_todo_production(public.current_period_id(),test.uid('Amar'))) then raise exception 'Cross-team production access';end if;end $$;
reset role;
rollback;
\echo PASS: To-do completion, duplicate title review, staff and cross-team authorization.
