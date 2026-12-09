-- Super Admin (lewat halaman Meta Sync) dapat menyamakan hash secret ingestion dengan nilai META_INGEST_SECRET di server,
-- tanpa menyalin secret. Server menghitung SHA-256 sendiri; yang tersimpan tetap hanya hash. Bukan anon.
-- Rollback: supabase/rollback/20261209170000_meta_ingest_hash_admin.rollback.sql
create or replace function public.meta_set_ingest_hash(p_hash text) returns void
language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_super_admin() then raise exception 'Tidak diizinkan' using errcode = '42501'; end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'hash tidak valid'; end if;
  update public.ingest_secrets set secret_sha256 = p_hash, updated_at = now() where name = 'meta_instagram_ingest';
  if not found then raise exception 'Baris ingest_secrets belum ada'; end if;
end $fn$;
revoke execute on function public.meta_set_ingest_hash(text) from public, anon;
grant execute on function public.meta_set_ingest_hash(text) to authenticated, service_role;
