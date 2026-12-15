-- =====================================================================
-- Uji RLS Phase 1–4 + pengerasan 0010.
-- Jalankan: npm run test:rls   (Postgres lokal + stub auth)
-- Setiap phase baru menambahkan uji di file ini.
-- =====================================================================
\set ON_ERROR_STOP 1
\o /dev/null

create schema if not exists test;
create table test.results (n serial, name text, ok boolean);
grant usage on schema test to authenticated;
grant all on test.results to authenticated;
grant usage, select on sequence test.results_n_seq to authenticated;

create function test.check(name text, ok boolean) returns void
language sql as $$ insert into test.results(name, ok) values (name, coalesce(ok, false)) $$;
grant execute on function test.check(text, boolean) to authenticated;

-- Jalankan pernyataan; true jika gagal (ditolak).
create function test.fails(stmt text) returns boolean
language plpgsql as $$
begin
  execute stmt;
  return false;
exception when others then
  return true;
end $$;
grant execute on function test.fails(text) to authenticated;

create function test.uid(nick text) returns uuid
language sql security definer as $$ select id from public.profiles where nickname = nick $$;
grant execute on function test.uid(text) to authenticated;

create function test.login(nick text) returns void
language sql as $$ select set_config('request.jwt.claim.sub', test.uid(nick)::text, false) $$;
grant execute on function test.login(text) to authenticated;

-- ---------- Data uji: 10 akun sesuai blueprint ----------
do $$
declare
  r record;
  sosmed uuid := (select id from public.teams where slug = 'sosmed');
  mkt    uuid := (select id from public.teams where slug = 'marketing');
begin
  for r in select * from (values
    ('Bayu',  'super_admin', null::text, false),
    ('Dewi',  'leader', 'sosmed', true),
    ('Mario', 'member', 'sosmed', true),
    ('Cindy', 'member', 'sosmed', true),
    ('Sulton','member', 'sosmed', true),
    ('Zakki', 'member', 'sosmed', true),
    ('Ilham', 'leader', 'marketing', true),
    ('Reni',  'member', 'marketing', true),
    ('Amar',  'member', 'marketing', true),
    ('Alin',  'member', 'marketing', true)
  ) as t(nick, role, team, fills) loop
    insert into auth.users(id, email) values (gen_random_uuid(), lower(r.nick) || '@uji.local');
    insert into public.profiles(id, full_name, nickname, email, role, team_id, fills_daily)
    select id, r.nick, r.nick, email, r.role::public.app_role,
           case r.team when 'sosmed' then sosmed when 'marketing' then mkt end, r.fills
    from auth.users where email = lower(r.nick) || '@uji.local';
  end loop;
  update public.teams set leader_id = test.uid('Dewi')  where slug = 'sosmed';
  update public.teams set leader_id = test.uid('Ilham') where slug = 'marketing';
end $$;

\i supabase/seed/kpi_indicators.sql

insert into public.todos(user_id, title) values
  (test.uid('Mario'), 'Upload story pagi'),
  (test.uid('Cindy'), 'Naskah reels'),
  (test.uid('Reni'),  'Naskah iklan A');
insert into public.todos(user_id, title, date) values
  (test.uid('Mario'), 'To-do kemarin', public.today_wib() - 1);

-- ================= Seed & periode =================
select test.check('seed: 10 orang punya indikator di periode berjalan',
  (select count(distinct user_id) = 10 from public.kpi_indicators
   where period_id = public.current_period_id()));
select test.check('seed: total bobot tiap orang = 100',
  not exists (select 1 from public.kpi_indicators
              where period_id = public.current_period_id()
              group by user_id having sum(weight) <> 100));
select test.check('periode: tepat satu periode berjalan',
  (select count(*) = 1 from public.periods where status = 'berjalan'));
insert into public.periods(start_date, end_date) values ('2027-01-05', '2027-02-01');
select test.check('periode: periode baru otomatis menyalin target',
  (select count(*) from public.kpi_indicators k join public.periods p on p.id = k.period_id
   where p.start_date = '2027-01-05')
  = (select count(*) from public.kpi_indicators k join public.periods p on p.id = k.period_id
     where p.start_date = '2026-12-08'));
select test.check('periode: tanggal mulai harus Selasa',
  test.fails($$insert into public.periods(start_date, end_date) values ('2027-02-03','2027-03-02')$$));

-- ================= Member (Mario) =================
select test.login('Mario');
set role authenticated;
select test.check('member: hanya melihat profil sendiri',
  (select count(*) = 1 from public.profiles));
select test.check('member: hanya melihat to-do sendiri',
  (select bool_and(user_id = auth.uid()) and count(*) = 2 from public.todos));
select test.check('member: tidak melihat target KPI orang lain',
  (select bool_and(user_id = auth.uid()) from public.kpi_indicators));
select test.check('member: bisa membuat to-do sendiri',
  not test.fails($$insert into public.todos(user_id, title) values (auth.uid(), 'Tes')$$));
select test.check('member: tidak bisa membuat to-do untuk orang lain',
  test.fails(format($$insert into public.todos(user_id, title) values (%L, 'X')$$, test.uid('Cindy'))));
with u as (update public.todos set title = 'hack' where user_id = test.uid('Cindy') returning 1)
select test.check('member: tidak bisa mengubah to-do orang lain (0 baris)', (select count(*) = 0 from u));
with u as (update public.kpi_indicators set target = 1 where user_id = auth.uid() returning 1)
select test.check('member: tidak bisa mengubah target KPI sendiri', (select count(*) = 0 from u));
with u as (update public.profiles set role = 'super_admin' where id = auth.uid() returning 1)
select test.check('member: tidak bisa menaikkan role sendiri', (select count(*) = 0 from u));
with u as (update public.todos set done = true where title = 'Upload story pagi'
              returning progress, done_at)
select test.check('member: centang to-do → progress 100 & waktu selesai terisi', (select progress = 100 and done_at is not null from u));
select test.check('member: carry-over memindah 1 to-do', public.carry_over_todos(auth.uid()) = 1);
select test.check('member: to-do kemarin kini bertanggal hari ini + tanda asal',
  (select date = public.today_wib() and carried_from = public.today_wib() - 1
       from public.todos where title = 'To-do kemarin'));
select test.check('member: tidak bisa carry-over semua orang',
  test.fails($$select public.carry_over_todos(null)$$));
select test.check('member: bisa kirim laporan hari ini',
  not test.fails($$insert into public.daily_reports(user_id, notes) values (auth.uid(), 'ok')$$));
select test.check('member: tidak bisa kirim laporan untuk tanggal lain',
  test.fails($$insert into public.daily_reports(user_id, date) values (auth.uid(), public.today_wib() - 3)$$));
select test.check('member: tidak bisa kirim laporan atas nama orang lain',
  test.fails(format($$insert into public.daily_reports(user_id) values (%L)$$, test.uid('Cindy'))));
select test.check('member: tidak bisa membaca audit log',
  (select count(*) = 0 from public.audit_log));
reset role;

-- ================= Member Marketing (Reni): approval =================
select test.login('Reni');
set role authenticated;
with u as (update public.todos set output_type = 'Naskah Iklan', done = true
              where title = 'Naskah iklan A' returning approval)
select test.check('approval: output Marketing dicentang → menunggu', (select approval = 'menunggu' from u));
insert into public.todos(user_id, title, output_type) values (auth.uid(), 'Naskah YouTube B', 'Naskah YouTube');
select test.check('approval: to-do baru dengan output perlu ACC → menunggu',
  (select approval = 'menunggu' from public.todos where title = 'Naskah YouTube B'));
select test.check('approval: member tidak bisa menyetujui sendiri',
  test.fails($$update public.todos set approval = 'disetujui' where title = 'Naskah iklan A'$$));
select test.check('member Marketing: tidak melihat data tim Sosmed',
  (select count(*) = 0 from public.todos where team_id = (select id from public.teams where slug='sosmed')));
reset role;

-- ================= Leader (Dewi) =================
select test.login('Dewi');
set role authenticated;
select test.check('leader: melihat semua profil timnya saja',
  (select count(*) = 5 and bool_and(team_id = public.my_team_id()) from public.profiles));
select test.check('leader: melihat to-do anggota tim',
  (select count(distinct user_id) >= 2 from public.todos));
select test.check('leader: tidak melihat to-do tim Marketing',
  (select count(*) = 0 from public.todos where user_id = test.uid('Reni')));
with u as (update public.kpi_indicators set target = target
              where user_id = test.uid('Cindy') and period_id = public.current_period_id() returning 1)
select test.check('leader: bisa mengubah target KPI anggota tim', (select count(*) = 10 from u));
with u as (update public.kpi_indicators set target = 1 where user_id = test.uid('Reni') returning 1)
select test.check('leader: tidak bisa mengubah target KPI tim lain', (select count(*) = 0 from u));
with u as (update public.kpi_indicators set target = 1 where user_id = test.uid('Bayu') returning 1)
select test.check('leader: tidak bisa mengubah target KPI Bayu', (select count(*) = 0 from u));
select test.check('leader: bisa membuat to-do untuk anggota tim',
  not test.fails(format($$insert into public.todos(user_id, title) values (%L, 'Tugas dari leader')$$, test.uid('Zakki'))));
select test.check('leader: melihat laporan anggota tim',
  (select count(*) = 1 from public.daily_reports where user_id = test.uid('Mario')));
select test.check('leader: tidak bisa menambah akun',
  test.fails($$insert into public.profiles(id, full_name, nickname, email, role) values (gen_random_uuid(),'x','x','x@x','member')$$));
reset role;

-- ================= Leader (Ilham): approval =================
select test.login('Ilham');
set role authenticated;
with u as (update public.todos set approval = 'disetujui' where title = 'Naskah iklan A'
              returning approval, approved_by)
select test.check('approval: leader bisa menyetujui to-do anggota', (select approval = 'disetujui' and approved_by = auth.uid() from u));
reset role;
select test.check('approval: leader mendapat notifikasi saat to-do menunggu',
  exists (select 1 from public.notifications where user_id = test.uid('Ilham') and kind = 'approval'));

-- ================= Super admin (Bayu) =================
select test.login('Bayu');
set role authenticated;
select test.check('bayu: melihat semua profil', (select count(*) = 10 from public.profiles));
select test.check('bayu: melihat to-do semua tim', (select count(distinct team_id) = 2 from public.todos));
with u as (update public.kpi_indicators set target = target where user_id = test.uid('Reni') returning 1)
select test.check('bayu: bisa mengubah target KPI siapa pun', (select count(*) > 0 from u));
select test.check('bayu: membaca audit log', (select count(*) > 0 from public.audit_log));
reset role;

