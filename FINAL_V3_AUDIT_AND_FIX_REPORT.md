# Final V3 audit and fix report — 2 Desember 2026

## 1. Executive summary

**Status: NO-GO untuk cutover V3 ke dashboard default.** Baseline production `8c774fb` telah diaudit dengan empat role. Branch `fix/v3-full-system-qa` memperbaiki enam dari delapan temuan yang diketahui; dua temuan production masih memerlukan keputusan owner. Dashboard klasik tetap default, write gate V3 tidak disentuh, dan tidak ada perubahan data production.

**Cakupan bukti:** audit production read-only pada [laporan baseline](docs/audits/2026-12-02-dashboard-v3-release-qa.md); audit source; 434 unit test, 308 pemeriksaan RLS pada PostgreSQL sementara lokal, build, lint, typecheck, audit dependency; serta 77 smoke browser fixture lokal. Hasil fixture dan test lokal tidak membuktikan persistensi atau RLS pada deployment production.

| Metrik | Jumlah | Keterangan |
|---|---:|---|
| Bug diketahui | 8 | Enam temuan baseline + dua temuan tambahan source/security |
| Diperbaiki di branch | 6 | Empat baseline + navigasi insight + dependency |
| Belum terselesaikan | 2 | Satuan/target KPI; Login Cepat production |
| Baseline production | 18 PASS / 6 FAIL / 18 NOT RUN | Sebelum branch ini |
| Smoke browser branch | 77 PASS / 0 FAIL | Fixture lokal, enam viewport × dua tema |
| Unit/RLS lokal | 434 PASS / 308 PASS | Tidak memakai data production |

## 2. Temuan, root cause, dan solusi

Status **FIXED LOCALLY** berarti source dan regresi lokal lulus; bukan klaim bahwa deployed actual-data sudah diuji ulang.

| ID | Severity | Status | Root cause dan tindakan |
|---|---|---|---|
| A-01 | P1 High | FIXED LOCALLY | CTA Staff berlabel kirim menuju `reporting-v3` read-only. Label hero dan insight diubah menjadi **Lihat Pratinjau Laporan**; icon CTA disesuaikan. Tidak membuka editor klasik yang dapat memicu carry-over. |
| B-01 | P1 High | OPEN | Avg Views memiliki target production `100%`, sementara nilai otomatis berupa jumlah views (contoh 23.922/3.829), sehingga proyeksi 4.178,7 dan `Overachieved` menyesatkan. Perubahan target data atau rumus KPI membutuhkan persetujuan owner. |
| B-02 | P2 Medium | OPEN | Login Cepat tampil publik di production tetapi dua percobaan gagal. Perbaikan memerlukan keputusan atas flag environment atau model autentikasi. PR ini tidak mengaktifkan Login Cepat. |
| C-01 | P2 Medium | FIXED LOCALLY | Tabel KPI 900px mengangkat lebar dokumen mobile menjadi sekitar 893px. `.s3-shell-layout` kini mengandung overflow horizontal pada level shell; tabel tetap dapat scroll dalam panelnya. |
| C-02 | P2 Medium | FIXED LOCALLY | KPI management memperlebar dokumen sekitar 637px pada viewport 390px. Kontainmen shell yang sama mencegah pergeseran seluruh halaman. |
| D-01 | P3 Low | FIXED LOCALLY | Pesan Staff tetap meminta pengiriman sebelum 16:30 meskipun waktu sudah lewat. Pesan kini mengikuti `isPastDeadline`. |
| A-02 | P2 Medium | FIXED LOCALLY | Insight output ditolak memakai `/todo?tab=approval`, sementara resolver preview hanya menerima `/todo`; aksi tidak tampil. Rute diganti ke `/todo` dan diberi label yang sesuai. |
| S-01 | P1 High | FIXED LOCALLY | Next.js menarik PostCSS 8.4.31, terkena advisory High. Override transitif ke 8.5.33; audit dependency production turun dari satu High dan satu Moderate menjadi nol. Build ulang lulus. |

### Bukti before/after yang disamarkan

