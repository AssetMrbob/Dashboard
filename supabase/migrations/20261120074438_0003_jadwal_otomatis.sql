-- =====================================================================
-- Phase 2 — Jadwal otomatis (pg_cron di Supabase).
--   00.01 WIB setiap hari : periode baru + status periode, carry-over to-do
--   16.00 WIB Senin–Jumat : pengingat laporan harian (notifikasi dashboard)
-- Waktu cron dalam UTC (WIB = UTC+7).
-- Di DB tanpa pg_cron (uji lokal) bagian ini dilewati.
-- =====================================================================

create or replace function public.daily_maintenance() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.ensure_periods();
  perform public.carry_over_todos(null);
end $$;
revoke execute on function public.daily_maintenance() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('harian-0001-wib', '1 17 * * *',
                          'select public.daily_maintenance()');
    perform cron.schedule('pengingat-laporan-1600-wib', '0 9 * * 1-5',
                          'select public.send_report_reminders()');
  else
    raise notice 'pg_cron tidak tersedia — jadwal dilewati';
  end if;
end $$;
