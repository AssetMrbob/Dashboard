-- Ketidakhadiran anggota (Sakit / Izin / Cuti), dicatat Leader atau SPV (keputusan Owner 8 Des 2026).
-- Hari tidak masuk tidak dihitung wajib lapor: tidak masuk "belum lapor", skor disiplin tidak turun,
-- dan pengingat laporan tidak dikirim.
create table if not exists public.member_absences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  date_from date not null,
  date_to date not null,
  kind text not null check (kind in ('sakit', 'izin', 'cuti')),
  note text not null default '' check (char_length(note) <= 300),
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now(),
  check (date_to >= date_from and date_to - date_from <= 60)
);
create index if not exists member_absences_user_dates on public.member_absences (user_id, date_from, date_to);
alter table public.member_absences enable row level security;

-- Baca: siapa pun yang boleh melihat profil anggota itu (pemiliknya, Leader timnya, SPV).
create policy member_absences_read on public.member_absences for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = member_absences.user_id and public.can_access(p.id, p.team_id)));
-- Tulis/hapus: hanya SPV atau Leader tim anggota tersebut.
create policy member_absences_insert on public.member_absences for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = member_absences.user_id and public.can_manage_team(p.team_id)));
create policy member_absences_delete on public.member_absences for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = member_absences.user_id and public.can_manage_team(p.team_id)));
create policy member_absences_update on public.member_absences for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = member_absences.user_id and public.can_manage_team(p.team_id)))
  with check (exists (select 1 from public.profiles p where p.id = member_absences.user_id and public.can_manage_team(p.team_id)));
grant select, insert, update, delete on public.member_absences to authenticated;

-- Pengingat laporan: lewati anggota yang tercatat tidak masuk hari ini.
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
    and not exists (select 1 from public.member_absences a
                    where a.user_id = p.id and public.today_wib() between a.date_from and a.date_to)
    and not exists (select 1 from public.notifications x
                    where x.user_id = p.id and x.kind = 'pengingat_laporan'
                      and (x.created_at at time zone 'Asia/Jakarta')::date = public.today_wib());
  get diagnostics n = row_count;
  return n;
end $function$;
