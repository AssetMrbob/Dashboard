# Sinkron Instagram dari Meta Graph API

Menggantikan tarikan Metricool khusus **Instagram**. TikTok tetap dari Metricool.

## Alur
Cron Vercel (`vercel.json`, 07.00 WIB) memanggil `GET /api/cron/meta-instagram` dengan `Authorization: Bearer $CRON_SECRET`.
Route menarik data dari Graph API (read only, token hanya di server), menyusun payload berformat sama dengan Metricool, lalu
memanggil fungsi database `ingest_instagram_api(p_secret, payload)` yang meneruskan ke `ingest_metricool`.
Vercel **tidak** memegang kunci service_role: fungsi itu memeriksa hash `CRON_SECRET`, hanya menerima platform `instagram`,
dan menolak kunci payload yang tidak dikenal serta `gained`/`lost`.

`?dry=1` menarik dan menampilkan ringkasan tanpa menulis ke database.

## Pemetaan
| Tabel | Sumber Meta |
|---|---|
| `social_posts` (feed, reel) | `/{ig}/media` (jendela 16 hari) + `/{media}/insights`: views, reach, likes, comments, shares, saved; Reels: `ig_reels_avg_watch_time` |
| `social_daily` | `/{ig}/insights` per hari (7 hari terakhir): reach, views, accounts_engaged; pengikut dan mengikuti hanya untuk hari ini (`followers_count`, `follows_count`) |
| `follower_metrics` | `net_growth` = selisih pengikut dengan snapshot sebelumnya; catatan "Meta API" |
| `social_audience` | `follower_demographics` (umur+gender sebagai jumlah, negara sebagai bagian 0-1); hashtag dihitung dari caption postingan 16 hari |

## Belum ada padanan di Meta (dibiarkan, tidak ditimpa)
- `skip_rate`, `duration_seconds`, `completion_rate` pada postingan.
- `gained`/`lost` kotor per hari dan jumlah story harian (`stories`). Story hanya bisa dibaca selama 24 jam, jadi jumlah harian tidak bisa ditarik mundur.
  Selama dua hal ini dipakai KPI, pertahankan Metricool untuk kolom tersebut atau jalankan cron lebih sering.

## Pemasangan (sekali)
1. Terapkan `supabase/migrations/20261209140000_meta_instagram_ingest.sql` (rollback ada di `supabase/rollback/`).
2. Buat secret: `openssl rand -hex 32`. Pasang sebagai `CRON_SECRET` di Vercel (Production).
3. Simpan hash-nya di database:
   `printf '%s' "$SECRET" | shasum -a 256` lalu
   `insert into public.ingest_secrets(name, secret_sha256) values ('meta_instagram', '<hash>') on conflict (name) do update set secret_sha256 = excluded.secret_sha256, updated_at = now();`
4. Deploy, lalu uji: `curl -H "Authorization: Bearer $SECRET" "https://<domain>/api/cron/meta-instagram?dry=1"`.
5. Jalankan berdampingan dengan Metricool beberapa hari, bandingkan angka, baru matikan tarikan Instagram dari Metricool.

## Token
`META_ACCESS_TOKEN` berlaku sampai 7 Feb 2027. Setelah versi permanen disetujui, ganti nilainya di Vercel; kode tidak berubah.
Kunci postingan sama dengan Metricool (`ig:<kode>`), jadi nilai Meta menimpa nilai Metricool; angka bisa sedikit bergeser karena definisi berbeda.