-- ================= Pengingat 16.00 =================
select test.check('pengingat: dikirim hanya ke yang belum lapor & wajib lapor',
  public.send_report_reminders() = (case when extract(isodow from public.today_wib()) > 5 then 0 else 8 end));
select test.check('pengingat: tidak dobel bila dijalankan ulang',
  public.send_report_reminders() = 0);
select test.login('Cindy');
set role authenticated;
select test.check('notifikasi: hanya melihat milik sendiri',
  (select bool_and(user_id = auth.uid()) is not false from public.notifications));
reset role;

-- ================= Statistik dashboard =================
select test.login('Mario');
set role authenticated;
select test.check('statistik: member hanya mendapat angkanya sendiri',
  (select coalesce(bool_and(user_id = auth.uid()), true) from public.dash_daily(public.today_wib() - 30, public.today_wib())));
select test.check('statistik: aktivitas member hanya miliknya',
  (select coalesce(bool_and(user_id = auth.uid()), true) from public.dash_activity(50)));
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('statistik: leader tidak mendapat angka tim lain',
  (select count(*) = 0 from public.dash_daily(public.today_wib() - 30, public.today_wib()) where user_id = test.uid('Reni')));
reset role;

-- ================= Target Mingguan (projects) =================
select test.login('Cindy');
set role authenticated;
insert into public.projects(user_id, title, kind) values (auth.uid(), 'Campaign Desember', 'campaign');
insert into public.projects(user_id, title) values (auth.uid(), 'Rapikan aset Drive');
select test.check('project: campaign baru menunggu ACC',
  (select approval = 'menunggu' from public.projects where title = 'Campaign Desember'));
select test.check('project: jenis lainnya tidak perlu ACC',
  (select approval = 'tidak_perlu' from public.projects where title = 'Rapikan aset Drive'));
select test.check('project: member tidak bisa ACC sendiri',
  test.fails($$update public.projects set approval = 'disetujui' where title = 'Campaign Desember'$$));
with u as (update public.projects set progress = 100 where title = 'Rapikan aset Drive' returning status, completed_at)
select test.check('project: progress 100 → selesai + waktu selesai', (select status = 'selesai' and completed_at is not null from u));
with u as (update public.projects set status = 'berjalan' where title = 'Rapikan aset Drive' returning progress, completed_at)
select test.check('project: dibuka lagi → progress < 100, waktu selesai kosong', (select progress < 100 and completed_at is null from u));
select test.check('project: member tidak bisa membuat project untuk orang lain',
  test.fails(format($$insert into public.projects(user_id, title) values (%L, 'x')$$, test.uid('Mario'))));
reset role;
select test.login('Mario');
set role authenticated;
select test.check('project: member tidak melihat project orang lain',
  (select count(*) = 0 from public.projects where user_id = test.uid('Cindy')));
with u as (update public.projects set title = 'hack' where user_id = test.uid('Cindy') returning 1)
select test.check('project: member tidak bisa mengubah project orang lain', (select count(*) = 0 from u));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('project: leader tim lain tidak melihat project Sosmed',
  (select count(*) = 0 from public.projects where user_id = test.uid('Cindy')));
reset role;
select test.login('Dewi');
set role authenticated;
with u as (update public.projects set approval = 'disetujui' where title = 'Campaign Desember' returning approval, approved_by)
select test.check('project: leader menyetujui campaign anggota', (select approval = 'disetujui' and approved_by = auth.uid() from u));
reset role;
select test.check('project: leader dapat notifikasi campaign baru',
  exists (select 1 from public.notifications where user_id = test.uid('Dewi') and link like '/target-mingguan/%'));

-- ================= Kalender konten =================
select test.login('Cindy');
set role authenticated;
insert into public.content_items(title, platform, format, pic_id) values ('Reels tips speaking', 'instagram', 'reels_video', test.uid('Sulton'));
select test.check('konten: anggota Sosmed bisa membuat konten',
  (select count(*) = 1 from public.content_items where title = 'Reels tips speaking'));
update public.content_items set script_status = 'naskah_acc' where title = 'Reels tips speaking';
select test.check('konten: published tanpa link ditolak',
  test.fails($$update public.content_items set content_status = 'published' where title = 'Reels tips speaking'$$));
select test.check('konten: published dengan link diterima',
  not test.fails($$update public.content_items set content_status = 'published', post_url = 'https://instagram.com/p/abc' where title = 'Reels tips speaking'$$));
reset role;
-- Keputusan Owner 8 Des: ACC mengirim notifikasi, bukan membuat to-do produksi.
select test.check('konten: Naskah ACC memberi notifikasi ke PIC Eksekutor',
  exists (select 1 from public.notifications n join public.content_items c on n.link = '/kalender/' || c.id
          where c.title = 'Reels tips speaking' and n.user_id = test.uid('Sulton') and n.title = 'Naskah ACC, siap diproduksi'));
select test.check('konten: ACC tidak membuat to-do produksi otomatis',
  (select count(*) = 0 from public.todos t join public.content_items c on c.id = t.content_item_id where c.title = 'Reels tips speaking'));
select test.login('Mario');
set role authenticated;
with u as (delete from public.content_items where title = 'Reels tips speaking' returning 1)
select test.check('konten: member Sosmed tidak bisa menghapus', (select count(*) = 0 from u));
reset role;
select test.login('Reni');
set role authenticated;
select test.check('konten: tim Marketing tidak melihat kalender',
  (select count(*) = 0 from public.content_items));
select test.check('konten: tim Marketing tidak bisa membuat konten',
  test.fails($$insert into public.content_items(title) values ('x')$$));
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('konten: Bayu melihat kalender', (select count(*) >= 1 from public.content_items));
reset role;
select test.login('Dewi');
set role authenticated;
with u as (delete from public.content_items where title = 'Reels tips speaking' returning 1)
select test.check('konten: Dewi bisa menghapus', (select count(*) = 1 from u));
reset role;

-- =====================================================================
-- Migrasi 0010 — pengerasan data (serangan hasil inspeksi harus GAGAL)
-- =====================================================================
grant usage on schema test to anon;
grant all on test.results to anon;
grant usage, select on sequence test.results_n_seq to anon;
grant execute on function test.check(text, boolean) to anon;
grant execute on function test.fails(text) to anon;

-- Pesan error sebuah pernyataan (null bila berhasil).
create function test.err(stmt text) returns text
language plpgsql as $$
begin
  execute stmt;
  return null;
exception when others then
  return sqlerrm;
end $$;
grant execute on function test.err(text) to authenticated, anon;

-- Jumlah baris tabel public yang terlihat (null bila ditolak).
create function test.visible_rows(tbl text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I', tbl) into n;
  return n;
exception when insufficient_privilege then
  return 0;
end $$;
grant execute on function test.visible_rows(text) to authenticated, anon;

create function test.logout() returns void
language sql as $$ select set_config('request.jwt.claim.sub', '', false) $$;
grant execute on function test.logout() to authenticated, anon;

-- ================= Struktur =================
select test.check('struktur: trigger a00_guard berjalan PALING AWAL di ' || t,
  (select tgname from pg_trigger
    where tgrelid = ('public.' || t)::regclass and not tgisinternal and (tgtype & 2) = 2
    order by tgname limit 1) = 'a00_guard')
from unnest(array['todos', 'daily_reports', 'projects', 'content_items', 'kpi_indicators']) t;
select test.check('struktur: semua CHECK baru tervalidasi (tidak ada NOT VALID)',
  not exists (select 1 from pg_constraint c join pg_namespace n on n.oid = c.connamespace
              where n.nspname = 'public' and not c.convalidated));
select test.check('struktur: index yang dibutuhkan ada',
  (select count(*) = 8 from pg_indexes where schemaname = 'public' and indexname in (
     'todos_content_item_idx', 'todos_carry_over_idx', 'todos_content_user_uniq',
     'content_items_team_idx', 'content_items_script_idx', 'content_items_status_idx',
     'content_items_pic_idx', 'content_items_unscheduled_idx')));
select test.check('struktur: projects & content_items punya trigger updated_at',
  (select count(*) = 2 from pg_trigger
    where tgname in ('projects_touch', 'content_items_touch') and not tgisinternal));
select test.check('advisor: admin_guard & helper internal tidak bisa dipanggil authenticated',
  not has_function_privilege('authenticated', 'public.admin_guard()', 'execute')
  and not has_function_privilege('authenticated', 'public.is_system_context()', 'execute')
  and not has_function_privilege('authenticated', 'public.todos_guard()', 'execute')
  and not has_function_privilege('authenticated', 'public.daily_report_snapshot(uuid,date)', 'execute'));
select test.check('advisor: helper yang dipakai policy tetap bisa dipanggil authenticated',
  has_function_privilege('authenticated', 'public.can_access(uuid,uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.my_role()', 'execute')
  and has_function_privilege('authenticated', 'public.can_edit_kpi(uuid)', 'execute')
  and has_function_privilege('authenticated', 'public.storage_konten_can_read(text)', 'execute'));
select test.check('anon: tidak punya hak EXECUTE fungsi public mana pun',
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              -- Sengaja dibuka untuk halaman publik: link lacak (b008), booking publik (public_booking_code_access),
              -- serta recovery 8 Des: tracking email, hapus booking publik, tautan naskah bersama.
              where n.nspname = 'public' and p.proname not in ('track_marketing_request', 'list_public_take_bookings', 'create_public_take_booking',
                'delete_public_take_booking', 'requests_for_email', 'get_shared_script', 'save_shared_script')
                -- QC cleanup RPCs use a server-held token rather than a user session.
                -- Exempt only these exact signatures, not all QC functions or overloads.
                and p.oid not in (
                  'public.qc_claim_design_cleanup(text,timestamptz,timestamptz,integer,boolean)'::regprocedure,
                  'public.qc_mark_design_cleanup(text,uuid,text,text)'::regprocedure,
                  'public.qc_final_design_objects(text,uuid)'::regprocedure)
                and has_function_privilege('anon', p.oid, 'execute')));

