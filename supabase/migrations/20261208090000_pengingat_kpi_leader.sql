-- =====================================================================
-- Pengingat otomatis (Owner, 8 Des 2026)
--   Senin 08.00 WIB : KPI tim (tiap 4 Senin, mulai 7 Des 2026) — urgent, pop-up
--                     KPI tutor talent (tiap 2 Senin, mulai 7 Des 2026) — 2 leader + Cindy + Reni
--   09.00 WIB Sen–Jum : leader — anggota tim yang belum input to-do hari ini
--   16.00 WIB Sen–Jum : leader — anggota tim yang belum kirim laporan
-- Hanya fungsi + jadwal; tidak ada perubahan tabel. Semua anti-dobel per hari.
-- =====================================================================

create or replace function public.send_kpi_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare
  d date := public.today_wib();
  minggu int := (d - date '2026-12-07') / 7;
  n int := 0; m int := 0;
begin
  if extract(isodow from d) <> 1 or d < date '2026-12-07' then return 0; end if;

  if minggu % 4 = 0 then
    insert into public.notifications (user_id, kind, title, body, link)
    select p.id, 'kpi_urgent', 'Isi KPI hari ini',
           'Wajib diisi hari ini juga. Jangan sampai terlewat.', '/target-kpi'
    from public.profiles p
    where p.active and p.role in ('member', 'leader')
      and not exists (select 1 from public.notifications x where x.user_id = p.id and x.kind = 'kpi_urgent'
                        and (x.created_at at time zone 'Asia/Jakarta')::date = d);
    get diagnostics n = row_count;
  end if;

  if minggu % 2 = 0 then
    insert into public.notifications (user_id, kind, title, body, link)
    select p.id, 'kpi_tutor_talent', 'Isi KPI tutor talent',
           'Jadwal 2 mingguan. Isi hari ini ya.', null
    from public.profiles p
    where p.active and (p.role = 'leader' or p.nickname in ('Cindy', 'Reni'))
      and not exists (select 1 from public.notifications x where x.user_id = p.id and x.kind = 'kpi_tutor_talent'
                        and (x.created_at at time zone 'Asia/Jakarta')::date = d);
    get diagnostics m = row_count;
  end if;
  return n + m;
end $$;
revoke execute on function public.send_kpi_reminders() from public, anon, authenticated;

-- Ringkasan untuk leader: siapa saja anggota timnya yang belum input to-do (tipe 'todo')
-- atau belum kirim laporan (tipe 'laporan') hari ini. Leader tanpa nama yang tertinggal tidak dikirimi.
create or replace function public.send_leader_digest(tipe text) returns int
language plpgsql security definer set search_path = public as $$
declare
  d date := public.today_wib();
  jenis text := case tipe when 'todo' then 'leader_todo_belum' else 'leader_laporan_belum' end;
  n int;
begin
  if tipe not in ('todo', 'laporan') or extract(isodow from d) > 5 then return 0; end if;
  insert into public.notifications (user_id, kind, title, body, link)
  select l.id, jenis,
         case tipe when 'todo' then 'Belum isi to-do: ' else 'Belum laporan: ' end || string_agg(p.nickname, ', ' order by p.nickname),
         count(*) || ' anggota tim ' || case tipe when 'todo' then 'belum menulis to-do hari ini.' else 'belum mengirim laporan harian.' end,
         case tipe when 'todo' then '/absen' else '/laporan?scope=team' end
  from public.profiles l
  join public.profiles p on p.team_id = l.team_id and p.id <> l.id and p.active and p.fills_daily and p.role = 'member'
  where l.role = 'leader' and l.active
    and case tipe
          when 'todo' then not exists (select 1 from public.todos t where t.user_id = p.id and t.date = d and t.carried_from is null)
          else not exists (select 1 from public.daily_reports r where r.user_id = p.id and r.date = d)
        end
    and not exists (select 1 from public.notifications x where x.user_id = l.id and x.kind = jenis
                      and (x.created_at at time zone 'Asia/Jakarta')::date = d)
  group by l.id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.send_leader_digest(text) from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('pengingat-kpi-senin-0800-wib', '0 1 * * 1', 'select public.send_kpi_reminders()');
    perform cron.schedule('leader-todo-0900-wib', '0 2 * * 1-5', $c$select public.send_leader_digest('todo')$c$);
    perform cron.schedule('leader-laporan-1600-wib', '0 9 * * 1-5', $c$select public.send_leader_digest('laporan')$c$);
  end if;
end $$;
