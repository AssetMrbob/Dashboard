-- Pendaftaran akun Instagram untuk shadow ingestion oleh Super Admin (lewat halaman admin Meta Sync).
-- Validasi kecocokan dengan Metricool dilakukan di server sebelum fungsi ini dipanggil; fungsi hanya menerima Super Admin
-- yang login (bukan anon), dan hanya menulis meta_ig_accounts. Rollback: supabase/rollback/20261209160000_meta_register_account.rollback.sql
create or replace function public.meta_register_account(p_ig_id text, p_username text) returns void
language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_super_admin() then raise exception 'Tidak diizinkan' using errcode = '42501'; end if;
  if p_ig_id is null or p_ig_id !~ '^[0-9]{5,25}$' then raise exception 'ig_id tidak valid'; end if;
  insert into public.meta_ig_accounts as a (ig_id, username, label, maps_to_social_platform, in_scope, notes)
  values (p_ig_id, left(p_username, 60), 'Instagram utama', 'instagram', true, 'Terdaftar via halaman admin Meta Sync setelah validasi dengan Metricool')
  on conflict (ig_id) do update set username = excluded.username, in_scope = true, maps_to_social_platform = 'instagram', updated_at = now();
end $fn$;
revoke execute on function public.meta_register_account(text, text) from public, anon;
grant execute on function public.meta_register_account(text, text) to authenticated, service_role;