-- The three server-token RPCs must reject anonymous callers without a valid token.
-- Catch only insufficient_privilege: other errors must fail the regression test.
select test.logout();
set role anon;
do $$
begin
  begin
    perform public.qc_claim_design_cleanup(null, null, null, 1, true);
    raise exception 'QC cleanup accepted missing token';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.qc_mark_design_cleanup(repeat('0',64), null, 'stage', null);
    raise exception 'QC cleanup accepted invalid token';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.qc_final_design_objects(repeat('0',64), null);
    raise exception 'QC final objects accepted invalid token';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Data storage uji (dibuat sebagai sistem).
insert into storage.objects (bucket_id, name) values
  ('konten',  test.uid('Cindy')::text || '/kalender.webp'),
  ('konten',  test.uid('Reni')::text  || '/iklan.webp'),
  ('uploads', test.uid('Cindy')::text || '/avatar/1.webp');

-- ================= Anon =================
select test.logout();
set role anon;
select test.check('anon: tidak melihat baris tabel ' || c.relname, test.visible_rows(c.relname) = 0)
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r';
select test.check('anon: tidak bisa membuat to-do',
  test.fails(format($$insert into public.todos(user_id, title) values (%L, 'x')$$, test.uid('Mario'))));
select test.check('anon: tidak bisa membuat laporan',
  test.fails(format($$insert into public.daily_reports(user_id) values (%L)$$, test.uid('Mario'))));
select test.check('anon: tidak bisa membuat konten',
  test.fails($$insert into public.content_items(title) values ('x')$$));
select test.check('anon: tidak bisa memanggil admin_create_user',
  test.fails($$select public.admin_create_user('a@a.a','rahasia123','A','A','','super_admin',null,false)$$));
select test.check('anon: tidak bisa memanggil carry_over_todos',
  test.fails($$select public.carry_over_todos(null)$$));
select test.check('anon: tidak bisa memanggil save_kpi_indicators',
  test.fails($$select public.save_kpi_indicators(public.current_period_id(), gen_random_uuid(), '[]')$$));
select test.check('anon: tidak bisa memanggil sosmed_people',
  test.fails($$select * from public.sosmed_people()$$));
select test.check('anon: tidak melihat file storage',
  (select count(*) = 0 from storage.objects));
select test.check('anon: tidak bisa upload ke storage',
  test.fails($$insert into storage.objects(bucket_id, name) values ('uploads', 'x/y.png')$$));
reset role;

-- ================= authenticated tanpa JWT (jalur baru tanpa login) =================
set role authenticated;
select test.check('tanpa login (role authenticated): admin_set_password ditolak',
  test.fails(format($$select public.admin_set_password(%L, 'rahasia123')$$, test.uid('Mario'))));
select test.check('tanpa login (role authenticated): carry_over_todos(null) ditolak',
  test.fails($$select public.carry_over_todos(null)$$));
select test.check('tanpa login (role authenticated): carry_over_todos(user lain) ditolak',
  test.fails(format($$select public.carry_over_todos(%L)$$, test.uid('Mario'))));
reset role;

-- ================= Member & leader memanggil admin_* =================
select test.login('Mario');
set role authenticated;
select test.check('member: admin_create_user ditolak',
  test.fails($$select public.admin_create_user('m@uji.local','rahasia123','M','M','','super_admin',null,false)$$));
select test.check('member: admin_update_user ditolak (naik role sendiri)',
  test.fails(format($$select public.admin_update_user(%L,'mario@uji.local','Mario','Mario','','super_admin',null,false)$$, test.uid('Mario'))));
select test.check('member: admin_set_password ditolak',
  test.fails(format($$select public.admin_set_password(%L, 'rahasia123')$$, test.uid('Bayu'))));
select test.check('member: admin_set_active ditolak',
  test.fails(format($$select public.admin_set_active(%L, false)$$, test.uid('Cindy'))));
select test.check('member: admin_delete_user ditolak',
  test.fails(format($$select public.admin_delete_user(%L)$$, test.uid('Cindy'))));
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('leader: admin_create_user ditolak',
  test.fails(format($$select public.admin_create_user('d@uji.local','rahasia123','D','D','','member',%L,true)$$,
                    (select id from public.teams where slug = 'sosmed'))));
select test.check('leader: admin_update_user ditolak',
  test.fails(format($$select public.admin_update_user(%L,'mario@uji.local','Mario','Mario','','leader',%L,true)$$,
                    test.uid('Mario'), (select id from public.teams where slug = 'sosmed'))));
select test.check('leader: admin_set_password ditolak',
  test.fails(format($$select public.admin_set_password(%L, 'rahasia123')$$, test.uid('Mario'))));
select test.check('leader: admin_set_active ditolak',
  test.fails(format($$select public.admin_set_active(%L, false)$$, test.uid('Mario'))));
select test.check('leader: admin_delete_user ditolak',
  test.fails(format($$select public.admin_delete_user(%L)$$, test.uid('Mario'))));
reset role;

-- ================= Bayu mengelola akun =================
insert into auth.sessions (user_id) values (test.uid('Mario'));
insert into auth.refresh_tokens (token, user_id, session_id)
  select 'tok', test.uid('Mario')::text, id from auth.sessions where user_id = test.uid('Mario');
insert into auth.refresh_tokens (token, user_id) values ('tok-lama', test.uid('Mario')::text);
select test.login('Bayu');
set role authenticated;
select test.check('akun: Bayu bisa membuat akun member',
  not test.fails(format($$select public.admin_create_user('baru@uji.local','rahasia123','Baru','Baru','Editor','member',%L,true)$$,
                        (select id from public.teams where slug = 'sosmed'))));
select test.check('akun: leader kedua untuk tim yang sudah punya leader ditolak (create)',
  test.err(format($$select public.admin_create_user('lead2@uji.local','rahasia123','Lead','Lead2','','leader',%L,true)$$,
                  (select id from public.teams where slug = 'sosmed'))) like '%sudah punya leader aktif (Dewi)%');
select test.check('akun: menjadikan member leader di tim yang sudah punya leader ditolak (update)',
  test.err(format($$select public.admin_update_user(%L,'mario@uji.local','Mario','Mario','','leader',%L,true)$$,
                  test.uid('Mario'), (select id from public.teams where slug = 'sosmed'))) like '%sudah punya leader aktif%');
select test.check('akun: leader yang sama tetap bisa disimpan ulang',
  not test.fails(format($$select public.admin_update_user(%L,'dewi@uji.local','Dewi','Dewi','Leader Sosmed','leader',%L,true)$$,
                        test.uid('Dewi'), (select id from public.teams where slug = 'sosmed'))));
select test.check('akun: Bayu tidak bisa menurunkan role sendiri',
  test.err(format($$select public.admin_update_user(%L,'bayu@uji.local','Bayu','Bayu','SPV','member',%L,false)$$,
                  test.uid('Bayu'), (select id from public.teams where slug = 'sosmed'))) like '%menurunkan role%');
select test.check('akun: password < 8 karakter ditolak',
  test.fails(format($$select public.admin_set_password(%L, 'pendek')$$, test.uid('Mario'))));
select test.check('akun: ganti password berhasil',
  not test.fails(format($$select public.admin_set_password(%L, 'rahasiabaru')$$, test.uid('Mario'))));
reset role;
select test.check('akun: ganti password menghapus semua sesi & refresh token',
  not exists (select 1 from auth.sessions where user_id = test.uid('Mario'))
  and not exists (select 1 from auth.refresh_tokens where user_id = test.uid('Mario')::text));
select test.check('akun: password baru tersimpan (hash bcrypt)',
  (select encrypted_password = extensions.crypt('rahasiabaru', encrypted_password) from auth.users where id = test.uid('Mario')));
-- Konteks sistem (SQL Editor) tetap tidak boleh membuat sistem tanpa super admin.
select test.logout();
select test.check('akun: super admin terakhir tidak bisa diturunkan (sistem)',
  test.err(format($$select public.admin_update_user(%L,'bayu@uji.local','Bayu','Bayu','SPV','member',%L,false)$$,
                  test.uid('Bayu'), (select id from public.teams where slug = 'sosmed'))) like '%minimal satu super admin%');
select test.check('akun: super admin terakhir tidak bisa dinonaktifkan (sistem)',
  test.err(format($$select public.admin_set_active(%L, false)$$, test.uid('Bayu'))) like '%minimal satu super admin%');
select test.check('akun: super admin terakhir tidak bisa dihapus (sistem)',
  test.fails(format($$select public.admin_delete_user(%L)$$, test.uid('Bayu'))));

-- ================= team_id selalu dari profil pemilik =================
select test.login('Reni');
set role authenticated;
insert into public.todos(user_id, title, output_type, done, team_id, done_at)
values (auth.uid(), 'Bypass ACC', 'Naskah Iklan', true,
        (select id from public.teams where slug = 'sosmed'), now() - interval '10 days');
reset role;
select test.check('team_id: insert to-do dengan team_id tim lain → tetap tim pemilik',
  (select team_id = (select id from public.teams where slug = 'marketing') from public.todos where title = 'Bypass ACC'));
select test.check('team_id: approval tidak bisa dilewati lewat team_id palsu',
  (select approval = 'menunggu' from public.todos where title = 'Bypass ACC'));
select test.check('cap waktu: done_at kiriman klien diabaikan saat insert',
  (select done_at > now() - interval '1 minute' from public.todos where title = 'Bypass ACC'));
select test.login('Reni');
set role authenticated;
update public.todos set team_id = (select id from public.teams where slug = 'sosmed') where title = 'Naskah YouTube B';
reset role;
select test.check('team_id: update team_id to-do diabaikan',
  (select team_id = (select id from public.teams where slug = 'marketing') from public.todos where title = 'Naskah YouTube B'));
select test.login('Ilham');
set role authenticated;
select test.check('team_id: leader tetap melihat to-do anggotanya',
  (select count(*) = 1 from public.todos where title = 'Naskah YouTube B'));
reset role;
select test.login('Cindy');
set role authenticated;
insert into public.projects(user_id, title, team_id) values (auth.uid(), 'Proj tim palsu', (select id from public.teams where slug = 'marketing'));
insert into public.content_items(title, team_id) values ('Konten tim palsu', (select id from public.teams where slug = 'marketing'));
reset role;
select test.check('team_id: project dengan team_id palsu → tim pemilik',
  (select team_id = (select id from public.teams where slug = 'sosmed') from public.projects where title = 'Proj tim palsu'));
select test.check('team_id: konten selalu tim Sosmed',
  (select team_id = (select id from public.teams where slug = 'sosmed') from public.content_items where title = 'Konten tim palsu'));
