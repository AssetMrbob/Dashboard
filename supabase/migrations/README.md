# Supabase migrations

- Nama file = `<versi riwayat produksi>_<nama>.sql`. Versi sama dengan `supabase_migrations.schema_migrations` di produksi (project `swujoziqhsiwckbytxso`), jadi `supabase db push` tidak mengulang yang sudah terpasang.
- `20261125200001_0020_ads_creative_snapshots` dan `20261125200002_0021_ads_creative_advertiser_filter` sudah ada di produksi (diterapkan lewat SQL Editor) dan didaftarkan ke riwayat pada 3 Des 2026 tanpa dijalankan ulang; isinya diverifikasi identik dengan fungsi/policy/index produksi.
- Teks riwayat produksi tidak memuat komentar `--` (dibersihkan saat apply). Perbandingan kesetaraan memakai teks tanpa komentar dan spasi; hasilnya identik, kecuali 0001/0002/0004/0007/0009/0010/0013/0015/0019 yang hanya berbeda komentar atau tercatat sebagai stub di riwayat.
- Build DB baru dari repo (urutan nama file) menghasilkan skema yang setara produksi: index (99), policy (79), trigger (63), view, constraint (277) dan 93 fungsi identik; satu-satunya selisih adalah lokasi ekstensi `gen_random_uuid` (`extensions.` di Supabase).
- Rollback perubahan terbaru ada di `supabase/rollback/`. Jangan menjalankan ulang migrasi yang sudah ada di riwayat produksi.
- `supabase/drafts/` hanya untuk kandidat yang belum diterapkan; draft yang sudah rilis dipindah ke sini sebagai migrasi resmi.
