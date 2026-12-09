\set ON_ERROR_STOP 1
begin;
select test.logout();
insert into public.ingest_secrets(name, secret_sha256, allowed_uid)
  values ('meta_instagram_ingest', encode(sha256(convert_to('uji-uji-uji-uji-uji-uji-uji-uji-uji-12','utf8')),'hex'), test.uid('Mario'));
insert into public.meta_ig_accounts(ig_id, in_scope, maps_to_social_platform) values ('17841400000001', true, 'instagram'), ('17841400000002', true, null);

select test.check('meta promote: anon tanpa EXECUTE; fungsi inti tidak bisa dipanggil langsung',
  not has_function_privilege('anon','public.meta_promote_instagram(text,jsonb)','execute')
  and not has_function_privilege('anon','public.meta_promote_instagram_core(text,jsonb)','execute')
  and not has_function_privilege('authenticated','public.meta_promote_instagram_core(text,jsonb)','execute'));

select test.login('Reni');
set role authenticated;
select test.check('meta promote: pengguna biasa ditolak walau secret benar',
  test.fails($$select public.meta_promote_instagram('uji-uji-uji-uji-uji-uji-uji-uji-uji-12','{"ig_id":"17841400000001"}'::jsonb)$$));
reset role;

select test.login('Mario');
set role authenticated;
select test.check('meta promote: secret salah ditolak',
  test.fails($$select public.meta_promote_instagram('salah-salah-salah-salah-salah-salah-1','{"ig_id":"17841400000001"}'::jsonb)$$));
select test.check('meta promote: akun tanpa pemetaan instagram ditolak',
  test.fails($$select public.meta_promote_instagram('uji-uji-uji-uji-uji-uji-uji-uji-uji-12','{"ig_id":"17841400000002"}'::jsonb)$$));
select public.meta_promote_instagram('uji-uji-uji-uji-uji-uji-uji-uji-uji-12', $j${
  "ig_id":"17841400000001",
  "posts":[{"kind":"reel","url":"https://www.instagram.com/reel/Dgr79K-Jr1W/","published_at":"2026-12-08T11:50:05Z","caption":"uji","views":100,"reach":50,"likes":7,"skip_rate":61.5,"avg_watch_seconds":4.2}],
  "accounts":[{"date":"2026-12-09","views":10,"reach":5,"stories":4,"followers":1000}]
}$j$::jsonb) as r1 \gset
select public.meta_promote_instagram('uji-uji-uji-uji-uji-uji-uji-uji-uji-12', $j${
  "ig_id":"17841400000001",
  "posts":[{"kind":"reel","url":"https://www.instagram.com/reel/Dgr79K-Jr1W/","published_at":"2026-12-08T11:50:05Z","caption":"uji","views":120}],
  "accounts":[{"date":"2026-12-09","views":12}]
}$j$::jsonb) as r2 \gset
reset role;
select test.check('meta promote: menulis social_posts bersumber meta; nilai kosong tidak menimpa; angka baru memperbarui',
  exists(select 1 from public.social_posts where post_key='ig:Dgr79K-Jr1W' and sumber='meta' and views=120 and reach=50 and likes=7 and skip_rate=61.5 and avg_watch_seconds=4.2 and duration_seconds is null and completion_rate is null));
select test.check('meta promote: social_daily terisi, reach tidak ditimpa null, stories tercatat',
  exists(select 1 from public.social_daily where platform='instagram' and metric_date='2026-12-09' and views=12 and reach=5 and stories=4 and gained is null and lost is null));
select test.check('meta promote: tanpa gained/lost, follower_metrics = belum diketahui (0, catatan Meta) dengan stories',
  exists(select 1 from public.follower_metrics where platform='instagram' and recorded_date='2026-12-09' and net_growth=0 and catatan='Meta' and stories_count=4 and followers_count=1000));
rollback;