select test.login('Dewi');
set role authenticated;
update public.kpi_indicators set team_id = (select id from public.teams where slug = 'marketing')
 where user_id = test.uid('Cindy') and period_id = public.current_period_id();
reset role;
select test.check('team_id: team_id indikator KPI tidak bisa dipindah',
  (select bool_and(team_id = (select id from public.teams where slug = 'sosmed'))
     from public.kpi_indicators where user_id = test.uid('Cindy')));

-- ================= Laporan harian =================
select test.logout();
insert into public.todos(user_id, title, sort_order) values (test.uid('Cindy'), 'Edit thumbnail', 1);
update public.todos set done = true where title = 'Naskah reels';
select test.login('Cindy');
set role authenticated;
insert into public.daily_reports(user_id, date, submitted_at, on_time, team_id, notes, todo_summary)
values (auth.uid(), public.today_wib() - 3,
        (public.today_wib() - 3 + time '08:00') at time zone 'Asia/Jakarta', true,
        (select id from public.teams where slug = 'marketing'), 'catatan',
        '[{"title":"palsu","done":true,"progress":100,"output_type":null}]');
reset role;
select test.check('laporan: tanggal dipaksa hari ini (kiriman klien diabaikan)',
  (select date = public.today_wib() from public.daily_reports where user_id = test.uid('Cindy')));
select test.check('laporan: submitted_at dipaksa now()',
  (select submitted_at > now() - interval '1 minute' from public.daily_reports where user_id = test.uid('Cindy')));
select test.check('laporan: on_time dihitung dari waktu server',
  (select on_time = ((now() at time zone 'Asia/Jakarta') <= (public.today_wib() + time '16:30'))
     from public.daily_reports where user_id = test.uid('Cindy')));
select test.check('laporan: team_id dari profil',
  (select team_id = (select id from public.teams where slug = 'sosmed') from public.daily_reports where user_id = test.uid('Cindy')));
select test.check('laporan: snapshot to-do disusun server (kiriman palsu diabaikan)',
  (select todo_summary = public.daily_report_snapshot(user_id, date)
          and jsonb_array_length(todo_summary) = 2
          and not todo_summary @> '[{"title":"palsu"}]'
     from public.daily_reports where user_id = test.uid('Cindy')));
select test.check('laporan: format snapshot sama dengan app {title,done,progress,output_type}, selesai di atas',
  (select bool_and((select array_agg(k order by k) from jsonb_object_keys(e) k) = array['done','output_type','progress','title'])
          and (todo_summary->0->>'done')::boolean and (todo_summary->0->>'title') = 'Naskah reels'
     from public.daily_reports r, jsonb_array_elements(r.todo_summary) e where r.user_id = test.uid('Cindy')
     group by r.todo_summary));
select test.login('Cindy');
set role authenticated;
select test.check('laporan: update tanggal/waktu/pemilik/tim tidak error',
  not test.fails(format($$update public.daily_reports
     set date = public.today_wib() - 1,
         submitted_at = ((public.today_wib() - 1) + time '15:00') at time zone 'Asia/Jakarta',
         on_time = true, user_id = %L,
         team_id = (select id from public.teams where slug = 'marketing'),
         todo_summary = '[]', notes = 'revisi'
   where user_id = auth.uid()$$, test.uid('Mario'))));
reset role;
select test.check('laporan: update tanggal/waktu kirim/pemilik/tim diabaikan',
  (select date = public.today_wib() and submitted_at > now() - interval '1 minute'
          and team_id = (select id from public.teams where slug = 'sosmed') and notes = 'revisi'
     from public.daily_reports where user_id = test.uid('Cindy')));
select test.check('laporan: update snapshot palsu → disusun ulang server',
  (select jsonb_array_length(todo_summary) = 2 from public.daily_reports where user_id = test.uid('Cindy')));
select test.login('Cindy');
set role authenticated;
select test.check('validasi: catatan laporan > 5000 karakter ditolak',
  test.fails($$update public.daily_reports set notes = repeat('x', 5001) where user_id = auth.uid()$$));
select test.check('validasi: problem laporan > 5000 karakter ditolak',
  test.fails($$update public.daily_reports set problems = repeat('x', 5001) where user_id = auth.uid()$$));
reset role;

-- ================= Cap waktu oleh server =================
select test.login('Reni');
set role authenticated;
update public.todos set done_at = now() - interval '30 days' where title = 'Naskah iklan A';
update public.todos set approved_by = test.uid('Ilham'), approved_at = now() where title = 'Naskah YouTube B';
insert into public.todos(user_id, title, output_type, approval, approved_by, approved_at)
values (auth.uid(), 'ACC palsu', 'Desain', 'disetujui', test.uid('Ilham'), now());
reset role;
select test.check('cap waktu: done_at tidak bisa diubah klien',
  (select done_at > now() - interval '1 day' from public.todos where title = 'Naskah iklan A'));
select test.check('cap waktu: approved_by/approved_at tidak bisa dipalsukan (update)',
  (select approved_by is null and approved_at is null from public.todos where title = 'Naskah YouTube B'));
select test.check('cap waktu: approval & approved_by tidak bisa dipalsukan (insert)',
  (select approval = 'menunggu' and approved_by is null and approved_at is null from public.todos where title = 'ACC palsu'));
select test.login('Cindy');
set role authenticated;
insert into public.projects(user_id, title, status, completed_at, started_at, approved_by, approved_at)
values (auth.uid(), 'Proj palsu', 'selesai', now() - interval '5 days', now() - interval '9 days', test.uid('Dewi'), now());
update public.projects set completed_at = now() - interval '20 days', approved_by = test.uid('Dewi') where title = 'Proj palsu';
insert into public.content_items(title, platform, format, pic_id, script_status, script_acc_at, created_by, publish_at)
values ('Self ACC', 'instagram', 'grafis', test.uid('Zakki'), 'naskah_acc', now() - interval '40 days', test.uid('Dewi'),
        now() + interval '3 days');
update public.content_items set script_acc_at = now() - interval '40 days', created_by = test.uid('Dewi') where title = 'Self ACC';
update public.content_items set content_status = 'published', post_url = 'https://instagram.com/p/x' where title = 'Self ACC';
update public.content_items set published_at = now() - interval '60 days' where title = 'Self ACC';
reset role;
select test.check('cap waktu: completed_at/started_at project kiriman klien diabaikan (insert)',
  (select completed_at > now() - interval '1 minute' and started_at > now() - interval '1 minute'
     from public.projects where title = 'Proj palsu'));
select test.check('cap waktu: completed_at/approved_by project tidak bisa diubah (update)',
  (select completed_at > now() - interval '1 minute' and approved_by is null from public.projects where title = 'Proj palsu'));
select test.check('cap waktu: script_acc_at diisi server & tidak bisa dimundurkan',
  (select script_acc_at > now() - interval '1 minute' from public.content_items where title = 'Self ACC'));
select test.check('cap waktu: created_by konten = pembuat sebenarnya',
  (select created_by = test.uid('Cindy') from public.content_items where title = 'Self ACC'));
select test.check('cap waktu: published_at = waktu nyata saat Published (bukan publish_at) & tidak bisa diubah',
  (select published_at > now() - interval '1 minute' and published_at < publish_at
     from public.content_items where title = 'Self ACC'));
select test.check('keputusan owner: member Sosmed tetap bisa memberi Naskah ACC & Published',
  (select script_status = 'naskah_acc' and content_status = 'published' from public.content_items where title = 'Self ACC'));

-- ================= Edit setelah ACC =================
select test.login('Reni');
set role authenticated;
update public.todos set title = 'Naskah iklan A (revisi)' where title = 'Naskah iklan A';
reset role;
select test.check('ACC: member ubah judul to-do yang disetujui → kembali menunggu',
  (select approval = 'menunggu' and approved_by is null and approved_at is null
     from public.todos where title = 'Naskah iklan A (revisi)'));
select test.login('Ilham');
set role authenticated;
update public.todos set approval = 'disetujui' where title = 'Naskah iklan A (revisi)';
update public.todos set title = 'Naskah iklan A final' where title = 'Naskah iklan A (revisi)';
reset role;
select test.check('ACC: leader mengedit to-do yang disetujui tidak memicu reset',
  (select approval = 'disetujui' from public.todos where title = 'Naskah iklan A final'));
select test.login('Reni');
set role authenticated;
update public.todos set deadline = public.today_wib() + 7 where title = 'Naskah iklan A final';
reset role;
select test.check('ACC: member ubah deadline to-do yang disetujui → menunggu',
  (select approval = 'menunggu' from public.todos where title = 'Naskah iklan A final'));
select test.login('Ilham');
set role authenticated;
update public.todos set approval = 'disetujui' where title = 'Naskah iklan A final';
reset role;
select test.login('Reni');
set role authenticated;
update public.todos set output_type = 'Naskah YouTube' where title = 'Naskah iklan A final';
reset role;
select test.check('ACC: member ubah jenis output to-do yang disetujui → menunggu',
  (select approval = 'menunggu' from public.todos where title = 'Naskah iklan A final'));
select test.login('Ilham');
set role authenticated;
update public.todos set approval = 'disetujui' where title = 'Naskah iklan A final';
reset role;
select test.login('Reni');
set role authenticated;
update public.todos set notes = 'link drive' where title = 'Naskah iklan A final';
reset role;
select test.check('ACC: ubah catatan saja tidak memicu reset',
  (select approval = 'disetujui' from public.todos where title = 'Naskah iklan A final'));

select test.login('Cindy');
set role authenticated;
update public.projects set kind = 'ide' where title = 'Campaign Desember';
reset role;
select test.check('ACC: member ubah jenis project yang disetujui → menunggu',
  (select approval = 'menunggu' and approved_by is null from public.projects where title = 'Campaign Desember'));
select test.login('Dewi');
set role authenticated;
update public.projects set approval = 'disetujui' where title = 'Campaign Desember';
update public.projects set title = 'Campaign Desember 2026' where title = 'Campaign Desember';
reset role;
select test.check('ACC: leader mengedit project yang disetujui tidak memicu reset',
  (select approval = 'disetujui' from public.projects where title = 'Campaign Desember 2026'));
select test.login('Cindy');
set role authenticated;
update public.projects set content = '[{"type":"paragraph"}]' where title = 'Campaign Desember 2026';
reset role;
select test.check('ACC: ubah isi halaman project tidak memicu reset',
  (select approval = 'disetujui' from public.projects where title = 'Campaign Desember 2026'));
