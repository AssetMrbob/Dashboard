-- Rollback 20261209140000_meta_instagram_shadow. Hanya menghapus objek baru; social_* dan KPI tidak pernah disentuh.
drop function if exists public.ingest_meta_instagram(text, jsonb);
drop view if exists public.meta_vs_metricool_daily;
drop view if exists public.meta_vs_metricool_posts;
drop table if exists public.meta_ingest_runs;
drop table if exists public.meta_ig_audience;
drop table if exists public.meta_ig_daily;
drop table if exists public.meta_ig_posts;
drop table if exists public.meta_ig_accounts;
drop table if exists public.metric_source_policy;
drop table if exists public.ingest_secrets;
-- Hanya matikan data Meta tanpa menghapus tabel: update public.metric_source_policy set source = 'metricool';
