\set ON_ERROR_STOP 1
-- Uji migrasi recovery 8 Des 2026 di Postgres lokal sementara (bukan produksi).
begin;
select test.logout();

-- ---------- W10: notifikasi project (PIC utama, anggota, tugas, deadline) ----------
select test.login('Dewi');
set role authenticated;
insert into public.projects(user_id, title, deadline) values (test.uid('Mario'), 'QA Rombongan Samarinda', date '2026-12-12') returning id as proj \gset
select public.project_add_member(:'proj', test.uid('Cindy'), 'anggota');
insert into public.project_tasks(project_id, title, pic_id, deadline) values (:'proj', 'QA naskah take', test.uid('Cindy'), date '2026-12-11') returning id as task \gset
update public.project_tasks set deadline = date '2026-12-13' where id = :'task';
reset role;
select test.check('recovery: PIC utama dapat notifikasi project + deadline',
  exists(select 1 from public.notifications where user_id = test.uid('Mario') and title = 'Kamu jadi PIC project'
         and body = 'QA Rombongan Samarinda · deadline 12 Des 2026' and link = '/preview-dashboard/project-v3?p=' || :'proj'));
select test.check('recovery: anggota baru dapat notifikasi project + deadline',
  exists(select 1 from public.notifications where user_id = test.uid('Cindy') and title = 'Kamu ditambahkan ke project'
         and body like 'QA Rombongan Samarinda · deadline 12 Des 2026'));
select test.check('recovery: PIC tugas dapat notifikasi tugas + project + deadline',
  exists(select 1 from public.notifications where user_id = test.uid('Cindy') and title = 'Tugas project baru untukmu'
         and body = 'QA naskah take · QA Rombongan Samarinda · deadline 11 Des 2026'));
select test.check('recovery: perubahan deadline tugas dikabarkan ke PIC',
  exists(select 1 from public.notifications where user_id = test.uid('Cindy') and title = 'Deadline tugas berubah' and body like '%13 Des 2026'));
select test.check('recovery: pembuat tidak menotifikasi dirinya sendiri',
  not exists(select 1 from public.notifications where user_id = test.uid('Dewi') and kind = 'todo_project'));
select test.login('Mario');
set role authenticated;
insert into public.projects(user_id, title) values (test.uid('Mario'), 'QA project sendiri') returning id as own \gset
reset role;
select test.check('recovery: project milik sendiri tanpa notifikasi',
  not exists(select 1 from public.notifications where user_id = test.uid('Mario') and body like 'QA project sendiri%'));
select test.login('Reni');
set role authenticated;
select test.check('recovery: tim lain tetap tidak bisa menambah anggota project',
  test.fails(format('select public.project_add_member(%L, %L, ''anggota'')', :'proj', test.uid('Amar'))));
reset role;

-- ---------- W6: hapus project mengikuti hak akses lama ----------
select test.login('Reni');
set role authenticated;
with d as (delete from public.projects where id = :'proj' returning id) select test.check('recovery: Staff tim lain tidak bisa menghapus project', not exists(select 1 from d));
reset role;
select test.login('Dewi');
set role authenticated;
with d as (delete from public.projects where id = :'proj' returning id) select test.check('recovery: Leader tim menghapus project', exists(select 1 from d));
reset role;
select test.check('recovery: tugas & anggota project ikut terhapus',
  not exists(select 1 from public.project_tasks where project_id = :'proj') and not exists(select 1 from public.project_members where project_id = :'proj'));

-- ---------- W7: tracking request cukup dengan email ----------
insert into public.marketing_requests(requester_name, requester_email, requester_phone, division, title, brief, request_type, deliverable, purpose)
values ('QA Pemohon', 'Pemohon.QA@Contoh.id ', '081234567890', 'HRGA', 'QA flyer', 'Brief QA cukup panjang untuk lolos validasi', 'Desain grafis', 'Flyer', 'Promosi'),
       ('QA Lain', 'orang.lain@contoh.id', '081234567891', 'HRGA', 'QA rahasia', 'Brief QA milik orang lain yang panjang', 'Video', 'Video', 'Promosi');
set role anon;
select test.check('recovery: email (beda huruf besar/spasi) menemukan request sendiri',
  (select count(*) = 1 and bool_and(title = 'QA flyer') from public.requests_for_email('pemohon.qa@contoh.id')));
select test.check('recovery: email lain tidak melihat request orang lain',
  not exists(select 1 from public.requests_for_email('pemohon.qa@contoh.id') where title = 'QA rahasia'));
select test.check('recovery: email tidak valid tidak mengembalikan apa pun',
  not exists(select 1 from public.requests_for_email('%')) and not exists(select 1 from public.requests_for_email('')));
