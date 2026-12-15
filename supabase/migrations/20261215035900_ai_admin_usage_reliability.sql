-- Preserve last successful official aggregates across temporary provider failures.
-- A manual Billing balance may be saved without a valid cost baseline; no estimate is made until reconfirmed.
alter table public.ai_credit_balance alter column baseline_cost_usd drop not null;
alter table public.ai_credit_balance alter column costs_fetched_at drop not null;
alter table public.ai_credit_balance add constraint ai_credit_baseline_pair check ((baseline_cost_usd is null) = (costs_fetched_at is null));

create table public.ai_admin_usage_snapshot (
  scope text not null check (scope ~ '^[0-9a-f]{64}$'),
  period_start bigint not null check (period_start > 0),
  kind text not null check (kind in ('monthly','historical')),
  attempted_at timestamptz not null default '1970-01-01 00:00:00+00',
  payload jsonb check (payload is null or (jsonb_typeof(payload)='object' and octet_length(payload::text)<1048576)),
  primary key(scope,period_start,kind)
);
alter table public.ai_admin_usage_snapshot enable row level security;
revoke all on public.ai_admin_usage_snapshot from public, anon, authenticated;
grant select,insert,update on public.ai_admin_usage_snapshot to authenticated;
create policy ai_admin_usage_snapshot_read on public.ai_admin_usage_snapshot for select to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role::text='super_admin' and p.active and not coalesce(p.qa_only,false)));
create policy ai_admin_usage_snapshot_insert on public.ai_admin_usage_snapshot for insert to authenticated
with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role::text='super_admin' and p.active and not coalesce(p.qa_only,false)));
create policy ai_admin_usage_snapshot_update on public.ai_admin_usage_snapshot for update to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role::text='super_admin' and p.active and not coalesce(p.qa_only,false)))
with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role::text='super_admin' and p.active and not coalesce(p.qa_only,false)));