- **A-01:** sebelum `Kirim Laporan Sekarang` → `/preview-dashboard/reporting-v3` dengan label `READ-ONLY`; sesudah link bernama `Lihat Pratinjau Laporan`, tujuan tetap preview fixture. Browser assertion lulus.
- **C-01/C-02:** sebelum viewport 390px → dokumen KPI sekitar 893px dan KPI management sekitar 637px; sesudah konten sintetis 900px dalam shell pada viewport 390px tidak menambah `documentElement.scrollWidth`, serta 60 kombinasi role fixture/viewport/tema tanpa overflow halaman. Verifikasi actual-data pada preview deployment masih terbuka.
- **D-01:** sebelum judul terlambat disertai `Pastikan kirim ... sebelum batas`; sesudah `Batas 16:30 WIB sudah terlewati; laporan akan tercatat terlambat.`
- **A-02:** sebelum rute query tak didukung resolver; sesudah `/todo` didukung, dengan unit regression test.
- **S-01:** sebelum `next → postcss@8.4.31`, audit `high=1`; sesudah seluruh dependency memakai `postcss@8.5.33`, audit `high=0, total=0`.

Tidak ada email, password, token, ID record pribadi, atau isi pekerjaan tim pada bukti.

## 3. Automated tests dan regression results

| Pemeriksaan | Status | Hasil |
|---|---|---|
| Typecheck | PASS | `npm run typecheck` setelah build selesai |
| ESLint | PASS | `npm run lint -- --quiet` |
| Unit tests | PASS | 40 suite, 434/434 test |
| Production build lokal | PASS | Next.js 15.5.29; dummy URL Supabase localhost, tanpa akses production |
| RLS lokal | PASS | 308/308 pemeriksaan pada cluster PostgreSQL sementara lokal; tidak mengubah production |
| Dependency audit | PASS | `npm audit --omit=dev --audit-level=high`: 0 advisory setelah override |
| Browser smoke lokal | PASS | 77/77; semua request mutation diblokir oleh harness |
| `git diff --check` | PASS | Tidak ada whitespace error |
| CI GitHub | PASS | Cek kode, Keamanan, Semgrep, dan Vercel lulus pada commit `57b96f2`; commit status laporan berikutnya tetap perlu diperiksa pada PR |

Regresi baru menguji nama/tujuan CTA read-only, tautan insight output ditolak, kontainmen konten lebar, enam viewport, dua tema, role fixture SPV/Leader Sosmed/Leader Marketing/Staff, To-do fixture, guard anonim pada 14 rute, dan perpindahan fixture yang mempertahankan tema. Browser lokal memakai mock fixture; tidak ada penyimpanan yang dinyatakan PASS.

## 4. Browser QA dan PASS / FAIL / NOT RUN matrix