select test.check('recovery: anon tetap tidak bisa membaca tabel request langsung',
  test.fails('select count(*) from public.marketing_requests') or test.visible_rows('marketing_requests') = 0);
reset role;

-- ---------- W8: booking publik hapus + pulihkan ----------
-- Reserve day +4, separate from baseline booking (+2) and concurrent booking (+5).
-- Both attempts use the same WIB slot; the intentional restore collision remains tested.
-- Use built-in date arithmetic because anon intentionally cannot execute public.today_wib().
set role anon;
select public.create_public_take_booking('0808', 'QA Tamu', 'Studio', 'Take QA', (((now() at time zone 'Asia/Jakarta')::date+4)::text||'T09:00:00+07:00')::timestamptz, (((now() at time zone 'Asia/Jakarta')::date+4)::text||'T10:00:00+07:00')::timestamptz, array['sony']) as bk \gset
select test.check('recovery: kode salah tidak bisa menghapus', test.fails(format('select public.delete_public_take_booking(''1111'', %L, ''QA'')', :'bk')));
select test.check('recovery: nama penghapus wajib', test.fails(format('select public.delete_public_take_booking(''0808'', %L, '' '')', :'bk')));
select public.delete_public_take_booking('0808', :'bk', 'QA Penghapus');
select test.check('recovery: booking terhapus hilang dari jadwal publik',
  not exists(select 1 from public.list_public_take_bookings('0808', (now() at time zone 'Asia/Jakarta')::date, (now() at time zone 'Asia/Jakarta')::date + 7) where id = :'bk'));
select test.check('recovery: anon tidak bisa membaca riwayat hapus', test.fails('select count(*) from public.take_booking_deletions'));
select test.check('recovery: anon tidak bisa memulihkan', test.fails(format('select public.restore_take_booking(%L)', :'bk')));
reset role;
select test.check('recovery: riwayat hapus tersimpan + slot dibebaskan',
  exists(select 1 from public.take_booking_deletions where booking_id = :'bk' and deleted_name = 'QA Penghapus' and restored_at is null)
  and not exists(select 1 from booking_private.slots where booking_id = :'bk')
  and exists(select 1 from public.take_bookings where id = :'bk' and status = 'cancelled'));
select test.check('recovery: SPV mendapat notifikasi penghapusan',
  exists(select 1 from public.notifications where user_id = test.uid('Bayu') and title = 'Booking dihapus dari halaman publik'));
select test.login('Mario');
set role authenticated;
select test.check('recovery: tim (login) melihat riwayat hapus', exists(select 1 from public.take_booking_deletions where booking_id = :'bk'));
select test.check('recovery: Staff yang tidak terlibat tidak bisa memulihkan', test.fails(format('select public.restore_take_booking(%L)', :'bk')));
reset role;
select test.login('Dewi');
set role authenticated;
select public.restore_take_booking(:'bk');
reset role;
select test.check('recovery: Leader memulihkan booking (status + slot kembali)',
  exists(select 1 from public.take_bookings where id = :'bk' and status = 'booked')
  and exists(select 1 from booking_private.slots where booking_id = :'bk' and slot_key = 'device:sony')
  and exists(select 1 from public.take_booking_deletions where booking_id = :'bk' and restored_by = test.uid('Dewi')));
select test.check('recovery: tidak bisa dipulihkan dua kali', test.fails(format('select booking_private.restore_booking(%L)', :'bk')));
-- Bentrok: setelah dihapus, slot dipakai booking lain, lalu pemulihan ditolak.
set role anon;
select public.delete_public_take_booking('0808', :'bk', 'QA Penghapus');
select public.create_public_take_booking('0808', 'QA Tamu 2', 'Studio', 'Take QA 2', (((now() at time zone 'Asia/Jakarta')::date+4)::text||'T09:00:00+07:00')::timestamptz, (((now() at time zone 'Asia/Jakarta')::date+4)::text||'T10:00:00+07:00')::timestamptz, array['sony']) as bk2 \gset
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('recovery: pemulihan ditolak bila alat sudah dipakai booking lain', test.fails(format('select public.restore_take_booking(%L)', :'bk')));
reset role;

-- ---------- W9: bagikan naskah ----------
select test.login('Mario');
set role authenticated;
insert into public.content_items(title, platform, content) values ('QA naskah bagikan', 'instagram', '[{"type":"paragraph"}]') returning id as script \gset
select public.create_script_share('content', :'script', 'view') as tview \gset
select public.create_script_share('content', :'script', 'edit') as tedit \gset
select test.check('recovery: token acak 64 karakter dan dipakai ulang',
  length(:'tview') = 64 and :'tview' <> :'tedit' and public.create_script_share('content', :'script', 'view') = :'tview');
