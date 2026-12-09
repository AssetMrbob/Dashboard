\set ON_ERROR_STOP 1
begin;
select test.logout();
-- Mario berperan sebagai akun ingestion (uid terdaftar); Reni = pengguna biasa.
insert into public.ingest_secrets(name, secret_sha256, allowed_uid)
  values ('meta_instagram_ingest', encode(sha256(convert_to('uji-uji-uji-uji-uji-uji-uji-uji-uji-12','utf8')),'hex'), test.uid('Mario'));
insert into public.meta_ig_accounts(ig_id, in_scope) values ('17841400000001', true), ('17841400000002', false);

select test.check('meta ingest: anon tanpa EXECUTE fungsi ingest',
  not has_function_privilege('anon','public.ingest_meta_instagram(text,jsonb)','execute')
  and not has_function_privilege('anon','public.ingest_meta_instagram_core(text,jsonb)','execute'));
select test.check('meta ingest: authenticated tidak bisa memanggil fungsi inti langsung',
  not has_function_privilege('authenticated','public.ingest_meta_instagram_core(text,jsonb)','execute'));

select test.login('Reni');
set role authenticated;
select test.check('meta ingest: pengguna biasa ditolak walau secret benar',
  test.fails($$select public.ingest_meta_instagram('uji-uji-uji-uji-uji-uji-uji-uji-uji-12','{"ig_id":"17841400000001"}'::jsonb)$$));
select test.check('meta ingest: pengguna biasa tidak bisa membaca ingest_secrets',
  not exists(select 1 from public.ingest_secrets));
reset role;

select test.login('Mario');
set role authenticated;
select test.check('meta ingest: akun ingestion dengan secret salah ditolak',
  test.fails($$select public.ingest_meta_instagram('salah-salah-salah-salah-salah-salah-1','{"ig_id":"17841400000001"}'::jsonb)$$));
select test.check('meta ingest: akun di luar scope ditolak',
  test.fails($$select public.ingest_meta_instagram('uji-uji-uji-uji-uji-uji-uji-uji-uji-12','{"ig_id":"17841400000002"}'::jsonb)$$));
select public.ingest_meta_instagram('uji-uji-uji-uji-uji-uji-uji-uji-uji-12',
  '{"ig_id":"17841400000001","accounts":[{"date":"2026-12-09","reach":7}]}'::jsonb) as r \gset
reset role;
select test.check('meta ingest: akun ingestion + secret benar menulis ke tabel shadow',
  exists(select 1 from public.meta_ig_daily where ig_id='17841400000001' and reach=7));
rollback;
