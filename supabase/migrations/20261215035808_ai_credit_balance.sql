-- Additive: one manually confirmed credit snapshot per configured OpenAI credential.
-- No changes to inference, payment, or budget guard.
create table public.ai_credit_balance (
  scope text primary key check (scope ~ '^[0-9a-f]{64}$'),
  balance_usd numeric(14,6) not null check (balance_usd >= 0 and balance_usd <= 100000),
  baseline_cost_usd numeric(18,8) not null,
  anchor_start bigint not null check (anchor_start > 0),
  confirmed_at timestamptz not null,
  costs_fetched_at timestamptz not null,
  updated_by uuid not null references public.profiles(id)
);
alter table public.ai_credit_balance enable row level security;
revoke all on public.ai_credit_balance from public, anon, authenticated;
grant select, insert, update on public.ai_credit_balance to authenticated;
create policy ai_credit_balance_read on public.ai_credit_balance for select to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role::text='super_admin' and p.active and not coalesce(p.qa_only,false)));
create policy ai_credit_balance_insert on public.ai_credit_balance for insert to authenticated
with check (updated_by=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role::text='super_admin' and p.active and not coalesce(p.qa_only,false)));
create policy ai_credit_balance_update on public.ai_credit_balance for update to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role::text='super_admin' and p.active and not coalesce(p.qa_only,false)))
with check (updated_by=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role::text='super_admin' and p.active and not coalesce(p.qa_only,false)));