select test.check('recovery: daftar tautan terlihat oleh tim', (select count(*) = 2 from public.list_script_shares('content', :'script')));
select test.check('recovery: tabel tautan tidak bisa dibaca langsung', test.fails('select count(*) from public.script_shares'));
reset role;
select test.login('Reni');
set role authenticated;
select test.check('recovery: tim Marketing tidak bisa membagikan naskah Sosmed', test.fails(format('select public.create_script_share(''content'', %L, ''view'')', :'script')));
select test.check('recovery: tim lain tidak bisa melihat daftar tautan', not exists(select 1 from public.list_script_shares('content', :'script')));
insert into public.ad_scripts(team_id, title, platform, content) values (public.my_team_id(), 'QA iklan bagikan', 'instagram', '[]') returning id as ad \gset
select public.create_script_share('ad', :'ad', 'edit') as tad \gset
reset role;
select test.logout();
set role anon;
select test.check('recovery: tautan lihat membuka naskah', exists(select 1 from public.get_shared_script(:'tview') where title = 'QA naskah bagikan' and access = 'view'));
select test.check('recovery: token palsu tidak membuka apa pun',
  not exists(select 1 from public.get_shared_script(repeat('a', 64))) and not exists(select 1 from public.get_shared_script('x')));
select updated_at as cver from public.get_shared_script(:'tview') \gset
select test.check('recovery: tautan lihat tidak bisa menyimpan', test.fails(format('select public.save_shared_script(%L, ''[]''::jsonb, %L)', :'tview', :'cver')));
select public.save_shared_script(:'tedit', '[{"type":"paragraph","content":"diubah tamu"}]'::jsonb, :'cver'::timestamptz) as cver2 \gset
select test.check('recovery: versi lama ditolak (tidak menimpa)', test.fails(format('select public.save_shared_script(%L, ''[]''::jsonb, %L)', :'tedit', '2000-01-01T00:00:00Z')));
select test.check('recovery: isi bukan daftar blok ditolak', test.fails(format('select public.save_shared_script(%L, ''{}''::jsonb, %L)', :'tedit', :'cver2')));
select updated_at as aver from public.get_shared_script(:'tad') \gset
select public.save_shared_script(:'tad', '[{"type":"paragraph","content":"iklan diubah tamu"}]'::jsonb, :'aver'::timestamptz);
select test.check('recovery: anon tetap tidak bisa mengubah iklan langsung', test.fails(format('update public.ad_scripts set title = ''x'' where id = %L', :'ad')));
reset role;
select test.check('recovery: tautan edit menyimpan isi naskah konten (judul tetap)',
  exists(select 1 from public.content_items where id = :'script' and content::text like '%diubah tamu%' and title = 'QA naskah bagikan'));
select test.check('recovery: tautan edit menyimpan isi naskah iklan (pemilik & tim tetap)',
  exists(select 1 from public.ad_scripts where id = :'ad' and content::text like '%iklan diubah tamu%' and created_by = test.uid('Reni')));
select test.check('recovery: penanda edit tidak tersisa di transaksi', coalesce(current_setting('creative.share_edit', true), '') = '');
select test.login('Amar');
set role authenticated;
select set_config('creative.share_edit', :'ad', true);
with u as (update public.ad_scripts set content = '[]'::jsonb, title = 'x' where id = :'ad' returning id)
select test.check('recovery: penanda palsu tidak membuka akses edit iklan', not exists(select 1 from u));
select set_config('creative.share_edit', '', true);
reset role;
select test.login('Mario');
set role authenticated;
select set_config('creative.share_edit', :'ad', true);
with u as (update public.ad_scripts set content = '[]'::jsonb where id = :'ad' returning id)
select test.check('recovery: penanda palsu tidak membuka iklan tim lain', not exists(select 1 from u));
select set_config('creative.share_edit', '', true);
reset role;
select test.login('Mario');
set role authenticated;
select public.revoke_script_share(:'tedit');
reset role;
update public.script_shares set created_by = null where token = :'tview';
select test.login('Reni');
set role authenticated;
select test.check('recovery: tim lain tidak bisa mencabut tautan (pembuat sudah tidak ada)', test.fails(format('select public.revoke_script_share(%L)', :'tview')));
reset role;
select test.logout();
set role anon;
select test.check('recovery: tautan yang dicabut tidak berlaku lagi', not exists(select 1 from public.get_shared_script(:'tedit')));
reset role;

select case when ok then 'LULUS' else 'GAGAL' end as hasil, name as uji from test.results where name like 'recovery:%' order by n;
do $$ begin if exists(select 1 from test.results where name like 'recovery:%' and not ok) then raise exception 'Recovery 8 Des QA failed'; end if; end $$;
rollback;