select test.login('Cindy');
set role authenticated;
update public.projects set deadline = public.today_wib() + 30 where title = 'Campaign Desember 2026';
reset role;
select test.check('ACC: member ubah deadline project yang disetujui → menunggu',
  (select approval = 'menunggu' from public.projects where title = 'Campaign Desember 2026'));
select test.login('Dewi');
set role authenticated;
update public.projects set approval = 'disetujui' where title = 'Campaign Desember 2026';
reset role;
select test.login('Cindy');
set role authenticated;
update public.projects set title = 'Campaign lain' where title = 'Campaign Desember 2026';
reset role;
select test.check('ACC: member ubah judul project yang disetujui → menunggu',
  (select approval = 'menunggu' from public.projects where title = 'Campaign lain'));

-- ================= To-do: tanggal lampau & lintas tim =================
select test.login('Mario');
set role authenticated;
select test.check('to-do: member tidak bisa membuat to-do tanggal lampau',
  test.fails($$insert into public.todos(user_id, title, date) values (auth.uid(), 'Lampau', public.today_wib() - 1)$$));
select test.check('to-do: member tidak bisa membuat to-do selesai bertanggal lampau',
  test.fails($$insert into public.todos(user_id, title, date, done) values (auth.uid(), 'Lampau selesai', public.today_wib() - 2, true)$$));
select test.check('to-do: member bisa membuat to-do untuk besok',
  not test.fails($$insert into public.todos(user_id, title, date) values (auth.uid(), 'Besok', public.today_wib() + 1)$$));
select test.check('to-do: member tidak bisa memindah to-do ke tanggal lampau',
  test.fails($$update public.todos set date = public.today_wib() - 5 where title = 'Besok'$$));
insert into public.todos(user_id, title, content_item_id)
values (auth.uid(), 'Tautan palsu', (select id from public.content_items where title = 'Self ACC'));
reset role;
select test.check('to-do: content_item_id kiriman klien diabaikan',
  (select content_item_id is null from public.todos where title = 'Tautan palsu'));
select test.login('Dewi');
set role authenticated;
select test.check('to-do: leader bisa membuat to-do anggota timnya (tanggal lampau untuk koreksi)',
  not test.fails(format($$insert into public.todos(user_id, title, date) values (%L, 'Koreksi leader', public.today_wib() - 1)$$, test.uid('Mario'))));
select test.check('to-do: leader tidak bisa membuat to-do untuk anggota tim lain',
  test.fails(format($$insert into public.todos(user_id, title) values (%L, 'Lintas tim')$$, test.uid('Reni'))));
select test.check('to-do: leader tidak bisa memindah to-do anggotanya ke tim lain',
  test.fails(format($$update public.todos set user_id = %L where title = 'Tugas dari leader'$$, test.uid('Reni'))));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('to-do: leader Marketing tidak bisa membuat to-do untuk anggota Sosmed',
  test.fails(format($$insert into public.todos(user_id, title) values (%L, 'Lintas tim')$$, test.uid('Mario'))));
select test.check('project: leader Marketing tidak bisa membuat project untuk anggota Sosmed',
  test.fails(format($$insert into public.projects(user_id, title) values (%L, 'Lintas tim')$$, test.uid('Cindy'))));
reset role;
select test.login('Mario');
set role authenticated;
select test.check('carry-over: tetap berjalan & menandai asal (jalur sistem)',
  public.carry_over_todos(auth.uid()) >= 0);
reset role;
select test.check('carry-over: to-do koreksi leader yang belum selesai pindah ke hari ini + carried_from',
  (select date = public.today_wib() and carried_from = public.today_wib() - 1 from public.todos where title = 'Koreksi leader'));

-- ================= Ilham (leader Marketing) membuka kalender =================
select test.login('Ilham');
set role authenticated;
select test.check('kalender: leader Marketing tidak melihat konten',
  (select count(*) = 0 from public.content_items));
select test.check('kalender: leader Marketing tidak bisa membuat konten',
  test.fails($$insert into public.content_items(title) values ('x')$$));
with u as (update public.content_items set title = 'hack' returning 1)
select test.check('kalender: leader Marketing tidak bisa mengubah konten', (select count(*) = 0 from u));
select test.check('kalender: leader Marketing tidak mendapat daftar PIC Sosmed',
  (select count(*) = 0 from public.sosmed_people()));
select test.check('kalender: leader Marketing tidak bisa membaca gambar kalender Sosmed',
  (select count(*) = 0 from storage.objects where bucket_id = 'konten' and name like test.uid('Cindy')::text || '/%'));
reset role;

-- ================= PIC Eksekutor =================
select test.login('Cindy');
set role authenticated;
select test.check('PIC: anggota tim lain ditolak (insert)',
  test.err(format($$insert into public.content_items(title, pic_id) values ('PIC salah', %L)$$, test.uid('Alin'))) like '%PIC Eksekutor harus anggota aktif tim Sosmed%');
select test.check('PIC: anggota tim lain ditolak (update)',
  test.fails(format($$update public.content_items set pic_id = %L where title = 'Self ACC'$$, test.uid('Alin'))));
select test.check('PIC: super admin (tanpa tim) bukan PIC yang sah',
  test.fails(format($$update public.content_items set pic_id = %L where title = 'Self ACC'$$, test.uid('Bayu'))));
insert into public.content_items(title, platform, format, pic_id) values ('Konten PIC', 'instagram', 'grafis', test.uid('Zakki'));
update public.content_items set script_status = 'naskah_acc' where title = 'Konten PIC';
reset role;
select test.check('PIC: Naskah ACC memberi notifikasi ke Zakki',
  exists (select 1 from public.notifications n join public.content_items c on n.link = '/kalender/' || c.id
    where c.title = 'Konten PIC' and n.user_id = test.uid('Zakki') and n.title = 'Naskah ACC, siap diproduksi'));
select test.check('PIC: Naskah ACC tidak membuat to-do produksi',
  not exists (select 1 from public.todos t join public.content_items c on c.id = t.content_item_id where c.title = 'Konten PIC'));
select test.login('Cindy');
set role authenticated;
update public.content_items set pic_id = test.uid('Sulton') where title = 'Konten PIC';
reset role;
select test.check('PIC: pengalihan memperbarui PIC konten tanpa membuat to-do',
  (select pic_id = test.uid('Sulton') from public.content_items where title = 'Konten PIC')
  and not exists (select 1 from public.todos t join public.content_items c on c.id = t.content_item_id where c.title = 'Konten PIC'));
select test.check('PIC: PIC baru mendapat notifikasi penugasan konten',
  exists (select 1 from public.notifications n join public.content_items c on n.link = '/kalender/' || c.id
    where c.title = 'Konten PIC' and n.user_id = test.uid('Sulton') and n.title = 'Kamu jadi PIC konten'));
select test.login('Cindy');
set role authenticated;
update public.content_items set pic_id = null where title = 'Konten PIC';
reset role;
select test.check('PIC: PIC dikosongkan tanpa membuat to-do',
  (select pic_id is null from public.content_items where title = 'Konten PIC')
  and not exists (select 1 from public.todos t join public.content_items c on c.id = t.content_item_id where c.title = 'Konten PIC'));
select test.login('Cindy');
set role authenticated;
update public.content_items set pic_id = test.uid('Sulton') where title = 'Konten PIC';
reset role;
select test.check('PIC: PIC diisi lagi tanpa membuat to-do produksi',
  (select pic_id = test.uid('Sulton') from public.content_items where title = 'Konten PIC')
  and not exists (select 1 from public.todos t join public.content_items c on c.id = t.content_item_id where c.title = 'Konten PIC'));
select test.login('Cindy');
set role authenticated;
update public.content_items set script_status = 'revisi' where title = 'Konten PIC';
update public.content_items set script_status = 'naskah_acc' where title = 'Konten PIC';
reset role;
select test.check('PIC: ACC ulang tetap tidak membuat to-do produksi',
  not exists (select 1 from public.todos t join public.content_items c on c.id = t.content_item_id where c.title = 'Konten PIC'));
-- Simulasikan to-do selesai dari sebelum penghapusan fitur; history tetap terlindungi.
select test.logout();
insert into public.todos(user_id, title, content_item_id, done)
values (test.uid('Zakki'), 'QA legacy produksi selesai', (select id from public.content_items where title = 'Self ACC'), true);
select test.login('Cindy');
set role authenticated;
update public.content_items set pic_id = test.uid('Sulton') where title = 'Self ACC';
reset role;
select test.check('PIC: to-do produksi historis selesai tetap milik PIC lama, tanpa to-do baru',
  (select count(*) filter (where t.user_id = test.uid('Zakki') and t.done) = 1
      and count(*) filter (where t.user_id = test.uid('Sulton')) = 0
     from public.todos t join public.content_items c on c.id = t.content_item_id where c.title = 'Self ACC'));
select test.logout();
select test.check('PIC: unique index tetap menolak duplikasi to-do produksi historis',
  test.fails(format($$insert into public.todos(user_id, title, content_item_id) values (%L, 'dobel', %L)$$,
                    test.uid('Zakki'), (select id from public.content_items where title = 'Self ACC'))));
select test.check('validasi: link postingan harus http(s)',
  test.fails($$update public.content_items set post_url = 'instagram.com/p/x' where title = 'Self ACC'$$)
  and test.fails($$update public.content_items set post_url = 'javascript:alert(1)' where title = 'Self ACC'$$));
select test.check('validasi: judul konten > 300 karakter ditolak',
  test.fails($$update public.content_items set title = repeat('x', 301) where title = 'Self ACC'$$));
select test.check('validasi: judul to-do > 300 karakter ditolak',
  test.fails(format($$insert into public.todos(user_id, title) values (%L, repeat('x', 301))$$, test.uid('Mario'))));
select test.check('validasi: thumbnail boleh URL https atau path bucket konten, selain itu ditolak',
  not test.fails(format($$update public.content_items set thumbnail_url = %L where title = 'Self ACC'$$, test.uid('Cindy')::text || '/abc.webp'))
  and test.fails($$update public.content_items set thumbnail_url = 'javascript:alert(1)' where title = 'Self ACC'$$));
select test.check('validasi: thumbnail referensi storage://konten/<uid>/<uuid>.<ext> (format uploadKonten) diterima',
  not test.fails(format($$update public.content_items set thumbnail_url = %L where title = 'Self ACC'$$,
    'storage://konten/' || test.uid('Cindy')::text || '/' || gen_random_uuid()::text || '.webp')));
