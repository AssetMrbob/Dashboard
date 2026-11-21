-- =====================================================================
-- 0010 — Pengerasan data (hasil inspeksi 21 Nov 2026).
-- Additive: tidak mengubah file migrasi lama, tidak menghapus data.
--
-- Ringkas:
--   A. Helper: konteks sistem, jalur sistem, tim pemilik
--   B. Trigger penjaga "a00_guard" di todos, daily_reports, projects,
--      content_items, kpi_indicators. Nama diawali "a00_" supaya berjalan
--      PALING AWAL (trigger BEFORE dijalankan urut abjad nama).
--      - team_id selalu diisi ulang dari profil pemilik
--      - cap waktu (done_at, approved_*, completed_at, started_at,
--        script_acc_at, published_at, submitted_at, created_at) hanya
--        diisi server; nilai kiriman klien diabaikan
--   C. Laporan harian: tanggal/waktu kirim/pemilik dikunci, snapshot to-do
--      disusun server
--   D. To-do/project yang sudah disetujui → kembali "menunggu" bila pemilik
--      non-leader mengubah judul/tanggal/deadline/jenis
--   E. Kalender konten: PIC wajib anggota aktif Sosmed, pindah to-do
--      produksi saat PIC diganti, to-do produksi tidak dibuat ulang
--   F. Target KPI: indikator milik leader hanya diubah super admin,
--      RPC atomik save_kpi_indicators
--   G. Policy: data referensi & insert hanya untuk profil aktif
--   H. CHECK panjang teks & format URL
--   I. Index
--   J. updated_at otomatis (deteksi bentrok edit)
--   K. Akun: admin_*, carry_over_todos
--   L. Storage: bucket privat `konten`, `uploads` khusus foto profil
--   M. set_my_avatar hanya menerima URL storage milik sendiri
--   N. Hak eksekusi fungsi
--
-- KONTRAK UNTUK AGENT LAIN: lihat komentar "KONTRAK" di bagian F, J, L.
-- =====================================================================

-- =====================================================================
-- A. Helper
-- =====================================================================

-- Konteks "sistem" = dijalankan tanpa login DAN bukan lewat role API
-- (anon/authenticated). Contoh: SQL Editor, migrasi, pg_cron, service_role.
-- Permintaan lewat PostgREST selalu ber-role anon/authenticated, jadi
-- tidak pernah dianggap sistem walau tanpa JWT.
create or replace function public.is_system_context() returns boolean
language sql stable set search_path = public as $$
  select auth.uid() is null
     and coalesce(nullif(current_setting('role', true), ''), 'none') not in ('anon', 'authenticated')
     and coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '') not in ('anon', 'authenticated')
     and coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb) ->> 'role', '') not in ('anon', 'authenticated')
$$;

-- Jalur sistem di dalam fungsi SECURITY DEFINER milik kita (carry-over,
-- to-do produksi dari kalender). Ditandai lewat GUC transaksi lokal
-- `app.jalur_sistem`; klien API tidak bisa menyetel GUC ini.
create or replace function public.jalur_sistem() returns boolean
language sql stable set search_path = public as $$
  select coalesce(current_setting('app.jalur_sistem', true), '') = 'on'
$$;

create or replace function public.sosmed_team_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.teams where slug = 'sosmed'
$$;

-- =====================================================================
-- C. Laporan harian
-- =====================================================================

-- Snapshot to-do: format PERSIS seperti yang disusun app
-- (src/app/(app)/laporan/report-form.tsx):
--   [{ "title": text, "done": bool, "progress": int, "output_type": text|null }]
-- urutan: done desc, sort_order asc (sama dengan query halaman Laporan).
create or replace function public.daily_report_snapshot(p_user uuid, p_date date) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('title', t.title, 'done', t.done,
                                 'progress', t.progress, 'output_type', t.output_type)
              order by t.done desc, t.sort_order),
    '[]'::jsonb)
  from public.todos t
  where t.user_id = p_user and t.date = p_date
$$;

create or replace function public.daily_reports_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  sa boolean;
begin
  if public.is_system_context() then
    select team_id into new.team_id from public.profiles where id = new.user_id;
    return new;
  end if;
  sa := public.is_super_admin();

  if tg_op = 'INSERT' then
    if not sa then new.user_id := auth.uid(); end if;
    new.date         := public.today_wib();
    new.submitted_at := now();
    new.created_at   := now();
    new.on_time      := (new.submitted_at at time zone 'Asia/Jakarta') <= (new.date + time '16:30');
  else
    new.created_at := old.created_at;
    if not sa then
      new.user_id      := old.user_id;
      new.date         := old.date;
      new.submitted_at := old.submitted_at;
      new.on_time      := old.on_time;
    end if;
  end if;

  select team_id into new.team_id from public.profiles where id = new.user_id;

  -- Snapshot disusun server; kiriman klien diabaikan. Laporan lama (bukan
  -- hari ini) mempertahankan snapshot aslinya.
  if tg_op = 'INSERT' or new.date = public.today_wib() then
    new.todo_summary := public.daily_report_snapshot(new.user_id, new.date);
  else
    new.todo_summary := old.todo_summary;
  end if;
  return new;
end $$;

create or replace trigger a00_guard before insert or update on public.daily_reports
  for each row execute function public.daily_reports_guard();

