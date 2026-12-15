-- Run only in the disposable RLS cluster; all fixtures rolled back.
\set ON_ERROR_STOP 1
begin;
select test.login('Bayu');
set local role authenticated;
select test.check('usage snapshot: SPV can save',not test.fails($sql$insert into public.ai_admin_usage_snapshot(scope,period_start,kind,payload) values(repeat('a',64),1796083200,'monthly','{"example":true}'::jsonb)$sql$));
select test.check('usage snapshot: SPV can read',(select count(*)=1 from public.ai_admin_usage_snapshot));
select test.check('usage snapshot: manual credit without baseline',not test.fails($sql$insert into public.ai_credit_balance(scope,balance_usd,anchor_start,confirmed_at,updated_by) values(repeat('d',64),5,1796083200,now(),auth.uid())$sql$));
select test.check('usage snapshot: mismatched baseline rejected',test.fails($sql$update public.ai_credit_balance set baseline_cost_usd=0.1 where scope=repeat('d',64)$sql$));
reset role;
select test.logout();
select test.login('Dewi');
set local role authenticated;
select test.check('usage snapshot: Leader cannot read',(select count(*)=0 from public.ai_admin_usage_snapshot));
select test.check('usage snapshot: Leader cannot insert',test.fails($sql$insert into public.ai_admin_usage_snapshot(scope,period_start,kind) values(repeat('b',64),1796083200,'monthly')$sql$));
with u as (update public.ai_admin_usage_snapshot set payload='{}' returning 1)
select test.check('usage snapshot: Leader cannot update',(select count(*)=0 from u));
reset role;
select test.logout();
select test.login('Mario');
set local role authenticated;
select test.check('usage snapshot: Staff cannot read',(select count(*)=0 from public.ai_admin_usage_snapshot));
reset role;
select test.logout();
do $body$ begin
  if exists(select 1 from test.results where name like 'usage snapshot:%' and not ok) then
    raise exception 'AI usage snapshot RLS checks failed';
  end if;
end $body$;
rollback;