select test.check('validasi: thumbnail storage:// bucket lain / tanpa uid / path traversal ditolak',
  test.fails(format($$update public.content_items set thumbnail_url = %L where title = 'Self ACC'$$,
    'storage://uploads/' || test.uid('Cindy')::text || '/a.webp'))
  and test.fails($$update public.content_items set thumbnail_url = 'storage://konten/bukan-uuid/a.webp' where title = 'Self ACC'$$)
  and test.fails(format($$update public.content_items set thumbnail_url = %L where title = 'Self ACC'$$,
    'storage://konten/' || test.uid('Cindy')::text || '/../x.webp'))
  and test.fails($$update public.content_items set thumbnail_url = 'storage://konten/' where title = 'Self ACC'$$));
select test.login('Cindy');
set role authenticated;
with u as (update public.content_items set thumbnail_url = 'storage://konten/' || auth.uid()::text || '/' || gen_random_uuid()::text || '.webp'
           where title = 'Self ACC' returning 1)
select test.check('validasi: update thumbnail storage:// oleh anggota Sosmed berhasil (1 baris)', (select count(*) = 1 from u));
reset role;
select test.logout();

-- ================= updated_at (deteksi bentrok edit) =================
create table test.ts as
  select (select updated_at from public.projects where title = 'Proj palsu') as p,
         (select updated_at from public.content_items where title = 'Self ACC') as c;
grant select on test.ts to authenticated;
select test.login('Cindy');
set role authenticated;
update public.projects set progress = 50, updated_at = '1999-01-01' where title = 'Proj palsu';
update public.content_items set talent = 'Cindy', updated_at = '1999-01-01' where title = 'Self ACC';
with u as (update public.projects set progress = 60 where title = 'Proj palsu' and updated_at = (select p from test.ts) returning 1)
select test.check('updated_at: edit dengan updated_at lama → 0 baris (bentrok terdeteksi)', (select count(*) = 0 from u));
reset role;
select test.check('updated_at: projects.updated_at diperbarui server setiap UPDATE',
  (select updated_at > (select p from test.ts) from public.projects where title = 'Proj palsu'));
select test.check('updated_at: content_items.updated_at diperbarui server setiap UPDATE',
  (select updated_at > (select c from test.ts) from public.content_items where title = 'Self ACC'));

-- ================= Target KPI =================
select test.login('Dewi');
set role authenticated;
with u as (update public.kpi_indicators set target = 1 where user_id = auth.uid() returning 1)
select test.check('KPI: leader tidak bisa mengubah target sendiri', (select count(*) = 0 from u));
with u as (delete from public.kpi_indicators where user_id = auth.uid() returning 1)
select test.check('KPI: leader tidak bisa menghapus target sendiri', (select count(*) = 0 from u));
select test.check('KPI: leader tidak bisa menambah target untuk diri sendiri',
  test.fails($$insert into public.kpi_indicators(user_id, period_id, name, weight, target)
               values (auth.uid(), public.current_period_id(), 'Tambahan', 0, 1)$$));
select test.check('KPI: leader tidak bisa memindah indikator anggota menjadi miliknya',
  test.fails(format($$update public.kpi_indicators set user_id = auth.uid() where user_id = %L$$, test.uid('Cindy'))));
select test.check('KPI: leader tidak bisa save_kpi_indicators untuk dirinya',
  test.fails($$select public.save_kpi_indicators(public.current_period_id(), auth.uid(), '[]')$$));
reset role;
select test.login('Ilham');
set role authenticated;
with u as (update public.kpi_indicators set target = 1 where user_id = auth.uid() returning 1)
select test.check('KPI: leader Marketing tidak bisa mengubah target sendiri', (select count(*) = 0 from u));
reset role;
select test.login('Bayu');
set role authenticated;
with u as (update public.kpi_indicators set target = target where user_id = test.uid('Dewi') returning 1)
select test.check('KPI: Bayu bisa mengubah target leader', (select count(*) > 0 from u));
reset role;
select test.login('Cindy');
set role authenticated;
select test.check('KPI: member tidak bisa memanggil save_kpi_indicators',
  test.fails(format($$select public.save_kpi_indicators(public.current_period_id(), %L, '[]')$$, test.uid('Cindy'))));
reset role;

-- save_kpi_indicators oleh Dewi untuk Cindy
create table test.kpi_before as
  select * from public.kpi_indicators where user_id = test.uid('Cindy') and period_id = public.current_period_id();
grant select on test.kpi_before to authenticated;
select test.login('Dewi');
set role authenticated;
select test.check('KPI RPC: simpan ulang semua baris apa adanya (key = nama kolom) berhasil',
  (select count(*) = 10 from public.save_kpi_indicators(public.current_period_id(), test.uid('Cindy'),
     (select jsonb_agg(to_jsonb(k)) from test.kpi_before k))));
-- Gagal di tengah: baris pertama diubah, baris baru bobot tidak valid → tidak ada yang berubah.
select test.check('KPI RPC: gagal di tengah (bobot tidak valid) ditolak',
  test.fails(format($$select public.save_kpi_indicators(public.current_period_id(), %L, %L::jsonb)$$,
    test.uid('Cindy'),
    (select jsonb_agg(case when k.sort_order = 1 then to_jsonb(k) || '{"target": 999}' else to_jsonb(k) end)
            || '[{"name": "Baru rusak", "weight": 500, "target": 1}]'::jsonb
       from test.kpi_before k))));
select test.check('KPI RPC: gagal di tengah (nama dobel) ditolak',
  test.fails(format($$select public.save_kpi_indicators(public.current_period_id(), %L, %L::jsonb)$$,
    test.uid('Cindy'),
    (select jsonb_agg(to_jsonb(k)) || jsonb_build_array(jsonb_build_object('name', min(k.name), 'weight', 0, 'target', 1))
       from test.kpi_before k where k.sort_order <> 10))));
reset role;
select test.check('KPI RPC: setelah gagal, tidak ada yang berubah (atomik)',
  (select count(*) = 10 and bool_and(target <> 999) from public.kpi_indicators
    where user_id = test.uid('Cindy') and period_id = public.current_period_id())
  and (select count(*) = 10 from public.kpi_indicators k join test.kpi_before b using (id)
        where k.user_id = test.uid('Cindy') and k.name = b.name and k.target = b.target));
select test.login('Dewi');
set role authenticated;
select test.check('KPI RPC: key tidak dikenal ditolak',
  test.err(format($$select public.save_kpi_indicators(public.current_period_id(), %L, '[{"nama":"x","weight":1,"target":1}]')$$,
                  test.uid('Cindy'))) like '%Key tidak dikenal%');
select test.check('KPI RPC: id milik orang lain ditolak',
  test.fails(format($$select public.save_kpi_indicators(public.current_period_id(), %L, %L::jsonb)$$,
    test.uid('Cindy'),
    (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'weight', weight, 'target', target))
       from public.kpi_indicators where user_id = test.uid('Mario') and period_id = public.current_period_id()))));
select test.check('KPI RPC: hapus 1, tukar nama 2 baris, tambah 1 → berhasil',
  (select count(*) = 10 from public.save_kpi_indicators(public.current_period_id(), test.uid('Cindy'),
     (select jsonb_agg(case k.sort_order
                         when 1 then to_jsonb(k) || jsonb_build_object('name', (select name from test.kpi_before where sort_order = 2))
                         when 2 then to_jsonb(k) || jsonb_build_object('name', (select name from test.kpi_before where sort_order = 1))
                         else to_jsonb(k) end)
             || '[{"sort_order": 11, "name": "Indikator baru", "weight": 0, "target": 3}]'::jsonb
        from test.kpi_before k where k.sort_order <> 10))));
reset role;
select test.check('KPI RPC: hasil sesuai (baris 10 terhapus, nama tertukar, baris baru ada, team_id benar)',
  not exists (select 1 from public.kpi_indicators k join test.kpi_before b using (id) where b.sort_order = 10)
  and (select name from public.kpi_indicators where id = (select id from test.kpi_before where sort_order = 1))
      = (select name from test.kpi_before where sort_order = 2)
  and (select team_id = (select id from public.teams where slug = 'sosmed')
         from public.kpi_indicators where user_id = test.uid('Cindy') and name = 'Indikator baru'));

-- ================= Storage =================
select test.check('storage: bucket konten privat, 2 MB, hanya gambar',
  (select not public and file_size_limit = 2097152
          and allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/gif']
          and cardinality(allowed_mime_types) = 4
     from storage.buckets where id = 'konten'));
select test.check('storage: bucket uploads tetap public (foto profil)',
  (select public from storage.buckets where id = 'uploads'));
select test.login('Cindy');
set role authenticated;
select test.check('storage: upload ke folder sendiri di konten berhasil',
  not test.fails($$insert into storage.objects(bucket_id, name) values ('konten', auth.uid()::text || '/baru.webp')$$));
select test.check('storage: upload ke folder orang lain di konten ditolak',
  test.fails(format($$insert into storage.objects(bucket_id, name) values ('konten', %L)$$, test.uid('Mario')::text || '/x.webp')));
select test.check('storage: upload ke folder orang lain di uploads ditolak',
  test.fails(format($$insert into storage.objects(bucket_id, name) values ('uploads', %L)$$, test.uid('Mario')::text || '/x.webp')));
reset role;
select test.login('Mario');
set role authenticated;
select test.check('storage: anggota Sosmed melihat gambar kalender rekan Sosmed',
  (select count(*) = 2 from storage.objects where bucket_id = 'konten' and name like test.uid('Cindy')::text || '/%'));
select test.check('storage: member Sosmed tidak melihat gambar tim Marketing',
  (select count(*) = 0 from storage.objects where bucket_id = 'konten' and name like test.uid('Reni')::text || '/%'));
select test.check('storage: list uploads hanya folder sendiri',
  (select count(*) = 0 from storage.objects where bucket_id = 'uploads'));
with u as (delete from storage.objects where bucket_id = 'konten' and name like test.uid('Cindy')::text || '/%' returning 1)
select test.check('storage: tidak bisa menghapus gambar orang lain', (select count(*) = 0 from u));
with u as (update storage.objects set name = auth.uid()::text || '/curi.webp' where bucket_id = 'konten' and name like test.uid('Cindy')::text || '/%' returning 1)
select test.check('storage: tidak bisa mengubah gambar orang lain', (select count(*) = 0 from u));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('storage: leader melihat gambar anggota timnya',
  (select count(*) = 1 from storage.objects where bucket_id = 'konten' and name like test.uid('Reni')::text || '/%'));
