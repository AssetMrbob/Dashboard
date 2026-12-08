-- Rollback 20261208160000_member_absences.
create or replace function public.send_report_reminders() returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare n int;
begin
  if extract(isodow from public.today_wib()) > 5 then
    return 0;
  end if;
  insert into public.notifications (user_id, kind, title, body, link)
  select p.id, 'pengingat_laporan',
         'Laporan harian belum dikirim',
         'Batas kirim pukul 16.30 WIB. Buka Laporan Harian untuk mengirim.',
         '/laporan'
  from public.profiles p
  where p.active and p.fills_daily
    and not exists (select 1 from public.daily_reports r
                    where r.user_id = p.id and r.date = public.today_wib())
    and not exists (select 1 from public.notifications x
                    where x.user_id = p.id and x.kind = 'pengingat_laporan'
                      and (x.created_at at time zone 'Asia/Jakarta')::date = public.today_wib());
  get diagnostics n = row_count;
  return n;
end $function$;
drop table if exists public.member_absences;
