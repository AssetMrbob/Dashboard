# Creative Dashboard

Web app internal tim Creative Marketing: to-do, laporan harian, target KPI, kalender konten, dan KPI.
Acuan tunggal: [`BLUEPRINT.md`](BLUEPRINT.md). Cara pasang: [`SETUP.md`](SETUP.md).

**Stack:** Next.js 15 + Tailwind 4 · Supabase (Postgres + Auth + Storage, RLS) · Vercel

| Phase | Isi | Status |
|---|---|---|
| 1 | Fondasi: login, role, RLS, sidebar, tema, Anggota, upload ≤ 2 MB, backup | ✅ |
| 2 | Kerja harian: To-do, Laporan Harian → WhatsApp, periode KPI, Target KPI, pengingat 16.00, Dashboard | ✅ |
| 3–7 | Target Mingguan, Kalender, Performa, KPI core, Insight | placeholder |

## Perintah

```bash
npm run dev          # jalankan lokal (butuh .env.local)
npm run test:rls     # migrasi + uji RLS di Postgres lokal sementara
npm run build        # wajib lulus sebelum merge
npm run create-accounts   # buat akun dari scripts/accounts.json
```

## Struktur

```
supabase/migrations/   skema + RLS (additive, jangan edit file lama setelah dipakai produksi)
supabase/tests/        uji RLS (rls_test.sql)
supabase/seed/         seed target KPI (jalankan setelah akun dibuat)
src/app/(app)/         halaman setelah login
src/lib/               klien Supabase, auth, tanggal WIB, menu
scripts/               pembuat akun, runner uji RLS
.github/workflows/     CI (uji RLS + build), backup mingguan
```
