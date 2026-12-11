\set ON_ERROR_STOP 1
begin;
select test.login('Dewi');
set role authenticated;
insert into public.kpi_campaigns(period_id,title,creator_id,approved,executed,cross_division)
select id,'QA linked campaign',test.uid('Cindy'),true,true,true from public.periods where status='berjalan';
do $$begin
 if not exists(select 1 from public.kpi_campaigns where title='QA linked campaign' and recorded_by=auth.uid()) then raise exception 'Campaign not saved';end if;
 if not test.fails($q$insert into public.kpi_campaigns(period_id,title,creator_id) select id,'QA wrong PIC',test.uid('Reni') from public.periods where status='berjalan'$q$) then raise exception 'Cross-team PIC permitted';end if;
end$$;
reset role;
select test.login('Cindy');
set role authenticated;
do $$begin
 if not exists(select 1 from public.kpi_campaigns where title='QA linked campaign') then raise exception 'PIC cannot see campaign';end if;
 if not test.fails($q$insert into public.kpi_campaigns(period_id,title) select id,'Staff forged campaign' from public.periods where status='berjalan'$q$) then raise exception 'Staff wrote campaign';end if;
end$$;
reset role;
select test.login('Ilham');set role authenticated;
do $$begin if exists(select 1 from public.kpi_campaigns) then raise exception 'Marketing leader saw Sosmed campaigns';end if;end$$;
reset role;
select test.login('Bayu');set role authenticated;
do $$begin if not exists(select 1 from public.kpi_campaigns where title='QA linked campaign') then raise exception 'SPV cannot read campaign';end if;end$$;
reset role;
rollback;
\echo PASS: Campaign single source RLS.
