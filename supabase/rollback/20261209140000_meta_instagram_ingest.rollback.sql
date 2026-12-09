-- Rollback 20261209140000_meta_instagram_ingest. Data Instagram yang sudah masuk lewat jalur ini tidak ikut dihapus.
drop function if exists public.ingest_instagram_api(text, jsonb);
drop table if exists public.ingest_secrets;