-- =====================================================================
-- B + D. To-do
-- =====================================================================
create or replace function public.todos_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  mgr boolean;
begin
  -- Tim selalu dari profil pemilik (dipakai RLS & aturan approval).
  select team_id into new.team_id from public.profiles where id = new.user_id;
  if public.is_system_context() or public.jalur_sistem() then
    return new;
  end if;
  mgr := public.can_manage_team(new.team_id);

  if tg_op = 'INSERT' then
    new.done_at         := null;      -- diisi todos_normalize saat done
    new.approved_by     := null;
    new.approved_at     := null;
    new.carried_from    := null;      -- hanya carry-over
    new.content_item_id := null;      -- hanya kalender konten
    new.created_at      := now();
    if new.date < public.today_wib() and not mgr then
      raise exception 'To-do tidak bisa dibuat untuk tanggal yang sudah lewat';
    end if;
  else
    new.done_at      := old.done_at;
    new.approved_by  := old.approved_by;
    new.approved_at  := old.approved_at;
    new.carried_from := old.carried_from;
    new.created_at   := old.created_at;
    -- Tautan konten hanya boleh dilepas (null), tidak boleh diganti.
    if new.content_item_id is not null then new.content_item_id := old.content_item_id; end if;

    if new.date is distinct from old.date and new.date < public.today_wib() and not mgr then
      raise exception 'Tanggal to-do tidak bisa dipindah ke hari yang sudah lewat';
    end if;

    -- Sudah disetujui lalu diubah pemilik (bukan leader/Bayu) → ACC ulang.
    if old.approval = 'disetujui' and not mgr
       and new.approval is not distinct from old.approval
       and (new.title is distinct from old.title
            or new.date is distinct from old.date
            or new.deadline is distinct from old.deadline
            or new.output_type is distinct from old.output_type) then
      new.approval := 'menunggu';   -- todos_normalize mengosongkan approved_by/at
    end if;
  end if;
  return new;
end $$;

create or replace trigger a00_guard before insert or update on public.todos
  for each row execute function public.todos_guard();

