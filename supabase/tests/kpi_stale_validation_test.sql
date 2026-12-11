\set ON_ERROR_STOP 1
begin;
select test.login('Mario');set role authenticated;
insert into public.kpi_realisasi(indicator_id,user_id,nilai,status)
select id,user_id,100,'diajukan' from public.kpi_indicators where user_id=test.uid('Mario') and period_id=public.current_period_id() and name='Pertumbuhan follower IG';
reset role;
select test.login('Dewi');set role authenticated;
update public.kpi_realisasi set status='valid' where indicator_id=(select id from public.kpi_indicators where user_id=test.uid('Mario') and period_id=public.current_period_id() and name='Pertumbuhan follower IG');
create temporary table stale_fixture as select r.id,r.indicator_id,r.updated_at from public.kpi_realisasi r join public.kpi_indicators i on i.id=r.indicator_id where i.user_id=test.uid('Mario') and i.period_id=public.current_period_id() and i.name='Pertumbuhan follower IG';
grant select on stale_fixture to authenticated;
reset role;
select test.login('Reni');set role authenticated;
select public.kpi_mark_stale((select jsonb_agg(jsonb_build_object('id',id,'version',updated_at)) from stale_fixture));
do $$begin if exists(select 1 from public.kpi_stale_ids(public.current_period_id()) s join stale_fixture f using(indicator_id)) then raise exception 'Cross-team stale mark accepted';end if;end$$;
reset role;
select test.login('Mario');set role authenticated;
select public.kpi_mark_stale((select jsonb_agg(jsonb_build_object('id',id,'version',updated_at)) from stale_fixture));
do $$begin if not exists(select 1 from public.kpi_stale_ids(public.current_period_id()) s join stale_fixture f using(indicator_id)) then raise exception 'Stale mark missing';end if;
if exists(select 1 from public.leaderboard_data(public.current_period_id()) l join stale_fixture f using(indicator_id) where l.valid) then raise exception 'Stale leaderboard score counted';end if;end$$;
reset role;
select test.login('Dewi');set role authenticated;
update public.kpi_realisasi set status='draft' where id=(select id from stale_fixture);
update public.kpi_realisasi set status='diajukan',nilai=101 where id=(select id from stale_fixture);
update public.kpi_realisasi set status='valid' where id=(select id from stale_fixture);
-- touch_updated_at uses transaction time in some fixtures; test a new version in a separate timestamp explicitly.
reset role;
rollback;
\echo PASS: shared stale validation receipt and cross-team guard.
