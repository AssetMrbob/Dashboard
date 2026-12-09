-- Kembalikan ke bentuk 20261209140000 (anon EXECUTE; akan membuat test:rls gagal lagi, hanya untuk darurat).
drop function if exists public.ingest_meta_instagram(text, jsonb);
alter function public.ingest_meta_instagram_core(text, jsonb) rename to ingest_meta_instagram;
grant execute on function public.ingest_meta_instagram(text, jsonb) to anon;
alter table public.ingest_secrets drop column if exists allowed_uid;
