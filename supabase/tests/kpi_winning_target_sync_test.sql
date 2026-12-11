\set ON_ERROR_STOP 1
begin;
select test.login('Bayu');set role authenticated;
update public.kpi_indicators set target=7 where user_id=test.uid('Dewi') and period_id=public.current_period_id() and name='Winning content seluruh tim';
do $$begin
 if not exists(select 1 from public.kpi_indicators where user_id=test.uid('Bayu') and period_id=public.current_period_id() and name='Winning content sosmed' and target=7) then raise exception 'Leader target did not propagate';end if;
end$$;
update public.kpi_indicators set target=99 where user_id=test.uid('Bayu') and period_id=public.current_period_id() and name='Winning content sosmed';
do $$begin
 if not exists(select 1 from public.kpi_indicators where user_id=test.uid('Bayu') and period_id=public.current_period_id() and name='Winning content sosmed' and target=7) then raise exception 'SPV target diverged';end if;
end$$;
reset role;
rollback;
\echo PASS: leader winning target stays synchronized.
