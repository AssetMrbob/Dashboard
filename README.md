# Creative Dashboard

Web app internal tim Creative Marketing: to-do, laporan harian, target KPI, target mingguan,
kalender konten, dan KPI.
Acuan tunggal: [`BLUEPRINT.md`](BLUEPRINT.md). Cara pasang, backup, restore: [`SETUP.md`](SETUP.md).
Riwayat perubahan: [`CHANGELOG.md`](CHANGELOG.md).

**Stack:** Next.js 15 + Tailwind 4 · Supabase (Postgres + Auth + Storage, RLS) · Vercel

## Status

| Phase | Isi | Status |
|---|---|---|
| 0 | Discovery & spesifikasi | ✅ Selesai |
| 1 | Fondasi: login, role, RLS, sidebar, tema, Anggota, upload ≤ 2 MB, backup | ✅ Kode selesai |
| 2 | Kerja harian: To-do, Laporan Harian → WhatsApp, periode KPI, Target KPI, pengingat 16.00, Dashboard | ✅ Kode selesai |
| 3 | Target Mingguan: board, halaman editor blok | ✅ Kode selesai (tunggu migrasi Notion) |
| 4 | Kalender konten per platform, Naskah ACC → to-do | ✅ Kode selesai (tunggu migrasi 74 konten) |
| 5 | Performa konten (Instagram API, TikTok manual) | ⏳ Belum |
| 6 | KPI core: skor, validasi, scorecard, leaderboard, rapor PDF | ⏳ Belum |
| 7 | Insight & polish | ⏳ Belum |

## Menjalankan di komputer sendiri

1. Pasang **Node.js 22**.
2. Pasang dependensi (persis sesuai `package-lock.json`):
   ```bash
   npm ci
   ```
3. Buat file pengaturan lokal:
   ```bash
   cp .env.example .env.local
   ```
   Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dengan project Supabase
   **staging** (Supabase → Project Settings → API). Jangan pakai produksi untuk coba-coba.
   File `.env.local` tidak ikut ter-commit.
4. Jalankan:
   ```bash
   npm run dev
   ```
   Buka <http://localhost:3000>.

## Perintah

```bash
npm run dev          # jalankan lokal (butuh .env.local)
npm run typecheck    # cek tipe TypeScript
npm run lint         # cek gaya & kesalahan umum kode (ESLint)
npm test             # uji unit (Vitest)
npm run test:rls     # semua migrasi + uji RLS di Postgres lokal sementara (butuh Postgres 15+)
npm run build        # build produksi; wajib lulus sebelum merge
npm run create-accounts   # buat akun dari scripts/accounts.json
```

Semua perintah di atas (kecuali `dev` dan `create-accounts`) juga dijalankan otomatis oleh CI
di setiap Pull Request, ditambah pemindaian keamanan (Gitleaks, npm audit, Semgrep).

## Struktur folder

```
src/app/(app)/         halaman setelah login (todo, laporan, target-kpi, target-mingguan, kalender, ...)
src/app/login/         halaman login
src/components/        komponen UI bersama (sidebar, editor blok, board, grafik)
src/lib/               klien Supabase, auth, tanggal WIB, menu, upload
supabase/migrations/   skema + RLS (additive: jangan edit file lama yang sudah dipakai produksi)
supabase/tests/        uji RLS (rls_test.sql)
supabase/seed/         seed target KPI (jalankan setelah akun dibuat)
scripts/               pembuat akun, runner uji RLS
.github/workflows/     CI (cek kode + keamanan), backup mingguan terenkripsi
.github/dependabot.yml update paket otomatis tiap minggu
```
