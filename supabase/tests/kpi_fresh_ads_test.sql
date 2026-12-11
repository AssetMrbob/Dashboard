\set ON_ERROR_STOP 1
begin;
select test.login('Ilham');
set role authenticated;
insert into public.kpi_fresh_ads(period_id,content_key,content_url,original_published_date,date_source,creator_id,editor_id,leader_confirmed_fresh,leader_marked_winning)
select id,'ig:QA','https://instagram.com/p/QA',start_date,'manual',test.uid('Reni'),test.uid('Alin'),true,true from public.periods where status='berjalan';
do $$begin
 if not exists(select 1 from public.kpi_fresh_ads where content_key='ig:QA' and reviewed_by=auth.uid()) then raise exception 'Leader review not persisted';end if;
 if not test.fails($q$insert into public.kpi_fresh_ads(period_id,content_key,content_url,original_published_date,date_source,creator_id,leader_confirmed_fresh,leader_marked_winning) select id,'ig:QA2','https://instagram.com/p/QA2',start_date-100,'manual',test.uid('Reni'),true,true from public.periods where status='berjalan'$q$) then raise exception 'Old creative counted as fresh';end if;
 if not test.fails($q$insert into public.kpi_fresh_ads(period_id,content_key,content_url,original_published_date,date_source,creator_id,leader_confirmed_fresh,leader_marked_winning) select id,'ig:QA','https://instagram.com/p/QA',start_date,'manual',test.uid('Reni'),true,true from public.periods where status='berjalan'$q$) then raise exception 'Duplicate creative accepted';end if;
end$$;
-- One preceding period is eligible; the global key still prevents a second claim.
insert into public.kpi_fresh_ads(period_id,content_key,content_url,original_published_date,date_source,creator_id,leader_confirmed_fresh,leader_marked_winning)
select p.id,'ig:PREV','https://instagram.com/p/PREV',prev.start_date,'manual',test.uid('Reni'),true,true
from public.periods p cross join lateral (select start_date from public.periods where end_date<p.start_date order by end_date desc limit 1) prev where p.status='berjalan';
reset role;
select test.login('Reni');
set role authenticated;
do $$begin
 if not exists(select 1 from public.kpi_fresh_ads where content_key='ig:QA') then raise exception 'Marketing member cannot read review';end if;
 if not test.fails($q$insert into public.kpi_fresh_ads(period_id,content_key,content_url,original_published_date,date_source,creator_id,leader_confirmed_fresh,leader_marked_winning) select id,'ig:QA3','https://instagram.com/p/QA3',start_date,'manual',test.uid('Reni'),true,true from public.periods where status='berjalan'$q$) then raise exception 'Staff could mark own winning';end if;
end$$;
reset role;
select test.login('Dewi');
set role authenticated;
do $$begin if exists(select 1 from public.kpi_fresh_ads) then raise exception 'Social leader can read Marketing reviews';end if;end$$;
reset role;
select test.login('Bayu');
set role authenticated;
do $$begin if not exists(select 1 from public.kpi_fresh_ads where content_key='ig:QA') then raise exception 'SPV cannot read review';end if;end$$;
reset role;
do $$begin
 if has_table_privilege('authenticated','public.kpi_fresh_ads','truncate') or has_table_privilege('anon','public.kpi_fresh_ads','select') then raise exception 'Excessive review grants';end if;
end$$;
rollback;
\echo PASS: Fresh creative review access, freshness and uniqueness.
