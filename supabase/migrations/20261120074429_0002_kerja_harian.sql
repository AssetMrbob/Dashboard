-- =====================================================================
-- Phase 2 — Kerja harian: periode KPI, to-do, laporan harian,
-- target KPI (kpi_indicators), notifikasi pengingat.
-- =====================================================================

-- ---------- Periode KPI ----------
-- 1 periode = 20 hari kerja (Sen–Jum), mulai Selasa, selesai Senin (start + 27 hari).
create type public.period_status as enum ('akan_datang', 'berjalan', 'arsip');

create table public.periods (
  id          uuid primary key default gen_random_uuid(),
  start_date  date not null unique,
  end_date    date not null,
  status      public.period_status not null default 'akan_datang',
  created_at  timestamptz not null default now(),
  constraint period_starts_tuesday check (extract(isodow from start_date) = 2),
  constraint period_ends_monday   check (extract(isodow from end_date) = 1),
  constraint period_length        check (end_date = start_date + 27)
);

alter table public.periods enable row level security;
create policy periods_read on public.periods
  for select to authenticated using (true);
create policy periods_admin_write on public.periods
  for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Perbarui status semua periode berdasarkan tanggal hari ini (WIB).
create or replace function public.refresh_period_status() returns void
language sql security definer set search_path = public as $$
  update public.periods set status = case
    when public.today_wib() > end_date then 'arsip'::public.period_status
    when public.today_wib() >= start_date then 'berjalan'::public.period_status
    else 'akan_datang'::public.period_status
  end
$$;

-- Pastikan periode berjalan + 1 periode berikutnya sudah ada.
create or replace function public.ensure_periods() returns void
language plpgsql security definer set search_path = public as $$
declare
  last_end date;
begin
  select max(end_date) into last_end from public.periods;
  if last_end is null then
    return;  -- seed awal belum ada
  end if;
  while last_end < public.today_wib() + 28 loop
    insert into public.periods(start_date, end_date)
    values (last_end + 1, last_end + 28)
    on conflict (start_date) do nothing;
    last_end := last_end + 28;
  end loop;
  perform public.refresh_period_status();
end $$;

create or replace function public.current_period_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.periods
  where public.today_wib() between start_date and end_date
  limit 1
$$;

-- ---------- Target KPI: indikator per orang per periode ----------
create type public.kpi_direction as enum ('max', 'min');
create type public.kpi_source as enum ('otomatis', 'semi_otomatis', 'manual', 'dikosongkan');

create table public.kpi_indicators (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  team_id     uuid references public.teams(id),          -- null untuk Bayu
  period_id   uuid not null references public.periods(id) on delete cascade,
  sort_order  int  not null default 0,
  name        text not null,
  weight      numeric(6,2) not null check (weight >= 0 and weight <= 100),
  target      numeric(14,2) not null,
  unit        text not null default 'angka',              -- 'angka' | '%'
  direction   public.kpi_direction not null default 'max',
  source      public.kpi_source not null default 'manual',
  rule        text not null default '',                   -- aturan hitung (teks, dipakai Phase 6)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, period_id, name)
);
create index kpi_ind_user_period_idx on public.kpi_indicators(user_id, period_id);

create trigger kpi_ind_touch before update on public.kpi_indicators
  for each row execute function public.touch_updated_at();
create trigger kpi_ind_audit after insert or update or delete on public.kpi_indicators
  for each row execute function public.audit_trigger();

-- Isi team_id otomatis dari profil.
create or replace function public.fill_team_from_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select team_id into new.team_id from public.profiles where id = new.user_id;
  return new;
end $$;

create trigger kpi_ind_team before insert or update of user_id on public.kpi_indicators
  for each row execute function public.fill_team_from_user();

alter table public.kpi_indicators enable row level security;
create policy kpi_ind_read on public.kpi_indicators
  for select to authenticated using (public.can_access(user_id, team_id));
-- Atur target: leader (timnya) & Bayu. Target milik Bayu hanya Bayu.
create policy kpi_ind_insert on public.kpi_indicators
  for insert to authenticated
  with check (public.is_super_admin()
              or (team_id is not null and public.can_manage_team(team_id)));
