-- DESIGN DRAFT ONLY. NOT A MIGRATION. Do not execute on production.
-- Review data retention/usage terms and validate TikTok payload before generating migration.
-- Service-only staging: no browser access, no RLS policy for clients.
begin;
create table public.trend_radar_daily_runs (
  run_date date primary key,
  state text not null default 'running' check (state in ('running','done','failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  source text not null default 'tiktok_discovery' check (source='tiktok_discovery'),
  country text not null default 'ID' check (country='ID'),
  period text not null default '1DAY' check (period='1DAY'),
  report jsonb,
  error_code text,
  check (report is null or jsonb_typeof(report)='object'),
  check (state <> 'done' or (finished_at is not null and report is not null)),
  check (state <> 'failed' or finished_at is not null)
);
alter table public.trend_radar_daily_runs enable row level security;
revoke all on public.trend_radar_daily_runs from public, anon, authenticated;
grant select, insert, update on public.trend_radar_daily_runs to service_role;
commit;
-- Future cloud worker claims a date before making any provider call:
-- INSERT ... ON CONFLICT (run_date) DO NOTHING RETURNING run_date.
-- Stop if no row returned. No automatic retry; do not reset failed reservations.
-- No secrets, advertiser IDs, internal analytics or raw responses in report/error_code.
-- Cron is deliberately absent. Activation requires separate approval and staging smoke.