reset role;
select test.login('Alin');
set role authenticated;
select test.check('storage: member Marketing tidak melihat gambar rekan', (select count(*) = 0 from storage.objects));
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('storage: Bayu melihat semua gambar konten',
  (select count(*) = 3 from storage.objects where bucket_id = 'konten'));
with u as (delete from storage.objects where bucket_id = 'konten' and name = test.uid('Reni')::text || '/iklan.webp' returning 1)
select test.check('storage: Bayu bisa menghapus gambar konten', (select count(*) = 1 from u));
reset role;
select test.login('Cindy');
set role authenticated;
select test.check('storage: pemilik melihat foto profilnya di uploads', (select count(*) = 1 from storage.objects where bucket_id = 'uploads'));
with u as (delete from storage.objects where bucket_id = 'konten' and name = auth.uid()::text || '/baru.webp' returning 1)
select test.check('storage: pemilik bisa menghapus gambarnya', (select count(*) = 1 from u));

-- ================= Foto profil =================
select test.check('avatar: format uploadAvatar backend (uploads/<uid>/avatar-<uuid>.<ext>) diterima',
  not test.fails(format($$select public.set_my_avatar(%L)$$,
    'https://abc.supabase.co/storage/v1/object/public/uploads/' || test.uid('Cindy')::text
      || '/avatar-' || gen_random_uuid()::text || '.webp')));
select test.check('avatar: URL storage uploads folder sendiri diterima',
  not test.fails(format($$select public.set_my_avatar(%L)$$,
    'https://abc.supabase.co/storage/v1/object/public/uploads/' || test.uid('Cindy')::text || '/avatar/1.webp')));
select test.check('avatar: URL folder orang lain ditolak',
  test.fails(format($$select public.set_my_avatar(%L)$$,
    'https://abc.supabase.co/storage/v1/object/public/uploads/' || test.uid('Mario')::text || '/avatar/1.webp')));
select test.check('avatar: URL luar ditolak',
  test.fails($$select public.set_my_avatar('https://evil.example/foto.png')$$));
select test.check('avatar: javascript: ditolak',
  test.fails($$select public.set_my_avatar('javascript:alert(1)')$$));
select test.check('avatar: path traversal ditolak',
  test.fails(format($$select public.set_my_avatar(%L)$$,
    'https://abc.supabase.co/storage/v1/object/public/uploads/' || test.uid('Cindy')::text || '/../x/1.webp')));
select test.check('avatar: bucket konten (privat) ditolak',
  test.fails(format($$select public.set_my_avatar(%L)$$,
    'https://abc.supabase.co/storage/v1/object/public/konten/' || test.uid('Cindy')::text || '/1.webp')));
reset role;
select test.check('avatar: tersimpan hanya yang sah',
  (select avatar_url like '%/uploads/' || id::text || '/avatar/1.webp' from public.profiles where id = test.uid('Cindy')));

-- ================= Akun auth tanpa profil (mis. signup lewat API) =================
-- Signup dimatikan di config, tetapi bila ada user auth tanpa baris profiles,
-- ia tidak boleh membaca atau menulis apa pun.
insert into auth.users(id, email) values ('00000000-0000-4000-8000-0000000000aa', 'asing@uji.local');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000aa', false);
set role authenticated;
select test.check('tanpa profil: tidak membaca tabel mana pun (profiles, teams, periods, kpi, output_types, todos, laporan, notifikasi, project, konten, audit, storage)',
  (select count(*) from public.profiles) = 0 and (select count(*) from public.teams) = 0
  and (select count(*) from public.periods) = 0 and (select count(*) from public.kpi_indicators) = 0
  and (select count(*) from public.output_types) = 0 and (select count(*) from public.todos) = 0
  and (select count(*) from public.daily_reports) = 0 and (select count(*) from public.notifications) = 0
  and (select count(*) from public.projects) = 0 and (select count(*) from public.content_items) = 0
  and (select count(*) from public.audit_log) = 0 and (select count(*) from storage.objects) = 0);
select test.check('tanpa profil: tidak bisa membuat to-do, laporan, project, konten',
  test.fails($$insert into public.todos(user_id, title) values (auth.uid(), 'x')$$)
  and test.fails($$insert into public.daily_reports(user_id) values (auth.uid())$$)
  and test.fails($$insert into public.projects(user_id) values (auth.uid())$$)
  and test.fails($$insert into public.content_items(title) values ('x')$$));
select test.check('tanpa profil: tidak bisa upload ke konten/uploads',
  test.fails($$insert into storage.objects(bucket_id, name) values ('konten', '00000000-0000-4000-8000-0000000000aa/a.webp')$$)
  and test.fails($$insert into storage.objects(bucket_id, name) values ('uploads', '00000000-0000-4000-8000-0000000000aa/a.webp')$$));
select test.check('tanpa profil: RPC set_my_avatar & save_kpi_indicators ditolak',
  test.fails($$select public.set_my_avatar(null)$$)
  and test.fails($$select public.save_kpi_indicators(public.current_period_id(), auth.uid(), '[]')$$));
reset role;
select test.logout();
delete from auth.users where id = '00000000-0000-4000-8000-0000000000aa';

-- ================= Akun nonaktif =================
select test.login('Bayu');
set role authenticated;
select test.check('akun: Bayu menonaktifkan Amar',
  not test.fails(format($$select public.admin_set_active(%L, false)$$, test.uid('Amar'))));
select test.check('akun: Bayu menonaktifkan Baru',
  not test.fails(format($$select public.admin_set_active(%L, false)$$, test.uid('Baru'))));
reset role;
insert into storage.objects (bucket_id, name) values ('konten', test.uid('Amar')::text || '/lama.webp');
select test.login('Amar');
set role authenticated;
select test.check('nonaktif: tidak melihat ' || t, test.visible_rows(t) = 0)
from unnest(array['profiles', 'teams', 'periods', 'output_types', 'todos', 'daily_reports',
                  'projects', 'content_items', 'kpi_indicators', 'notifications']) t;
select test.check('nonaktif: tidak bisa membuat to-do',
  test.fails($$insert into public.todos(user_id, title) values (auth.uid(), 'x')$$));
select test.check('nonaktif: tidak bisa mengirim laporan',
  test.fails($$insert into public.daily_reports(user_id) values (auth.uid())$$));
select test.check('nonaktif: tidak bisa membuat project',
  test.fails($$insert into public.projects(user_id, title) values (auth.uid(), 'x')$$));
select test.check('nonaktif: tidak bisa upload (uploads & konten)',
  test.fails($$insert into storage.objects(bucket_id, name) values ('uploads', auth.uid()::text || '/a.webp')$$)
  and test.fails($$insert into storage.objects(bucket_id, name) values ('konten', auth.uid()::text || '/a.webp')$$));
select test.check('nonaktif: tidak bisa membaca file sendiri lewat API',
  (select count(*) = 0 from storage.objects));
select test.check('nonaktif: tidak bisa carry-over / ganti foto',
  test.fails($$select public.carry_over_todos(auth.uid())$$)
  and test.fails(format($$select public.set_my_avatar(%L)$$,
    'https://abc.supabase.co/storage/v1/object/public/uploads/' || test.uid('Amar')::text || '/1.webp')));
reset role;
select test.login('Cindy');
set role authenticated;
select test.check('PIC: anggota Sosmed nonaktif ditolak sebagai PIC',
  test.fails(format($$update public.content_items set pic_id = %L where title = 'Self ACC'$$, test.uid('Baru'))));
reset role;
select test.logout();
update public.profiles set role = 'leader' where id = test.uid('Baru');   -- leader lama yang nonaktif
select test.login('Bayu');
set role authenticated;
select test.check('akun: mengaktifkan leader lama saat tim sudah punya leader aktif ditolak',
  test.err(format($$select public.admin_set_active(%L, true)$$, test.uid('Baru'))) like '%sudah punya leader aktif%');
select test.check('akun: menjadikan akun nonaktif leader saat tim sudah punya leader aktif ditolak',
  test.fails(format($$select public.admin_update_user(%L,'baru@uji.local','Baru','Baru','','leader',%L,true)$$,
                    test.uid('Baru'), (select id from public.teams where slug = 'sosmed'))));
reset role;


-- ================= Phase 6: realisasi KPI (0011) =================
create function test.ind(nick text) returns uuid
language sql security definer as $$
  select id from public.kpi_indicators where user_id = test.uid(nick) order by sort_order limit 1 $$;
grant execute on function test.ind(text) to authenticated;

select test.login('Mario');
set role authenticated;
select test.check('realisasi: anggota mengajukan realisasi sendiri',
  not test.fails(format($$insert into public.kpi_realisasi(indicator_id, nilai, status) values (%L, 10, 'diajukan')$$, test.ind('Mario'))));
select test.check('realisasi: user_id & team_id terisi otomatis dari indikator',
  (select user_id = auth.uid() and team_id is not null from public.kpi_realisasi where indicator_id = test.ind('Mario')));
select test.check('realisasi: anggota tidak bisa mengisi indikator orang lain',
  test.fails(format($$insert into public.kpi_realisasi(indicator_id, nilai, status) values (%L, 10, 'diajukan')$$, test.ind('Cindy'))));
select test.check('realisasi: anggota tidak bisa memvalidasi sendiri',
  test.fails($$update public.kpi_realisasi set status = 'valid' where user_id = auth.uid()$$));
select test.check('realisasi: nilai negatif ditolak',
  test.fails($$update public.kpi_realisasi set nilai = -1 where user_id = auth.uid()$$));
select test.check('realisasi: link bukti non-http ditolak',
  test.fails($$update public.kpi_realisasi set bukti_url = 'javascript:alert(1)' where user_id = auth.uid()$$));
reset role;
select test.logout();

select test.login('Reni');
set role authenticated;
select test.check('realisasi: anggota lain tim tidak melihat realisasi Mario',
  (select count(*) = 0 from public.kpi_realisasi where user_id = test.uid('Mario')));
reset role;
select test.logout();

select test.login('Ilham');
set role authenticated;
select test.check('realisasi: leader tim lain tidak melihat realisasi Mario',
  (select count(*) = 0 from public.kpi_realisasi where user_id = test.uid('Mario')));
