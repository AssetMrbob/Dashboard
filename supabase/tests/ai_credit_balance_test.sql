-- Disposable local integration test; roll back all credit fixtures.
\set ON_ERROR_STOP 1
begin;
-- ================= AI credit balance: active SPV only =================
select test.login('Bayu');
set local role authenticated;
select test.check('credit: SPV can record verified balance',
  not test.fails($sql$insert into public.ai_credit_balance(scope,balance_usd,baseline_cost_usd,anchor_start,confirmed_at,costs_fetched_at,updated_by)
    values(repeat('a',64),5,0.08,1796083200,now(),now(),auth.uid())$sql$));
select test.check('credit: SPV can read recorded balance',
  (select count(*)=1 from public.ai_credit_balance where balance_usd=5));
with u as (update public.ai_credit_balance set balance_usd=4.9 returning 1)
select test.check('credit: SPV can update balance', (select count(*)=1 from u));
reset role;
select test.logout();

select test.login('Dewi');
set local role authenticated;
select test.check('credit: leader cannot read balance', (select count(*)=0 from public.ai_credit_balance));
select test.check('credit: leader cannot create balance',
  test.fails($sql$insert into public.ai_credit_balance(scope,balance_usd,baseline_cost_usd,anchor_start,confirmed_at,costs_fetched_at,updated_by)
    values(repeat('b',64),5,0,1796083200,now(),now(),auth.uid())$sql$));
with u as (update public.ai_credit_balance set balance_usd=1 returning 1)
select test.check('credit: leader cannot update balance', (select count(*)=0 from u));
reset role;
select test.logout();

select test.login('Mario');
set local role authenticated;
select test.check('credit: member cannot read balance', (select count(*)=0 from public.ai_credit_balance));
reset role;
select test.logout();


-- QA-only account is a member without a team, per production profile constraints.
update public.profiles set qa_only=true,team_id=null,fills_daily=false where id=test.uid('Reni');
select test.login('Reni');
set local role authenticated;
select test.check('credit: QA account cannot read balance',(select count(*)=0 from public.ai_credit_balance));
select test.check('credit: QA account cannot create balance',test.fails($$insert into public.ai_credit_balance(scope,balance_usd,baseline_cost_usd,anchor_start,confirmed_at,costs_fetched_at,updated_by) values(repeat('c',64),5,0,1796083200,now(),now(),auth.uid())$$));
reset role;
select test.logout();

select name,ok from test.results where name like 'credit:%' order by n;
do $$ begin
  if exists(select 1 from test.results where name like 'credit:%' and not ok) then
    raise exception 'AI credit balance RLS checks failed';
  end if;
end $$;
rollback;