Audit production baseline: [target V3 aktual](https://creative-dashboard-plum-seven.vercel.app/preview-dashboard/spv-live), deployment `dpl_BHgw6fbvDtkTMYv9hwF6iJ8kPFXM` pada `8c774fb`. Empat akun role yang diizinkan dipakai untuk pengamatan read-only. Pengujian source branch dilakukan pada server lokal dari production build; preview Vercel belum dihitung sebagai pengujian actual-data.

| Area | Production baseline | Branch lokal | Batas bukti |
|---|---|---|---|
| SPV, Leader Sosmed, Leader Marketing, Staff dashboard | PASS | PASS fixture | Login/identitas/angka ringkas production; fixture responsif pada 12 kombinasi per role |
| To-do | PASS render | PASS fixture | CRUD, completion, approval, readback NOT RUN |
| Daily Report dan Team Report | PASS render/filter sampel | NOT RUN actual-data branch | Kirim/simpan/carry-over NOT RUN |
| KPI Scorecard/Target/Validasi | FAIL baseline overflow dan satuan | PASS overflow sintetis lokal; FAIL data issue tetap | Target/realisasi seluruh periode dan save NOT RUN |
| Leaderboard dan Target Mingguan | PASS render | NOT RUN actual-data branch | Arsip, update target, sinkronisasi NOT RUN |
| Request, Tracking, QC | PASS render | NOT RUN actual-data branch | Approval, notifikasi, tracking write NOT RUN |
| Kalender dan Naskah | PASS render | NOT RUN actual-data branch | Save, autosave/readback, publish NOT RUN |
| Social Performance | PASS tab/modal Escape sampel | NOT RUN actual-data branch | Rekonsiliasi Metricool/retention NOT RUN |
| Anggota, Pengaturan, Panduan | PASS render | NOT RUN actual-data branch | Edit akun/preferensi dan persistensi NOT RUN |
| Login dan role guard UI | PASS manual login/guard sampel; FAIL Login Cepat | PASS anonim lokal | RLS deployed dan session race NOT RUN |
| Responsif dan tema | FAIL KPI mobile baseline | PASS 60 fixture combinations lokal | Full actual-data matrix per halaman NOT RUN |
| Modal, tooltip, fokus, keyboard | PASS sampel modal Escape | NOT RUN penuh | Seluruh grafik dan dialog belum disapu |
| Dependency production | FAIL advisory baseline | PASS lokal | CI dan preview deployment harus selesai |

**Total baseline production tetap 18 PASS / 6 FAIL / 18 NOT RUN.** Status branch adalah 77 PASS / 0 FAIL pada browser fixture; temuan B-01 dan B-02 tetap OPEN. Tidak ada penggabungan angka yang akan menampilkan cakupan fixture sebagai pengujian production.

### Paritas dengan dashboard klasik

V3 masih release candidate. To-do dan laporan harian menggunakan mode read-only; editor klasik tetap memegang alur kerja. Target/validasi KPI, target mingguan, request, QC, kalender, naskah, social metric, pengaturan akun, dan beberapa alur persetujuan masih berupa preview, simulasi, atau bergantung pada editor klasik sesuai [matriks baseline](docs/audits/2026-12-02-dashboard-v3-release-qa.md#e-feature-parity-dengan-dashboard-klasik). PR ini hanya mengoreksi label tautan agar tidak menjanjikan pengiriman yang tidak tersedia.

## 5. Security dan data integrity review

- **PASS lokal:** 308 pemeriksaan RLS dalam cluster sementara; 14 rute operational preview menolak anonim pada smoke test; audit dependency production nol advisory; browser harness memblokir request mutation.
- **PASS production read-only terbatas:** Staff tidak dapat membuka rute SPV/Leader; Leader melihat timnya sendiri dan tab tim lain nonaktif. Ini guard UI/rute, bukan bukti RLS deployed.
- **FAIL / OPEN:** target dan satuan Avg Views production tidak konsisten dengan nilai otomatis; Login Cepat production tampak aktif tetapi gagal.
- **NOT RUN:** tindakan direct server terhadap RLS deployed, CRUD/reload/readback, race dua sesi, rekonsiliasi KPI seluruh periode, sumber Metricool independen. Tidak tersedia record uji yang ditetapkan secara eksplisit. Editor `/laporan` klasik sengaja tidak dibuka karena berpotensi menjalankan carry-over.
- **Tidak diubah:** skema database, migrasi, RLS production, autentikasi, rumus KPI, target aktual, environment production, gate write, provider, main branch, deployment production.

## 6. File yang berubah dan commit history

| Commit | File | Tujuan |
|---|---|---|
| `c3c5739` | `src/components/spv3/staff-dashboard.tsx`, `src/lib/staff-insights.ts`, `tests/staff-insights-navigation.test.ts` | CTA, pesan tenggat, insight dan unit regression |
| `3d523cd` | `src/components/spv3/theme.css`, `scripts/verify-preview-release.mjs` | Kontainmen overflow dan matriks browser |
| `766ce55` | `package.json`, `package-lock.json` | Override PostCSS rentan |
| Commit laporan | `FINAL_V3_AUDIT_AND_FIX_REPORT.md` | Bukti, batas, dan keputusan release |

## 7. PR, preview, dan release gate

- **Pull request:** [AssetMrbob/Dashboard #25](https://github.com/AssetMrbob/Dashboard/pull/25), branch `fix/v3-full-system-qa` → `main`.
- **Preview branch:** [Vercel preview](https://creative-dashboard-git-fix-v3-full-system-qa-creative-mrbob.vercel.app). Deployment `dpl_32V1pU9VEVo565MoNS3HrHT28yiZ` untuk commit `57b96f2` berstatus READY; status commit laporan berikutnya tetap perlu diperiksa pada PR.
- **Release blockers:** B-01 (target/satuan KPI), B-02 (konfigurasi Login Cepat), CRUD/readback aman dengan akun dan record uji, RLS deployed, rekonsiliasi data, final parity dan visual ACC owner. Perubahan B-01/B-02 memerlukan persetujuan owner sesuai batas tugas.
- **Rekomendasi:** **NO-GO untuk mengganti dashboard klasik**. Branch layak untuk independent code review setelah CI/preview lulus, dengan dua temuan terbuka dan pengujian production yang belum dapat dijalankan dinyatakan jelas. Jangan merge atau deploy production sebelum gate Phase 14 disetujui.