create policy kpi_ind_update on public.kpi_indicators
  for update to authenticated
  using (public.is_super_admin() or (team_id is not null and public.can_manage_team(team_id)))
  with check (public.is_super_admin() or (team_id is not null and public.can_manage_team(team_id)));
create policy kpi_ind_delete on public.kpi_indicators
  for delete to authenticated
  using (public.is_super_admin() or (team_id is not null and public.can_manage_team(team_id)));

-- Salin target dari periode sebelumnya ke periode baru (jika periode baru masih kosong per orang).
create or replace function public.copy_kpi_indicators(from_period uuid, to_period uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.kpi_indicators
    (user_id, period_id, sort_order, name, weight, target, unit, direction, source, rule)
  select k.user_id, to_period, k.sort_order, k.name, k.weight, k.target, k.unit,
         k.direction, k.source, k.rule
  from public.kpi_indicators k
  join public.profiles p on p.id = k.user_id and p.active
  where k.period_id = from_period
    and not exists (select 1 from public.kpi_indicators x
                    where x.user_id = k.user_id and x.period_id = to_period)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Saat periode baru dibuat → salin otomatis dari periode tepat sebelumnya.
create or replace function public.on_period_created() returns trigger
language plpgsql security definer set search_path = public as $$
declare prev uuid;
begin
  select id into prev from public.periods
  where end_date < new.start_date order by end_date desc limit 1;
  if prev is not null then
    perform public.copy_kpi_indicators(prev, new.id);
  end if;
  return new;
end $$;

create trigger periods_copy_targets after insert on public.periods
  for each row execute function public.on_period_created();

-- ---------- Jenis output to-do (dipakai KPI) ----------
create table public.output_types (
  id              uuid primary key default gen_random_uuid(),
  team_id         uuid not null references public.teams(id) on delete cascade,
  name            text not null,
  needs_approval  boolean not null default false,   -- perlu disetujui leader sebelum dihitung
  sort_order      int not null default 0,
  unique (team_id, name)
);

alter table public.output_types enable row level security;
create policy output_types_read on public.output_types
  for select to authenticated using (true);
create policy output_types_manage on public.output_types
  for all to authenticated
  using (public.can_manage_team(team_id)) with check (public.can_manage_team(team_id));

insert into public.output_types (team_id, name, needs_approval, sort_order)
select t.id, v.name, v.approval, v.ord
from public.teams t
join (values
  ('marketing', 'Naskah Iklan',      true, 1),
  ('marketing', 'Naskah YouTube',    true, 2),
  ('marketing', 'Video Iklan',       true, 3),
  ('marketing', 'Video YouTube',     true, 4),
  ('marketing', 'Desain',            true, 5),
  ('marketing', 'Thumbnail YouTube', true, 6),
  ('sosmed',    'Naskah',            false, 1),
  ('sosmed',    'Grafis',            false, 2),
  ('sosmed',    'Video',             false, 3),
  ('sosmed',    'Thumbnail',         false, 4),
  ('sosmed',    'Story',             false, 5)
) as v(team_slug, name, approval, ord) on v.team_slug = t.slug;

-- ---------- To-do ----------
create type public.approval_status as enum ('tidak_perlu', 'menunggu', 'disetujui', 'ditolak');

create table public.todos (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles(id) on delete cascade,
  team_id          uuid references public.teams(id),
  date             date not null default public.today_wib(),
  title            text not null check (length(trim(title)) > 0),
  notes            text not null default '',
  progress         int  not null default 0 check (progress between 0 and 100),
  done             boolean not null default false,
  done_at          timestamptz,
  deadline         date,
  output_type      text,                     -- nama dari output_types (null = bukan output KPI)
  category         text,                     -- kategori bebas per orang (mis. Request)
  is_idea          boolean not null default false,   -- tanda "Ide baru / Trend"
  approval         public.approval_status not null default 'tidak_perlu',
  approved_by      uuid references public.profiles(id),
  approved_at      timestamptz,
  carried_from     date,                     -- tanggal asal bila dipindah otomatis
  content_item_id  uuid,                     -- FK ditambah di Phase 4
  sort_order       double precision not null default extract(epoch from now()),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index todos_user_date_idx on public.todos(user_id, date);
create index todos_team_date_idx on public.todos(team_id, date);

create trigger todos_team before insert or update of user_id on public.todos
  for each row execute function public.fill_team_from_user();
create trigger todos_touch before update on public.todos
  for each row execute function public.touch_updated_at();

-- Konsistensi: centang ⇔ progress 100 ⇔ waktu selesai; status approval.
create or replace function public.todos_normalize() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  needs boolean;
  manager boolean;
begin
  -- Pastikan tim terisi (trigger ini bisa berjalan sebelum todos_team).
  if new.team_id is null then
    select team_id into new.team_id from public.profiles where id = new.user_id;
  end if;
  manager := public.can_manage_team(new.team_id);
  -- Centang & progress
  if tg_op = 'INSERT' or new.done is distinct from old.done then
    if new.done then
      new.progress := 100;
      new.done_at := coalesce(new.done_at, now());
    else
      new.done_at := null;
      if new.progress = 100 then new.progress := 90; end if;
    end if;
  elsif new.progress is distinct from old.progress then
    if new.progress = 100 and not new.done then
      new.done := true; new.done_at := now();
    elsif new.progress < 100 and new.done then
      new.done := false; new.done_at := null;
    end if;
  end if;

  -- Approval leader untuk jenis output yang memerlukannya
  select ot.needs_approval into needs
  from public.output_types ot
  where ot.team_id = new.team_id and ot.name = new.output_type;
  needs := coalesce(needs, false);

  if not needs then
    new.approval := 'tidak_perlu'; new.approved_by := null; new.approved_at := null;
  elsif tg_op = 'UPDATE' and new.approval is distinct from old.approval
        and new.approval in ('disetujui', 'ditolak') then
    -- Hanya leader timnya / Bayu, bukan pemilik to-do, dan to-do sudah selesai.
    if not manager or (new.user_id = auth.uid() and not public.is_super_admin()) then
      raise exception 'Hanya leader yang bisa menyetujui to-do ini';
    end if;
    if not new.done then
      raise exception 'To-do harus selesai sebelum disetujui';
    end if;
    new.approved_by := auth.uid(); new.approved_at := now();
  elsif tg_op = 'INSERT'
        or old.approval = 'tidak_perlu'
        or new.output_type is distinct from old.output_type
        or new.done is distinct from old.done
        or new.approval is distinct from old.approval then
    -- Output baru / diubah / dicentang ulang → menunggu persetujuan lagi
    new.approval := 'menunggu'; new.approved_by := null; new.approved_at := null;
  end if;
  return new;
end $$;

create trigger todos_normalize before insert or update on public.todos
  for each row execute function public.todos_normalize();

alter table public.todos enable row level security;
create policy todos_read on public.todos
  for select to authenticated using (public.can_access(user_id, team_id));
-- Membuat to-do: untuk diri sendiri, atau leader/Bayu untuk anggota timnya.
create policy todos_insert on public.todos
  for insert to authenticated
  with check (user_id = auth.uid() or public.can_manage_team(
    (select team_id from public.profiles where id = user_id)));
create policy todos_update on public.todos
  for update to authenticated
  using (public.can_access(user_id, team_id))
  with check (public.can_access(user_id, team_id));
create policy todos_delete on public.todos
  for delete to authenticated using (public.can_access(user_id, team_id));

-- Carry-over: to-do belum selesai dari hari sebelumnya pindah ke hari ini.
-- p_user null = semua orang (dipanggil cron); selain itu hanya milik sendiri.
create or replace function public.carry_over_todos(p_user uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  -- Semua orang hanya boleh oleh cron (tanpa sesi login) atau Bayu.
  if p_user is null and auth.uid() is not null and not public.is_super_admin() then
    raise exception 'Tidak diizinkan';
  end if;
  if p_user is not null and p_user <> auth.uid() and not public.is_super_admin() then
    raise exception 'Tidak diizinkan';
  end if;
  update public.todos
     set carried_from = coalesce(carried_from, date),
         date = public.today_wib()
   where not done
     and date < public.today_wib()
     and (p_user is null or user_id = p_user);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.carry_over_todos(uuid) from public;
do $$ begin if exists (select 1 from pg_roles where rolname='anon') then revoke execute on function public.carry_over_todos(uuid) from anon; end if; end $$;
grant execute on function public.carry_over_todos(uuid) to authenticated;

-- ---------- Laporan harian ----------
create table public.daily_reports (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  team_id       uuid references public.teams(id),
  date          date not null default public.today_wib(),
  submitted_at  timestamptz not null default now(),
  on_time       boolean not null default true,          -- dikirim ≤ 16.30 WIB di hari yang sama
  notes         text not null default '',
  problems      text not null default '',
  todo_summary  jsonb not null default '[]',            -- snapshot to-do saat kirim
  extras        jsonb not null default '{}',            -- mis. {"referensi_desain": true}
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, date)
);
create index daily_reports_team_date_idx on public.daily_reports(team_id, date);

create trigger daily_reports_team before insert or update of user_id on public.daily_reports
  for each row execute function public.fill_team_from_user();
create trigger daily_reports_touch before update on public.daily_reports
  for each row execute function public.touch_updated_at();

create or replace function public.daily_report_deadline() returns trigger
language plpgsql as $$
begin
  new.on_time := (new.submitted_at at time zone 'Asia/Jakarta')
                 <= (new.date + time '16:30');
  return new;
end $$;
create trigger daily_reports_deadline before insert or update of submitted_at, date
  on public.daily_reports for each row execute function public.daily_report_deadline();

alter table public.daily_reports enable row level security;
create policy daily_reports_read on public.daily_reports
  for select to authenticated using (public.can_access(user_id, team_id));
-- Laporan hanya dikirim oleh pemiliknya, untuk hari ini.
create policy daily_reports_insert on public.daily_reports
  for insert to authenticated
  with check (user_id = auth.uid() and date = public.today_wib());
create policy daily_reports_update on public.daily_reports
  for update to authenticated
  using (public.can_access(user_id, team_id))
  with check (public.can_access(user_id, team_id));
create policy daily_reports_delete on public.daily_reports
  for delete to authenticated using (public.is_super_admin());

-- ---------- Notifikasi dalam dashboard ----------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null,                 -- 'pengingat_laporan' | 'approval' | ...
  title       text not null,
  body        text not null default '',
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

alter table public.notifications enable row level security;
create policy notifications_own_read on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy notifications_own_update on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_own_delete on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- Pengingat 16.00: untuk yang wajib lapor, hari kerja, dan belum kirim.
create or replace function public.send_report_reminders() returns int
language plpgsql security definer set search_path = public as $$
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
end $$;
revoke execute on function public.send_report_reminders() from public, anon, authenticated;

-- Notifikasi ke leader saat ada to-do menunggu persetujuan.
create or replace function public.notify_approval() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.approval = 'menunggu' and new.done
     and (tg_op = 'INSERT' or old.approval is distinct from 'menunggu' or not old.done) then
    insert into public.notifications (user_id, kind, title, body, link)
    select t.leader_id, 'approval',
           'To-do menunggu persetujuan',
           (select nickname from public.profiles where id = new.user_id) || ': ' || new.title,
           '/todo?approval=1'
    from public.teams t
    where t.id = new.team_id and t.leader_id is not null and t.leader_id <> new.user_id;
  end if;
  return new;
end $$;
create trigger todos_notify_approval after insert or update on public.todos
  for each row execute function public.notify_approval();

-- Fungsi internal: tidak boleh dipanggil lewat API.
revoke execute on function public.refresh_period_status() from public, anon, authenticated;
revoke execute on function public.ensure_periods() from public, anon, authenticated;
revoke execute on function public.copy_kpi_indicators(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.set_my_avatar(text) from anon;

-- ---------- Seed periode (bagian 4 blueprint) ----------
insert into public.periods (start_date, end_date) values
  ('2026-09-15', '2026-10-12'),
  ('2026-10-13', '2026-11-09'),
  ('2026-11-10', '2026-12-07'),
  ('2026-12-08', '2027-01-04');
select public.refresh_period_status();