with u as (update public.kpi_realisasi set status = 'valid' where user_id = test.uid('Mario') returning 1)
select test.check('realisasi: leader tim lain tidak bisa memvalidasi Mario', (select count(*) = 0 from u));
reset role;
select test.logout();

select test.login('Dewi');
set role authenticated;
select test.check('realisasi: leader tim melihat realisasi anggotanya',
  (select count(*) = 1 from public.kpi_realisasi where user_id = test.uid('Mario')));
select test.check('realisasi: leader memvalidasi anggotanya',
  not test.fails(format($$update public.kpi_realisasi set status = 'valid' where user_id = %L$$, test.uid('Mario'))));
select test.check('realisasi: validasi tercatat (siapa & kapan)',
  (select divalidasi_oleh = auth.uid() and divalidasi_at is not null and status = 'valid'
   from public.kpi_realisasi where user_id = test.uid('Mario')));
select test.check('realisasi: leader tidak bisa memvalidasi realisasinya sendiri',
  test.fails(format($$insert into public.kpi_realisasi(indicator_id, nilai, status) values (%L, 5, 'valid')$$, test.ind('Dewi'))));
reset role;
select test.logout();

select test.login('Mario');
set role authenticated;
select test.check('realisasi: anggota tidak bisa mengubah realisasi yang sudah valid',
  test.fails($$update public.kpi_realisasi set nilai = 999 where user_id = auth.uid()$$));
with d as (delete from public.kpi_realisasi where user_id = auth.uid() returning 1)
select test.check('realisasi: realisasi valid tidak bisa dihapus anggota', (select count(*) = 0 from d));
reset role;
select test.logout();

select test.login('Bayu');
set role authenticated;
select test.check('realisasi: Bayu melihat semua realisasi',
  (select count(*) >= 1 from public.kpi_realisasi));
select test.check('realisasi: Bayu bisa menolak realisasi',
  not test.fails(format($$update public.kpi_realisasi set status = 'ditolak' where user_id = %L$$, test.uid('Mario'))));
reset role;
select test.logout();

-- ================= 0018: data Performa (social_daily, social_audience, ingest) =================
select public.ingest_metricool($j${
 "posts":[{"platform":"instagram","kind":"reel","url":"https://www.instagram.com/reel/UJI18/","published_at":"2026-11-22T12:00:00+07:00",
   "caption":"Judul uji","thumbnail":"https://scontent-x.cdninstagram.com/a.jpg","watch_seconds":5.9,"skip_rate":73.5,"views":10,"reach":5,"likes":1,"comments":0,"shares":0,"saves":0}],
 "accounts":[{"platform":"instagram","date":"2026-11-11","gained":165,"lost":134},
             {"platform":"instagram","date":"2026-11-22","followers":164088,"following":309,"gained":198,"lost":160,"views":117174,"reach":54299,"engaged":444,"stories":10}],
 "audience":[{"platform":"instagram","dimension":"age_gender","label":"25-34","sub_label":"F","value":31137},
             {"platform":"instagram","dimension":"hashtag","label":"#uji","value":2,"likes":10,"views":100}]
}$j$::jsonb);
-- Kiriman format lama (tanpa caption/thumbnail) tidak boleh menghapus yang sudah ada.
select public.ingest_metricool($j${
 "posts":[{"platform":"instagram","kind":"reel","url":"https://www.instagram.com/reel/UJI18/","published_at":"2026-11-22T12:00:00+07:00","views":20,"reach":5,"likes":1,"comments":0,"shares":0,"saves":0},
          {"platform":"instagram","kind":"feed","url":"https://www.instagram.com/p/UJI18B/","published_at":"2026-11-22T12:00:00+07:00","thumbnail":"https://jahat.example.com/a.jpg","views":1,"reach":1,"likes":0,"comments":0,"shares":0,"saves":0}],
 "accounts":[{"platform":"instagram","date":"2026-11-22","views":120000}]
}$j$::jsonb);
select test.check('0018: caption & thumbnail lama tidak tertimpa kosong',
  (select caption = 'Judul uji' and thumbnail_url is not null and views = 20 and skip_rate = 73.5 from public.social_posts where post_key = 'ig:UJI18'));
select test.check('0018: thumbnail dari domain lain diabaikan',
  (select thumbnail_url is null from public.social_posts where post_key = 'ig:UJI18B'));
select test.check('0018: angka yang tidak dikirim tetap kosong, bukan 0',
  (select followers is null and views is null and gained = 165 and lost = 134 from public.social_daily where platform='instagram' and metric_date='2026-11-11'));
select test.check('0018: angka harian lama tidak tertimpa kosong',
  (select followers = 164088 and gained = 198 and views = 120000 from public.social_daily where platform='instagram' and metric_date='2026-11-22'));
select test.check('0018: hari tanpa follower tidak masuk follower_metrics (KPI tidak berubah aturannya)',
  (select count(*) = 0 from public.follower_metrics where platform='instagram' and recorded_date='2026-11-11'));
select test.check('0018: follower_metrics tetap terisi seperti sebelumnya',
  (select followers_count = 164088 and net_growth = 38 from public.follower_metrics where platform='instagram' and recorded_date='2026-11-22'));
select test.check('0018: penonton & hashtag tersimpan',
  (select count(*) = 2 from public.social_audience));

select test.login('Mario');
set role authenticated;
select test.check('0018: akun aktif bisa membaca data harian & penonton',
  (select count(*) >= 2 from public.social_daily) and (select count(*) = 2 from public.social_audience));
select test.check('0018: user website tidak bisa menambah social_daily',
  test.fails($$insert into public.social_daily(platform, metric_date) values ('instagram','2026-11-01')$$));
with u as (update public.social_daily set followers = 1 returning 1)
select test.check('0018: user website tidak bisa mengubah social_daily', (select count(*) = 0 from u));
with d as (delete from public.social_daily returning 1)
select test.check('0018: user website tidak bisa menghapus social_daily', (select count(*) = 0 from d));
select test.check('0018: user website tidak bisa menambah social_audience',
  test.fails($$insert into public.social_audience(platform, snapshot_date, dimension, label, value) values ('instagram','2026-11-01','country','ID',1)$$));
with d as (delete from public.social_audience returning 1)
select test.check('0018: user website tidak bisa menghapus social_audience', (select count(*) = 0 from d));
select test.check('0018: user website tidak bisa memanggil ingest_metricool',
  test.fails($$select public.ingest_metricool('{}'::jsonb)$$));
reset role;
select test.logout();

-- ================= Label iklan API (ads_api_labels) =================
select test.login('Ilham');
set role authenticated;
select test.check('ads_api_labels: leader Marketing bisa memberi label',
  not test.fails($$insert into public.ads_api_labels(platform, ad_id, produk, creator_id) values ('google', '111', 'holiday', test.uid('Reni'))$$));
select test.check('ads_api_labels: produk dirapikan ke huruf besar & pengubah tercatat',
  (select produk = 'HOLIDAY' and updated_by = test.uid('Ilham') from public.ads_api_labels where platform = 'google' and ad_id = '111'));
select test.check('ads_api_labels: produk di luar daftar ditolak',
  test.fails($$insert into public.ads_api_labels(platform, ad_id, produk) values ('tiktok', '222', 'GRATIS')$$));
select test.check('ads_api_labels: ad_id harus angka',
  test.fails($$insert into public.ads_api_labels(platform, ad_id) values ('tiktok', 'abc')$$));
reset role;
select test.logout();

select test.login('Reni');
set role authenticated;
select test.check('ads_api_labels: anggota Marketing bisa membaca label',
  (select count(*) = 1 from public.ads_api_labels));
select test.check('ads_api_labels: anggota Marketing tidak bisa menambah label',
  test.fails($$insert into public.ads_api_labels(platform, ad_id) values ('tiktok', '333')$$));
with u as (update public.ads_api_labels set produk = 'REGULER' returning 1)
select test.check('ads_api_labels: anggota Marketing tidak bisa mengubah label', (select count(*) = 0 from u));
with d as (delete from public.ads_api_labels returning 1)
select test.check('ads_api_labels: anggota Marketing tidak bisa menghapus label', (select count(*) = 0 from d));
reset role;
select test.logout();

select test.login('Mario');
set role authenticated;
select test.check('ads_api_labels: tim Sosmed tidak bisa membaca label Marketing',
  (select count(*) = 0 from public.ads_api_labels));
reset role;
select test.logout();

select test.login('Dewi');
set role authenticated;
select test.check('ads_api_labels: leader Sosmed tidak bisa memberi label Marketing',
  test.fails($$insert into public.ads_api_labels(platform, ad_id) values ('google', '444')$$));
reset role;
select test.logout();

-- ================= AI credit balance: active SPV only =================
select test.login('Bayu');
set role authenticated;
select test.check('credit: SPV can record verified balance',
  not test.fails($insert into public.ai_credit_balance(scope,balance_usd,baseline_cost_usd,anchor_start,confirmed_at,costs_fetched_at,updated_by)
    values(repeat('a',64),5,0.08,1796083200,now(),now(),auth.uid())$));
select test.check('credit: SPV can read recorded balance',
  (select count(*)=1 from public.ai_credit_balance where balance_usd=5));
with u as (update public.ai_credit_balance set balance_usd=4.9 returning 1)
select test.check('credit: SPV can update balance', (select count(*)=1 from u));
reset role;
select test.logout();

select test.login('Dewi');
set role authenticated;
select test.check('credit: leader cannot read balance', (select count(*)=0 from public.ai_credit_balance));
select test.check('credit: leader cannot create balance',
  test.fails($insert into public.ai_credit_balance(scope,balance_usd,baseline_cost_usd,anchor_start,confirmed_at,costs_fetched_at,updated_by)
    values(repeat('b',64),5,0,1796083200,now(),now(),auth.uid())$));
with u as (update public.ai_credit_balance set balance_usd=1 returning 1)
select test.check('credit: leader cannot update balance', (select count(*)=0 from u));
reset role;
select test.logout();

select test.login('Mario');
set role authenticated;
select test.check('credit: member cannot read balance', (select count(*)=0 from public.ai_credit_balance));
reset role;
select test.logout();

-- ================= Hasil =================
\o
select case when ok then 'LULUS' else 'GAGAL' end as hasil, name as uji from test.results order by n;
do $$
declare total int; gagal int;
begin
  select count(*), count(*) filter (where not ok) into total, gagal from test.results;
  raise notice '% uji, % gagal', total, gagal;
  if gagal > 0 then raise exception 'Ada uji RLS yang gagal'; end if;
end $$;