-- Carry-over: tandai jalur sistem supaya penjaga mengizinkan carried_from.
create or replace function public.carry_over_todos(p_user uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare
  n int;
  prev text := current_setting('app.jalur_sistem', true);
begin
  if not public.is_system_context() then
    if auth.uid() is null or public.my_role() is null then
      raise exception 'Tidak diizinkan';
    end if;
    if (p_user is null or p_user <> auth.uid()) and not public.is_super_admin() then
      raise exception 'Tidak diizinkan';
    end if;
  end if;
  perform set_config('app.jalur_sistem', 'on', true);
  update public.todos
     set carried_from = coalesce(carried_from, date),
         date = public.today_wib()
   where not done
     and date < public.today_wib()
     and (p_user is null or user_id = p_user);
  get diagnostics n = row_count;
  perform set_config('app.jalur_sistem', coalesce(prev, ''), true);
  return n;
end $$;

-- =====================================================================
-- B + D. Target Mingguan (projects)
-- =====================================================================
create or replace function public.projects_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  mgr boolean;
begin
  select team_id into new.team_id from public.profiles where id = new.user_id;
  if public.is_system_context() then
    return new;
  end if;
  mgr := public.can_manage_team(new.team_id);

  if tg_op = 'INSERT' then
    new.started_at   := null;        -- diisi projects_normalize
    new.completed_at := null;
    new.approved_by  := null;
    new.approved_at  := null;
    new.created_at   := now();
  else
    new.started_at   := old.started_at;
    new.completed_at := old.completed_at;
    new.approved_by  := old.approved_by;
    new.approved_at  := old.approved_at;
    new.created_at   := old.created_at;
    if old.approval = 'disetujui' and not mgr
       and new.approval is not distinct from old.approval
       and (new.title is distinct from old.title
            or new.deadline is distinct from old.deadline
            or new.kind is distinct from old.kind) then
      new.approval := 'menunggu';   -- projects_normalize mengosongkan approved_by/at
    end if;
  end if;
  return new;
end $$;

create or replace trigger a00_guard before insert or update on public.projects
  for each row execute function public.projects_guard();

-- =====================================================================
-- B + E. Kalender konten
-- =====================================================================
create or replace function public.content_items_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.team_id := public.sosmed_team_id();   -- kalender selalu milik tim Sosmed

  if new.pic_id is not null and (tg_op = 'INSERT' or new.pic_id is distinct from old.pic_id)
     and not exists (select 1 from public.profiles p
                     where p.id = new.pic_id and p.active and p.team_id = public.sosmed_team_id()) then
    raise exception 'PIC Eksekutor harus anggota aktif tim Sosmed';
  end if;

  if public.is_system_context() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.created_by    := auth.uid();
    new.script_acc_at := null;       -- diisi content_items_normalize
    new.published_at  := null;
    new.created_at    := now();
  else
    -- created_by boleh menjadi null (profil pembuat dihapus: on delete set null)
    if new.created_by is not null then new.created_by := old.created_by; end if;
    new.script_acc_at := old.script_acc_at;
    new.published_at  := old.published_at;
    new.created_at    := old.created_at;
  end if;
  return new;
end $$;

create or replace trigger a00_guard before insert or update on public.content_items
  for each row execute function public.content_items_guard();

-- Cap waktu konten: script_acc_at = saat menjadi Naskah ACC,
-- published_at = waktu NYATA saat status menjadi Published (bukan rencana
-- publish_at). Konteks sistem (migrasi Notion) boleh mengisi sendiri.
create or replace function public.content_items_normalize() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.team_id is null then new.team_id := public.sosmed_team_id(); end if;
  if tg_op = 'INSERT' and new.created_by is null then new.created_by := auth.uid(); end if;
  if tg_op = 'INSERT' and new.platform = 'ig_story' and new.format is null then new.format := 'story'; end if;

  if new.script_status = 'naskah_acc' and (tg_op = 'INSERT' or old.script_status is distinct from 'naskah_acc') then
    new.script_acc_at := coalesce(new.script_acc_at, now());
  elsif new.script_status <> 'naskah_acc' then
    new.script_acc_at := null;
  end if;

  if new.content_status = 'published' and (tg_op = 'INSERT' or old.content_status is distinct from 'published') then
    new.published_at := coalesce(new.published_at, now());
  elsif new.content_status is distinct from 'published' and new.content_status is distinct from 'takedown' then
    new.published_at := null;
  end if;
  return new;
end $$;

-- Riwayat to-do produksi per (konten, orang): mencegah to-do produksi dibuat
-- ulang bila sudah pernah dibuat (mis. PIC menghapus to-do-nya lalu naskah
-- di-ACC ulang). Tabel internal: hanya ditulis trigger.
create table if not exists public.content_todo_history (
  content_item_id uuid not null references public.content_items(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  created_at      timestamptz not null default now(),
  primary key (content_item_id, user_id)
);
alter table public.content_todo_history enable row level security;
-- Tanpa policy: tidak bisa dibaca/ditulis lewat API.
revoke all on public.content_todo_history from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.content_todo_history from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on public.content_todo_history from authenticated;
  end if;
end $$;

insert into public.content_todo_history (content_item_id, user_id)
select distinct content_item_id, user_id from public.todos where content_item_id is not null
on conflict do nothing;

-- Satu to-do produksi per (konten, orang).
do $$
begin
  if exists (select 1 from public.todos where content_item_id is not null
             group by content_item_id, user_id having count(*) > 1) then
    raise exception 'Ada to-do produksi dobel (content_item_id, user_id). Rapikan dulu sebelum migrasi 0010: select content_item_id, user_id, count(*) from todos where content_item_id is not null group by 1,2 having count(*) > 1';
  end if;
end $$;
create unique index if not exists todos_content_user_uniq
  on public.todos(content_item_id, user_id) where content_item_id is not null;

-- Naskah ACC → to-do PIC; PIC diganti → to-do produksi PIC lama yang belum
-- selesai pindah ke PIC baru (atau dihapus bila PIC dikosongkan).
create or replace function public.content_script_acc_todo() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  otype text;
  n int;
  prev text := current_setting('app.jalur_sistem', true);
begin
  perform set_config('app.jalur_sistem', 'on', true);

  if tg_op = 'UPDATE' and old.pic_id is not null and new.pic_id is distinct from old.pic_id then
    if new.pic_id is not null
       and not exists (select 1 from public.todos where content_item_id = new.id and user_id = new.pic_id) then
      update public.todos set user_id = new.pic_id
       where content_item_id = new.id and user_id = old.pic_id and not done;
      get diagnostics n = row_count;
      if n > 0 then
        delete from public.content_todo_history where content_item_id = new.id and user_id = old.pic_id;
        insert into public.content_todo_history (content_item_id, user_id) values (new.id, new.pic_id)
        on conflict do nothing;
        insert into public.notifications (user_id, kind, title, body, link)
        values (new.pic_id, 'konten', 'Tugas produksi dialihkan ke kamu', new.title, '/kalender/' || new.id);
      end if;
    else
      delete from public.todos where content_item_id = new.id and user_id = old.pic_id and not done;
      get diagnostics n = row_count;
      if n > 0 then
        delete from public.content_todo_history where content_item_id = new.id and user_id = old.pic_id;
      end if;
    end if;
  end if;

  if new.script_status = 'naskah_acc' and new.pic_id is not null
     and (tg_op = 'INSERT' or old.script_status is distinct from 'naskah_acc' or old.pic_id is distinct from new.pic_id)
     and not exists (select 1 from public.todos where content_item_id = new.id and user_id = new.pic_id)
     and not exists (select 1 from public.content_todo_history where content_item_id = new.id and user_id = new.pic_id) then
    otype := case new.format
      when 'grafis' then 'Grafis' when 'carousel' then 'Grafis'
      when 'reels_video' then 'Video' when 'story' then 'Story' else null end;
    insert into public.todos (user_id, title, date, deadline, output_type, category, content_item_id)
    values (new.pic_id, left('Produksi: ' || new.title, 300), public.today_wib(),
            (new.publish_at at time zone 'Asia/Jakarta')::date, otype, 'Konten', new.id);
    insert into public.content_todo_history (content_item_id, user_id) values (new.id, new.pic_id)
    on conflict do nothing;
    insert into public.notifications (user_id, kind, title, body, link)
    values (new.pic_id, 'konten', 'Naskah ACC, siap diproduksi', new.title, '/kalender/' || new.id);
  end if;

  perform set_config('app.jalur_sistem', coalesce(prev, ''), true);
  return new;
end $$;

-- =====================================================================
-- B + F. Target KPI
-- =====================================================================
create or replace function public.kpi_indicators_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select team_id into new.team_id from public.profiles where id = new.user_id;
  if not public.is_system_context() then
    new.created_at := case when tg_op = 'INSERT' then now() else old.created_at end;
  end if;
  return new;
end $$;

create or replace trigger a00_guard before insert or update on public.kpi_indicators
  for each row execute function public.kpi_indicators_guard();

-- Boleh mengatur indikator KPI milik p_user?
--   Super admin (Bayu): semua orang (termasuk leader & dirinya).
--   Leader: hanya anggota ber-role member di timnya. Indikator milik leader
--   (termasuk miliknya sendiri) hanya bisa diubah Bayu.
create or replace function public.can_edit_kpi(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null or public.my_role() is null then false
    when public.my_role() = 'super_admin' then true
    else exists (select 1 from public.profiles p
                 where p.id = p_user and p.role = 'member' and p.team_id is not null
                   and public.can_manage_team(p.team_id))
  end
$$;

drop policy if exists kpi_ind_insert on public.kpi_indicators;
drop policy if exists kpi_ind_update on public.kpi_indicators;
drop policy if exists kpi_ind_delete on public.kpi_indicators;
create policy kpi_ind_insert on public.kpi_indicators
  for insert to authenticated with check (public.can_edit_kpi(user_id));
create policy kpi_ind_update on public.kpi_indicators
  for update to authenticated
  using (public.can_edit_kpi(user_id)) with check (public.can_edit_kpi(user_id));
create policy kpi_ind_delete on public.kpi_indicators
  for delete to authenticated using (public.can_edit_kpi(user_id));

-- ---------------------------------------------------------------------
-- KONTRAK (untuk Mbak Ayu, Frontend): RPC atomik simpan target KPI.
--
--   supabase.rpc('save_kpi_indicators', {
--     p_period_id: '<uuid periode>',
--     p_user_id:   '<uuid pemilik indikator>',
--     p_items: [
--       { id: '<uuid lama>', sort_order: 1, name: 'Daily report', weight: 10,
--         target: 20, unit: 'angka', direction: 'max', source: 'otomatis', rule: '' },
--       { sort_order: 2, name: 'Indikator baru', weight: 5, target: 1 }   // tanpa id = baris baru
--     ]
--   })  → mengembalikan SEMUA indikator user+periode setelah disimpan
--         (setof kpi_indicators, urut sort_order).
--
-- Aturan:
--   * p_items WAJIB array JSON; boleh kosong ([] = hapus semua indikator
--     user+periode itu).
--   * Key tiap objek PERSIS nama kolom tabel kpi_indicators:
--     id, sort_order, name, weight, target, unit, direction, source, rule.
--     Key user_id / period_id / team_id / created_at / updated_at boleh ada
--     tetapi diabaikan (user_id/period_id harus sama dengan parameter bila
--     diisi). Key lain → ditolak (cegah salah ketik diam-diam).
--   * Wajib: name (tidak kosong), weight (0–100), target. Default bila tidak
--     ada: sort_order = urutan di array, unit 'angka', direction 'max',
--     source 'manual', rule ''.
--   * Indikator user+periode yang id-nya TIDAK ada di p_items akan DIHAPUS.
--   * id yang bukan milik user+periode itu → ditolak.
--   * Semua dalam SATU transaksi: satu baris gagal (nama dobel, bobot
--     tidak valid, hak akses) → tidak ada yang berubah sama sekali.
--   * SECURITY INVOKER: RLS tetap berlaku (Bayu semua; leader hanya anggota
--     ber-role member di timnya; member tidak bisa).
--   * Tukar nama antar-baris dalam satu simpan didukung.
--   Pesan error berbahasa Indonesia (tampilkan error.message).
-- ---------------------------------------------------------------------
create or replace function public.save_kpi_indicators(p_period_id uuid, p_user_id uuid, p_items jsonb)
returns setof public.kpi_indicators
language plpgsql volatile security invoker set search_path = public as $$
declare
  bad text;
  ids uuid[];
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'p_items harus berupa array JSON';
  end if;
  if not public.can_edit_kpi(p_user_id) then
    raise exception 'Tidak diizinkan mengubah target KPI orang ini';
  end if;
  if not exists (select 1 from public.periods where id = p_period_id) then
    raise exception 'Periode tidak ditemukan';
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where jsonb_typeof(e) <> 'object') then
    raise exception 'Setiap isi p_items harus berupa objek';
  end if;

  select string_agg(distinct k, ', ') into bad
  from jsonb_array_elements(p_items) e, jsonb_object_keys(e) k
  where k not in ('id', 'user_id', 'period_id', 'team_id', 'sort_order', 'name', 'weight',
                  'target', 'unit', 'direction', 'source', 'rule', 'created_at', 'updated_at');
  if bad is not null then
    raise exception 'Key tidak dikenal di p_items: %', bad;
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
             where (e ? 'user_id' and e->>'user_id' is distinct from p_user_id::text)
                or (e ? 'period_id' and e->>'period_id' is distinct from p_period_id::text)) then
    raise exception 'user_id / period_id di p_items harus sama dengan parameter';
  end if;

  select coalesce(array_agg((e->>'id')::uuid), '{}') into ids
  from jsonb_array_elements(p_items) e where e->>'id' is not null;

  if exists (select unnest(ids)
             except
             select id from public.kpi_indicators where user_id = p_user_id and period_id = p_period_id) then
    raise exception 'Ada indikator (id) yang bukan milik orang/periode ini';
  end if;

  -- 1. Hapus yang tidak dikirim.
  delete from public.kpi_indicators
   where user_id = p_user_id and period_id = p_period_id and not (id = any(ids));

  -- 2. Nama sementara untuk baris yang namanya berubah (supaya tukar nama
  --    tidak bentrok unique (user_id, period_id, name)).
  update public.kpi_indicators k
     set name = '~' || k.id::text
    from jsonb_array_elements(p_items) e
   where e->>'id' is not null and k.id = (e->>'id')::uuid
     and k.name is distinct from trim(e->>'name');

  -- 3. Perbarui baris lama.
  update public.kpi_indicators k set
      sort_order = coalesce(r.sort_order, x.ord::int),
      name       = trim(r.name),
      weight     = r.weight,
      target     = r.target,
      unit       = coalesce(r.unit, 'angka'),
      direction  = coalesce(r.direction, 'max'),
      source     = coalesce(r.source, 'manual'),
      rule       = coalesce(r.rule, '')
    from jsonb_array_elements(p_items) with ordinality as x(e, ord)
         cross join lateral jsonb_populate_record(null::public.kpi_indicators, x.e) r
   where r.id is not null and k.id = r.id;

  -- 4. Tambah baris baru.
  insert into public.kpi_indicators
    (user_id, period_id, sort_order, name, weight, target, unit, direction, source, rule)
  select p_user_id, p_period_id, coalesce(r.sort_order, x.ord::int), trim(r.name), r.weight, r.target,
         coalesce(r.unit, 'angka'), coalesce(r.direction, 'max'), coalesce(r.source, 'manual'),
         coalesce(r.rule, '')
    from jsonb_array_elements(p_items) with ordinality as x(e, ord)
         cross join lateral jsonb_populate_record(null::public.kpi_indicators, x.e) r
   where r.id is null;

  return query
    select * from public.kpi_indicators
     where user_id = p_user_id and period_id = p_period_id
     order by sort_order, name;
end $$;

-- =====================================================================
-- G. Policy: hanya profil aktif
-- =====================================================================
drop policy if exists teams_read on public.teams;
create policy teams_read on public.teams
  for select to authenticated using (public.my_role() is not null);

drop policy if exists periods_read on public.periods;
create policy periods_read on public.periods
  for select to authenticated using (public.my_role() is not null);

drop policy if exists output_types_read on public.output_types;
create policy output_types_read on public.output_types
  for select to authenticated using (public.my_role() is not null);

-- To-do: untuk diri sendiri, atau leader/Bayu untuk anggota timnya.
-- team_id sudah dipaksa dari profil pemilik oleh a00_guard (BEFORE trigger
-- berjalan sebelum WITH CHECK), jadi can_manage_team(team_id) = tim pemilik.
drop policy if exists todos_insert on public.todos;
create policy todos_insert on public.todos
  for insert to authenticated
  with check (public.my_role() is not null
              and (user_id = auth.uid() or public.can_manage_team(team_id)));

drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects
  for insert to authenticated
  with check (public.my_role() is not null
              and (user_id = auth.uid() or public.can_manage_team(team_id)));

drop policy if exists daily_reports_insert on public.daily_reports;
create policy daily_reports_insert on public.daily_reports
  for insert to authenticated
  with check (public.my_role() is not null
              and user_id = auth.uid() and date = public.today_wib());

drop policy if exists notifications_own_read on public.notifications;
drop policy if exists notifications_own_update on public.notifications;
drop policy if exists notifications_own_delete on public.notifications;
create policy notifications_own_read on public.notifications
  for select to authenticated using (user_id = auth.uid() and public.my_role() is not null);
create policy notifications_own_update on public.notifications
  for update to authenticated
  using (user_id = auth.uid() and public.my_role() is not null)
  with check (user_id = auth.uid());
create policy notifications_own_delete on public.notifications
  for delete to authenticated using (user_id = auth.uid() and public.my_role() is not null);

-- =====================================================================
-- H. Validasi data (CHECK). Ditambah NOT VALID (langsung berlaku untuk
-- data baru/diubah), lalu VALIDATE. Bila data lama melanggar, constraint
-- tetap NOT VALID dan muncul WARNING — migrasi tidak gagal, data tidak
-- dihapus. Cek: select conname from pg_constraint where not convalidated;
-- =====================================================================
do $$
declare
  c record;
begin
  for c in select * from (values
    ('todos',          'todos_title_len',            'length(title) <= 300'),
    ('todos',          'todos_notes_len',            'length(notes) <= 5000'),
    ('todos',          'todos_output_type_len',      'output_type is null or length(output_type) <= 60'),
    ('todos',          'todos_category_len',         'category is null or length(category) <= 60'),
    ('daily_reports',  'daily_reports_notes_len',    'length(notes) <= 5000'),
    ('daily_reports',  'daily_reports_problems_len', 'length(problems) <= 5000'),
    ('daily_reports',  'daily_reports_extras_obj',   'jsonb_typeof(extras) = ''object'' and length(extras::text) <= 2000'),
    ('daily_reports',  'daily_reports_summary_arr',  'jsonb_typeof(todo_summary) = ''array'''),
    ('projects',       'projects_title_len',         'length(title) <= 300'),
    ('projects',       'projects_icon_len',          'length(icon) <= 32'),
    ('projects',       'projects_target_unit_len',   'length(target_unit) <= 30'),
    ('projects',       'projects_source_len',        'length(source) <= 20'),
    ('projects',       'projects_content_size',      'octet_length(content::text) <= 2000000'),
    ('content_items',  'content_items_title_len',    'length(title) <= 300'),
    ('content_items',  'content_items_pillar_len',   'pillar is null or length(pillar) <= 120'),
    ('content_items',  'content_items_talent_len',   'length(talent) <= 500'),
    ('content_items',  'content_items_reference_len','length(reference) <= 2000'),
    ('content_items',  'content_items_assets_len',   'length(assets) <= 2000'),
    ('content_items',  'content_items_template_len', 'length(template) <= 40'),
    ('content_items',  'content_items_source_len',   'length(source) <= 20'),
    ('content_items',  'content_items_revision_rng', 'revision_count between 0 and 1000'),
    ('content_items',  'content_items_content_size', 'octet_length(content::text) <= 2000000'),
    ('content_items',  'content_items_post_url_format',
       'post_url is null or (length(post_url) <= 1000 and post_url ~* ''^https?://[^[:space:]]+$'')'),
    -- thumbnail: URL http(s) (data lama bucket `uploads`), ATAU referensi
    -- bucket privat `storage://konten/<uid>/<nama>` (format aplikasi sekarang),
    -- ATAU path polos `<uid>/<nama>` (kompatibel). Tanpa `..`/spasi.
    ('content_items',  'content_items_thumbnail_format',
       'thumbnail_url is null or (length(thumbnail_url) <= 1000 and position(''..'' in thumbnail_url) = 0 and (thumbnail_url ~* ''^https?://[^[:space:]]+$'' or thumbnail_url ~* ''^storage://konten/[0-9a-f-]{36}/[^[:space:]]+$'' or thumbnail_url ~* ''^[0-9a-f-]{36}/[^[:space:]]+$''))'),
    ('profiles',       'profiles_full_name_len',     'length(trim(full_name)) between 1 and 120'),
    ('profiles',       'profiles_nickname_len',      'length(trim(nickname)) between 1 and 40'),
    ('profiles',       'profiles_job_title_len',     'length(job_title) <= 120'),
    ('profiles',       'profiles_email_len',         'length(email) <= 254'),
    ('profiles',       'profiles_avatar_url_format',
       'avatar_url is null or (length(avatar_url) <= 1000 and avatar_url ~* ''^https?://[^[:space:]]+$'')'),
    ('kpi_indicators', 'kpi_indicators_name_len',    'length(trim(name)) between 1 and 300'),
    ('kpi_indicators', 'kpi_indicators_unit_len',    'length(unit) <= 20'),
    ('kpi_indicators', 'kpi_indicators_rule_len',    'length(rule) <= 2000'),
    ('notifications',  'notifications_title_len',    'length(title) <= 500'),
    ('notifications',  'notifications_body_len',     'length(body) <= 5000'),
    ('notifications',  'notifications_kind_len',     'length(kind) <= 40'),
    ('notifications',  'notifications_link_len',     'link is null or length(link) <= 500'),
    ('teams',          'teams_name_len',             'length(trim(name)) between 1 and 120'),
    ('output_types',   'output_types_name_len',      'length(trim(name)) between 1 and 60')
  ) as t(tbl, name, expr) loop
    if not exists (select 1 from pg_constraint where conname = c.name
                   and conrelid = ('public.' || c.tbl)::regclass) then
      execute format('alter table public.%I add constraint %I check (%s) not valid', c.tbl, c.name, c.expr);
    end if;
    begin
      execute format('alter table public.%I validate constraint %I', c.tbl, c.name);
    exception when check_violation then
      raise warning 'Data lama di %.% melanggar %, constraint dibiarkan NOT VALID (berlaku untuk data baru).',
        'public', c.tbl, c.name;
    end;
  end loop;
end $$;

-- =====================================================================
-- I. Index
-- =====================================================================
create index if not exists todos_content_item_idx   on public.todos(content_item_id);
create index if not exists todos_carry_over_idx     on public.todos(user_id, date) where not done;
create index if not exists todos_pending_approval_idx on public.todos(team_id, done_at) where approval = 'menunggu';
create index if not exists content_items_team_idx   on public.content_items(team_id);
create index if not exists content_items_script_idx on public.content_items(script_status);
create index if not exists content_items_status_idx on public.content_items(content_status);
create index if not exists content_items_pic_idx    on public.content_items(pic_id);
create index if not exists content_items_unscheduled_idx
  on public.content_items(platform, updated_at desc) where publish_at is null;
create index if not exists kpi_ind_period_idx       on public.kpi_indicators(period_id);
create index if not exists daily_reports_user_date_idx on public.daily_reports(user_id, date desc);
create index if not exists notifications_unread_idx on public.notifications(user_id) where read_at is null;

-- =====================================================================
-- J. updated_at otomatis
-- KONTRAK (Frontend): projects.updated_at & content_items.updated_at selalu
-- diperbarui server pada SETIAP UPDATE (nilai kiriman klien diabaikan).
-- Deteksi bentrok edit:
--   update(...).eq('id', id).eq('updated_at', nilaiTerakhir).select()
--   → 0 baris = sudah diubah orang lain; muat ulang.
-- =====================================================================
alter table public.projects      add column if not exists updated_at timestamptz not null default now();
alter table public.content_items add column if not exists updated_at timestamptz not null default now();
create or replace trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();
create or replace trigger content_items_touch before update on public.content_items
  for each row execute function public.touch_updated_at();

-- =====================================================================
-- K. Akun
-- =====================================================================
create or replace function public.admin_guard() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  -- Tanpa login dianggap sistem HANYA bila bukan role API (anon/authenticated).
  if public.is_system_context() then
    return;
  end if;
  if not public.is_super_admin() then
    raise exception 'Hanya Bayu yang bisa mengelola akun';
  end if;
end $$;

-- Tim sudah punya leader aktif lain? (pesan error untuk halaman Anggota)
create or replace function public.admin_check_leader(p_team uuid, p_except uuid) returns void
language plpgsql stable security definer set search_path = public as $$
declare
  who text;
  tname text;
begin
  if p_team is null then
    raise exception 'Leader harus punya tim';
  end if;
  select p.nickname into who from public.profiles p
   where p.team_id = p_team and p.role = 'leader' and p.active
     and p.id is distinct from p_except
   limit 1;
  if who is not null then
    select name into tname from public.teams where id = p_team;
    raise exception 'Tim % sudah punya leader aktif (%). Ubah dulu role % menjadi member.', tname, who, who;
  end if;
end $$;

create or replace function public.admin_create_user(
  p_email text, p_password text, p_full_name text, p_nickname text,
  p_job_title text, p_role public.app_role, p_team_id uuid, p_fills_daily boolean
) returns uuid
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  uid uuid := gen_random_uuid();
  em  text := lower(trim(p_email));
begin
  perform public.admin_guard();
  if length(coalesce(p_password, '')) < 8 then raise exception 'Password minimal 8 karakter'; end if;
  if p_role = 'leader' then perform public.admin_check_leader(p_team_id, null); end if;
  if exists (select 1 from auth.users where email = em) then
    raise exception 'Email % sudah terdaftar', em;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
          jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true),
          'email', now(), now(), now());

  insert into public.profiles (id, full_name, nickname, email, job_title, role, team_id, fills_daily)
  values (uid, trim(p_full_name), trim(p_nickname), em, coalesce(p_job_title, ''), p_role,
          case when p_role = 'super_admin' then null else p_team_id end, p_fills_daily);

  if p_role = 'leader' then
    update public.teams set leader_id = uid where id = p_team_id;
  end if;
  return uid;
