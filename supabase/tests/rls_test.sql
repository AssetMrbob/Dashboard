-- =====================================================================
-- Uji RLS Phase 1 + Phase 2.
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
select test.check('konten: Naskah ACC membuat to-do untuk PIC Eksekutor',
  exists (select 1 from public.todos t join public.content_items c on c.id = t.content_item_id
          where c.title = 'Reels tips speaking' and t.user_id = test.uid('Sulton') and t.output_type = 'Video'));
select test.check('konten: to-do dari ACC tidak dobel',
  (select count(*) = 1 from public.todos t join public.content_items c on c.id = t.content_item_id where c.title = 'Reels tips speaking'));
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
