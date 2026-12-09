# Sinkron Instagram via Meta Graph API (shadow, belum aktif)

Status: cabang `claude/meta-instagram-sync`. Belum di-merge, migrasi belum diterapkan, tidak ada cron.

## Prinsip
- Data Meta masuk ke tabel terpisah `meta_*` (shadow). `social_posts`, `social_daily`, `social_audience`, `follower_metrics`, `content_metrics` (Metricool) tidak disentuh, rumus KPI dan UI tidak berubah.
- Nilai yang tidak dikembalikan Meta disimpan NULL, bukan 0, dan tidak pernah menghapus data lama.
- Sumber utama per metrik ada di `metric_source_policy` (default semua `metricool`). Promosi ke tabel utama = fase terpisah yang butuh persetujuan.
- Perbandingan: view `meta_vs_metricool_posts` dan `meta_vs_metricool_daily` (hanya akun yang dipetakan lewat `meta_ig_accounts.maps_to_social_platform`; hanya satu akun boleh dipetakan, akun lain tidak digabung ke KPI).
- Role anon tidak punya EXECUTE fungsi ingestion (aturan test:rls). Route login sebagai akun auth khusus ingestion (role authenticated tanpa tim, uid di `ingest_secrets.allowed_uid`), lalu memanggil `ingest_meta_instagram`, yang meneruskan ke fungsi inti hanya jika secret cocok dan akun `in_scope`.
- Vercel tidak memegang service_role. Route `/api/cron/meta-instagram` (tanpa jadwal) memakai kunci anon + `META_INGEST_SECRET` (hash SHA-256 disimpan di `ingest_secrets`, nama `meta_instagram_ingest`), terpisah dari `CRON_SECRET`.

## Audit kapabilitas live (baca-saja)
`META_ACCESS_TOKEN=... META_API_VERSION=... META_INSTAGRAM_ACCOUNT_ID=... node scripts/meta-capability-audit.mjs --out=meta-audit`
Opsional: `META_AD_ACCOUNT_IDS`, `META_BUSINESS_ID`, `META_APP_ID`+`META_APP_SECRET` (debug_token), `--discovery=<username>`, `--hashtag=<kata>` (memakai kuota 30/7 hari). Hasil: `capability-matrix.md/.json` tanpa token.

## Sebelum diaktifkan (butuh persetujuan)
1. Jalankan audit live, tinjau matriks.
2. Terapkan migrasi `20261209140000_meta_instagram_shadow.sql` (rollback tersedia), isi `meta_ig_accounts` (`in_scope`), simpan hash `META_INGEST_SECRET`.
3. Jalankan route `?dry=1`, lalu tanpa dry secara manual; bandingkan lewat view.
4. Baru pertimbangkan jadwal dan promosi per metrik.