end $$;

create or replace function public.admin_update_user(
  p_id uuid, p_email text, p_full_name text, p_nickname text,
  p_job_title text, p_role public.app_role, p_team_id uuid, p_fills_daily boolean
) returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  em text := lower(trim(p_email));
  cur public.profiles;
begin
  perform public.admin_guard();
  select * into cur from public.profiles where id = p_id;
  if not found then raise exception 'Akun tidak ditemukan'; end if;

  if p_id = auth.uid() and p_role <> 'super_admin' then
    raise exception 'Tidak bisa menurunkan role akun sendiri';
  end if;
  if cur.role = 'super_admin' and cur.active and p_role <> 'super_admin'
     and not exists (select 1 from public.profiles
                     where role = 'super_admin' and active and id <> p_id) then
    raise exception 'Harus ada minimal satu super admin aktif';
  end if;
  if p_role = 'leader' then
    perform public.admin_check_leader(p_team_id, p_id);
  end if;

  update auth.users set email = em, updated_at = now() where id = p_id;
  update auth.identities
     set identity_data = identity_data || jsonb_build_object('email', em)
   where user_id = p_id and provider = 'email';
  update public.profiles set
    email = em, full_name = trim(p_full_name), nickname = trim(p_nickname),
    job_title = coalesce(p_job_title, ''), role = p_role,
    team_id = case when p_role = 'super_admin' then null else p_team_id end,
    fills_daily = p_fills_daily
  where id = p_id;
  update public.teams set leader_id = null where leader_id = p_id;
  if p_role = 'leader' then
    update public.teams set leader_id = p_id where id = p_team_id;
  end if;
