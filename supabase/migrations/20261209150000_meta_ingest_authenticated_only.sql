-- Koreksi 20261209140000_meta_instagram_shadow: aturan keamanan repo = role anon tidak boleh punya EXECUTE fungsi public
-- (kecuali daftar halaman publik di rls_test.sql). Ingestion Meta memakai akun server-side khusus (pengguna auth "bot"
-- dengan role authenticated tanpa peran/tim, jadi tidak bisa membaca data apa pun), BUKAN anon dan BUKAN service_role di Vercel.
-- Lapisan keamanan: (1) hanya uid terdaftar di ingest_secrets.allowed_uid, (2) secret terpisah META_INGEST_SECRET (hash SHA-256),
-- (3) akun harus in_scope. Fungsi inti tidak bisa dipanggil langsung oleh anon/authenticated.
-- Rollback: supabase/rollback/20261209150000_meta_ingest_authenticated_only.rollback.sql

alter table public.ingest_secrets add column if not exists allowed_uid uuid;

alter function public.ingest_meta_instagram(text, jsonb) rename to ingest_meta_instagram_core;
revoke execute on function public.ingest_meta_instagram_core(text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_meta_instagram_core(text, jsonb) to service_role;

create function public.ingest_meta_instagram(p_secret text, payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.ingest_secrets where name = 'meta_instagram_ingest' and allowed_uid = v_uid) then
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  return public.ingest_meta_instagram_core(p_secret, payload);
end $fn$;

revoke execute on function public.ingest_meta_instagram(text, jsonb) from public, anon;
grant execute on function public.ingest_meta_instagram(text, jsonb) to authenticated, service_role;
