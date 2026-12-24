-- =====================================================================
-- To-do otomatis saat jadwal isi KPI (Owner, 24 Des 2026)
--   Senin 08.00 WIB, tiap 4 minggu sejak 7 Des 2026 (berikutnya 4 Jan 2027):
--     semua anggota tim yang wajib isi harian (member + leader) dapat to-do
--     "Isi KPI periode ini" (deadline hari itu, link /target-kpi).
--   Senin 08.00 WIB, tiap 2 minggu sejak 7 Des 2026 (berikutnya 4 Jan 2027):
--     Cindy & Dewi  -> to-do "Isi KPI tutor sosmed"
--     Ilham & Reni  -> to-do "Isi KPI tutor marketing"
--   Notifikasi tetap dikirim seperti sebelumnya; judul tutor kini per tim.
--   To-do otomatis berkategori 'Pengingat KPI' dan tidak dihitung sebagai
--   "sudah isi to-do" pada ringkasan leader 09.00.
--   Anti-dobel per orang per hari. Belum selesai -> ikut carry-over biasa.
-- =====================================================================

create or replace function public.send_kpi_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare
  d date := public.today_wib();
  minggu int := (d - date '2026-12-07') / 7;
  n int := 0; m int := 0; a int := 0; b int := 0;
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

    insert into public.todos (user_id, date, title, deadline, category, work_url)
    select p.id, d, 'Isi KPI periode ini', d, 'Pengingat KPI', 'https://creative.lkbimrbob.com/target-kpi'
    from public.profiles p
    where p.active and p.fills_daily and p.team_id is not null and p.role in ('member', 'leader')
      and not exists (select 1 from public.todos t where t.user_id = p.id and t.date = d
                        and t.title = 'Isi KPI periode ini');
    get diagnostics a = row_count;
  end if;

  if minggu % 2 = 0 then
    insert into public.notifications (user_id, kind, title, body, link)
    select p.id, 'kpi_tutor_talent',
           case when p.nickname in ('Cindy', 'Dewi') then 'Isi KPI tutor sosmed' else 'Isi KPI tutor marketing' end,
           'Jadwal 2 mingguan. Isi hari ini ya.', null
    from public.profiles p
    where p.active and p.nickname in ('Cindy', 'Dewi', 'Ilham', 'Reni')
      and not exists (select 1 from public.notifications x where x.user_id = p.id and x.kind = 'kpi_tutor_talent'
                        and (x.created_at at time zone 'Asia/Jakarta')::date = d);
    get diagnostics m = row_count;

    insert into public.todos (user_id, date, title, deadline, category)
    select p.id, d, j.judul, d, 'Pengingat KPI'
    from public.profiles p
    join (values ('Cindy', 'Isi KPI tutor sosmed'), ('Dewi', 'Isi KPI tutor sosmed'),
                 ('Ilham', 'Isi KPI tutor marketing'), ('Reni', 'Isi KPI tutor marketing')) j(nama, judul)
      on j.nama = p.nickname
    where p.active
      and not exists (select 1 from public.todos t where t.user_id = p.id and t.date = d and t.title = j.judul);
    get diagnostics b = row_count;
  end if;
  return n + m + a + b;
end $$;
revoke execute on function public.send_kpi_reminders() from public, anon, authenticated;

-- Ringkasan leader 09.00: to-do otomatis 'Pengingat KPI' tidak dianggap sebagai to-do yang diisi sendiri.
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
          when 'todo' then not exists (select 1 from public.todos t where t.user_id = p.id and t.date = d and t.carried_from is null
                                         and t.category is distinct from 'Pengingat KPI')
          else not exists (select 1 from public.daily_reports r where r.user_id = p.id and r.date = d)
        end
    and not exists (select 1 from public.notifications x where x.user_id = l.id and x.kind = jenis
                      and (x.created_at at time zone 'Asia/Jakarta')::date = d)
  group by l.id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.send_leader_digest(text) from public, anon, authenticated;
