-- Kirim Web Push seketika: begitu ada antrean push baru, panggil fungsi pengirim (asinkron lewat pg_net).
-- Jadwal tiap menit (cron job creative-web-push) tetap ada sebagai cadangan.
-- Aman dipanggil bersamaan: creative_push_claim mengambil antrean secara atomik dengan sewa (lease).
create or replace function creative_push_private.kick() returns trigger
language plpgsql security definer set search_path='' as $$
declare secret text;
begin
  select decrypted_secret into secret from vault.decrypted_secrets where name='creative_push_cron_secret';
  if secret is null then return null; end if;
  perform net.http_post(
    url:='https://swujoziqhsiwckbytxso.supabase.co/functions/v1/creative-web-push',
    headers:=jsonb_build_object('Content-Type','application/json','x-creative-cron',secret),
    body:='{}'::jsonb, timeout_milliseconds:=30000);
  return null;
exception when others then
  -- Pengiriman seketika gagal tidak boleh menggagalkan notifikasi; cron tetap mengirim.
  return null;
end $$;
revoke all on function creative_push_private.kick() from public, anon, authenticated;
drop trigger if exists creative_push_kick on public.creative_push_jobs;
create trigger creative_push_kick after insert on public.creative_push_jobs
  for each statement execute function creative_push_private.kick();