end $$;

-- Ganti password → semua sesi & refresh token user dihapus (paksa login ulang).
create or replace function public.admin_set_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
begin
  perform public.admin_guard();
  if length(coalesce(p_password, '')) < 8 then raise exception 'Password minimal 8 karakter'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_id;
  delete from auth.refresh_tokens where user_id = p_id::text;
  delete from auth.sessions where user_id = p_id;
end $$;

create or replace function public.admin_set_active(p_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  cur public.profiles;
begin
  perform public.admin_guard();
  if p_id = auth.uid() then raise exception 'Tidak bisa menonaktifkan akun sendiri'; end if;
  select * into cur from public.profiles where id = p_id;
  if found then
    if not p_active and cur.role = 'super_admin'
       and not exists (select 1 from public.profiles
                       where role = 'super_admin' and active and id <> p_id) then
      raise exception 'Harus ada minimal satu super admin aktif';
    end if;
    if p_active and not cur.active and cur.role = 'leader' then
      perform public.admin_check_leader(cur.team_id, p_id);
    end if;
  end if;
  update auth.users
     set banned_until = case when p_active then null else now() + interval '100 years' end
   where id = p_id;
  if not p_active then
    delete from auth.refresh_tokens where user_id = p_id::text;
    delete from auth.sessions where user_id = p_id;
  end if;
  update public.profiles set active = p_active where id = p_id;
end $$;

create or replace function public.admin_delete_user(p_id uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  perform public.admin_guard();
  if p_id = auth.uid() then raise exception 'Tidak bisa menghapus akun sendiri'; end if;
  if exists (select 1 from public.profiles where id = p_id and role = 'super_admin' and active)
     and not exists (select 1 from public.profiles
                     where role = 'super_admin' and active and id <> p_id) then
    raise exception 'Harus ada minimal satu super admin aktif';
  end if;
  delete from auth.users where id = p_id;   -- profil & data ikut terhapus (cascade)
end $$;

-- =====================================================================
-- L. Storage
-- KONTRAK (untuk Mas Joko, Backend):
--   * Gambar konten (thumbnail kalender, gambar di editor blok kalender &
--     project) → bucket PRIVAT `konten`, path `<auth.uid()>/<uuid>.<ext>`.
--     Maks 2 MB; image/jpeg, image/png, image/webp, image/gif.
--     Tampilkan lewat createSignedUrl(path, detik). Simpan REFERENSI (bukan
--     URL publik/signed) di database, mis. content_items.thumbnail_url =
--     'storage://konten/<uid>/<uuid>.webp' (CHECK juga menerima URL http(s)
--     dan path polos `<uuid>/...`).
--     Upload: hanya ke folder sendiri & harus punya profil aktif.
--     Baca: pemilik; atau yang boleh melihat data pemilik (leader timnya,
--     Bayu); atau anggota Sosmed aktif / Bayu bila pemilik anggota Sosmed
--     (gambar kalender terlihat seluruh tim Sosmed).
--     Ubah/hapus: pemilik atau Bayu.
--   * Bucket `uploads` (public) KHUSUS foto profil: path `<uid>/...`.
--     URL publik tetap jalan; list/select lewat API hanya folder sendiri.
-- =====================================================================
create or replace function public.storage_konten_can_read(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  owner_txt text := split_part(coalesce(p_name, ''), '/', 1);
  owner_id uuid;
  owner_team uuid;
begin
  if auth.uid() is null or public.my_role() is null then
    return false;
  end if;
  if owner_txt !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  owner_id := owner_txt::uuid;
  if owner_id = auth.uid() then
    return true;
  end if;
  select team_id into owner_team from public.profiles where id = owner_id;
  if not found then
    return public.is_super_admin();
  end if;
  if public.can_access(owner_id, owner_team) then
    return true;
  end if;
  return owner_team = public.sosmed_team_id() and public.is_sosmed_member();
end $$;

do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('konten', 'konten', false, 2097152,
            array['image/jpeg','image/png','image/webp','image/gif'])
    on conflict (id) do update
      set public = false,
          file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;

    -- uploads: foto profil. URL publik tidak lewat RLS; API select/list
    -- hanya folder sendiri.
    execute 'drop policy if exists uploads_read on storage.objects';
    execute 'drop policy if exists uploads_read_own on storage.objects';
    execute 'drop policy if exists uploads_write_own on storage.objects';
    execute 'drop policy if exists uploads_delete_own on storage.objects';
    execute $p$
      create policy uploads_read_own on storage.objects for select to authenticated
        using (bucket_id = 'uploads' and public.my_role() is not null
               and name like (auth.uid()::text || '/%'))
    $p$;
    execute $p$
      create policy uploads_write_own on storage.objects for insert to authenticated
        with check (bucket_id = 'uploads' and public.my_role() is not null
                    and name like (auth.uid()::text || '/%'))
    $p$;
    execute $p$
      create policy uploads_delete_own on storage.objects for delete to authenticated
        using (bucket_id = 'uploads' and public.my_role() is not null
               and name like (auth.uid()::text || '/%'))
    $p$;

    -- konten: privat.
    execute 'drop policy if exists konten_read on storage.objects';
    execute 'drop policy if exists konten_insert on storage.objects';
    execute 'drop policy if exists konten_update on storage.objects';
    execute 'drop policy if exists konten_delete on storage.objects';
    execute $p$
      create policy konten_read on storage.objects for select to authenticated
        using (bucket_id = 'konten' and public.storage_konten_can_read(name))
    $p$;
    execute $p$
      create policy konten_insert on storage.objects for insert to authenticated
        with check (bucket_id = 'konten' and public.my_role() is not null
                    and name like (auth.uid()::text || '/%'))
    $p$;
    execute $p$
      create policy konten_update on storage.objects for update to authenticated
        using (bucket_id = 'konten' and public.my_role() is not null
               and (name like (auth.uid()::text || '/%') or public.is_super_admin()))
        with check (bucket_id = 'konten' and public.my_role() is not null
                    and (name like (auth.uid()::text || '/%') or public.is_super_admin()))
    $p$;
    execute $p$
      create policy konten_delete on storage.objects for delete to authenticated
        using (bucket_id = 'konten' and public.my_role() is not null
               and (name like (auth.uid()::text || '/%') or public.is_super_admin()))
    $p$;
  else
    raise notice 'Schema storage tidak ada — policy storage dilewati';
  end if;
end $$;

-- =====================================================================
-- M. Foto profil: hanya URL publik bucket `uploads` di folder milik sendiri.
--    null / '' = hapus foto.
-- =====================================================================
create or replace function public.set_my_avatar(url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.my_role() is null then
    raise exception 'Tidak diizinkan';
  end if;
  if url is null or trim(url) = '' then
    update public.profiles set avatar_url = null where id = auth.uid();
    return;
  end if;
  if url !~ ('^https?://[A-Za-z0-9.-]+(:[0-9]+)?/storage/v1/object/public/uploads/'
             || auth.uid()::text || '/[A-Za-z0-9._/-]+$')
     or url like '%..%' or length(url) > 1000 then
    raise exception 'URL foto profil tidak valid';
  end if;
  update public.profiles set avatar_url = url where id = auth.uid();
end $$;

-- =====================================================================
-- N. Hak eksekusi fungsi
--   Internal (trigger / dipanggil fungsi definer lain): dicabut dari
--   public, anon, authenticated.
--   Dipakai policy RLS (dievaluasi sebagai role pemanggil) atau dipanggil
--   app: authenticated saja.
-- =====================================================================
do $$
declare
  f text;
  has_anon boolean := exists (select 1 from pg_roles where rolname = 'anon');
begin
  foreach f in array array[
    'is_system_context()', 'jalur_sistem()', 'sosmed_team_id()',
    'daily_report_snapshot(uuid,date)',
    'daily_reports_guard()', 'todos_guard()', 'projects_guard()',
    'content_items_guard()', 'kpi_indicators_guard()',
    'content_items_normalize()', 'content_script_acc_todo()',
    'admin_guard()', 'admin_check_leader(uuid,uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    if has_anon then execute format('revoke execute on function public.%s from anon', f); end if;
    execute format('revoke execute on function public.%s from authenticated', f);
  end loop;

  foreach f in array array[
    'can_edit_kpi(uuid)', 'storage_konten_can_read(text)',
    'save_kpi_indicators(uuid,uuid,jsonb)',
    'set_my_avatar(text)', 'carry_over_todos(uuid)',
    'admin_create_user(text,text,text,text,text,public.app_role,uuid,boolean)',
    'admin_update_user(uuid,text,text,text,text,public.app_role,uuid,boolean)',
    'admin_set_password(uuid,text)', 'admin_set_active(uuid,boolean)', 'admin_delete_user(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    if has_anon then execute format('revoke execute on function public.%s from anon', f); end if;
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
