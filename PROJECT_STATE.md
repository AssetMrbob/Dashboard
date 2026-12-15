# Keadaan proyek

## 15 Desember 2026 — Revisi kualitas Meeting AI dalam branch

`codex/meeting-ai-quality-timeline` (uncommitted, worktree Codex `meeting-ai`, diambil alih Claude Code 15 Des 08.35 WIB) menyiapkan Timeline harian, progres persisten berbasis job checkpoint, pemisahan transkrip raw/koreksi, judul otomatis, konteks anggota, prompt notulen ringkas, export/PDF lengkap dengan PIC/deadline terbaca, dan PDF A4 independen dari tema. Typecheck, lint, 719 unit test, dan build lulus; RLS lokal belum. Migration additive `20261214153000` belum diterapkan di production (terverifikasi) dan wajib diterapkan sebelum deploy. Menunggu visual QC owner; production tetap versi PR #144.

## 14 Desember 2026 — Shortcut izin mikrofon

PR #143 telah merged. Meeting AI menyiapkan bantuan izin sesuai platform, retry pada draft yang sama, dan bridge desktop 1.3.6 untuk membuka pengaturan Mac/Windows secara aman. Izin tidak dapat diaktifkan otomatis oleh situs. Browser dan HP memakai panduan kontekstual. Paket desktop Mac ARM, Mac Intel, dan Windows tersedia di GitHub Release `desktop-v1.3.6`; manifest update menggunakan URL HTTPS dan SHA-256.

## 14 Desember 2026 — Rekaman Meeting AI

PR #141 mengaktifkan izin mikrofon terbatas pada route Meeting AI di website dan handler audio di desktop. Website production READY. Aplikasi desktop Mac lokal 1.3.5 berhasil merekam setelah penyesuaian check Electron untuk tipe media kosong; koreksi akhir dan distribusi aplikasi ke perangkat lain masih berjalan. Tidak ada migration atau perubahan OpenAI.

## 14 Desember 2026 — Upload M4A production

PR #138/#139 merged ke `main`; Vercel Production READY. M4A sintetis terunggah dan diproses menjadi transkrip, analisis, dan action di production. Jalur audio lain menerima format provider langsung atau transcode WAV jika browser dapat mendekode. Smoke menemukan durasi pecahan menyebabkan event usage transkripsi salah berstatus error meski estimasi tetap dihitung budget; perbaikan pembulatan sedang dirilis. Tidak ada migration baru.

## 14 Desember 2026 — Meeting AI visual correction live

Owner menginstruksikan merge revisi visual lalu testing. PR #136 merged ke `main` (`b0677e6`); Vercel Production `dpl_9WL46YzPx3vtGXY3mL58L7VEHEEc` READY. CI/security/preview lulus. Smoke UI akun SPV lokal lulus; akun production QA-only redirect ke QC, sehingga visual/rekam/transkripsi production dengan akun SPV belum terverifikasi. Tidak ada perubahan backend, migration, atau AI. Status checkpoint “menunggu ACC” di bawah adalah riwayat sebelum instruksi merge terbaru.

## 14 Desember 2026 — Meeting AI visual QC rejected

Owner menolak tampilan Meeting AI production dari PR #134/#135. Revisi UI terarah sedang tersedia hanya di branch lokal `codex/meeting-ai-visual-qc` dan local preview port 3001. Center Peek, panel landing, dan action editor telah diperbaiki; typecheck serta browser preview lokal lulus. Belum ada merge/deployment, perubahan backend, atau migration. Tunggu ACC visual owner sebelum release.

**Meeting AI UX released (14 Des 2026):** PR #134 merged ke `main` (`3acbc61`), Vercel Production READY dan alias website aktif. CI/security/Semgrep/Preview lulus; lokal 706 tests, RLS, typecheck, lint, build dan browser SPV baca laporan existing lulus. Database Meeting AI enabled $5/bulan, Deep Insight enabled $3/bulan, cron worker aktif dengan respons 200 idle. Tidak ada migration baru. Smoke audio/transkripsi versi UX dan visual mobile/light/dark production belum dibuktikan; pantau saat owner menggunakan.

**Meeting AI UX (14 Des 2026):** Owner menyelesaikan visual QC production dan meminta penyederhanaan UI khusus Meeting AI. Branch `codex/meeting-ai-ux` menyiapkan halaman awal ringkas, focused recording, pemrosesan otomatis transkrip→analisis, laporan Center Peek, dan review konversi. Owner kemudian meminta merge langsung ke `main` agar versi ini dapat dipakai. Preview lokal di port 3100 tersedia; versi UX belum di-deploy pada checkpoint ini. Typecheck, lint, 706 tes, RLS lokal dan build lulus; browser lokal membuka laporan existing. Visual mobile/light/dark dan rekaman baru belum diverifikasi, jadi pantau setelah rilis.

Dicocokkan 14 Desember 2026 dengan `origin/main` `3acbc61`. Verifikasi keadaan aktual sebelum perubahan berikutnya.

- **Aturan bersama:** `AGENTS.md` adalah sumber aturan tunggal. `CLAUDE.md` mengimpor file itu; `.agents/rules/project-memory.md` merujuk ke file yang sama untuk Antigravity. `HANDOVER.md` adalah checkpoint operasional yang harus dibandingkan dengan kondisi aktual. Riwayat desain ada di `docs/redesign/HANDOVER.md`.
- **Git:** `origin/main` terverifikasi pada `37b0007`; PR #104 (`c473167`) untuk komentar QC sudah masuk sebelum commit itu. Owner menyatakan fitur QC selesai oleh agent lain. Checkpoint lama yang menyebut QC terbuka sudah obsolete. Status migration pada database staging/production belum diperiksa dalam audit dokumentasi ini.
- **Pekerjaan paralel:** Checkout utama `codex/rebranding` dan worktree lain ada. Periksa status dan kepemilikan file aktual sebelum mengedit; keberadaan worktree bukan bukti agent masih aktif.
- **Vercel:** Ignored Build Step `node scripts/vercel-ignore-memory-docs.mjs` tetap memakai allowlist path persis di `DECISIONS.md`; diff yang tidak dapat diverifikasi menjalankan build. Tidak ada deployment manual untuk pekerjaan dokumentasi ini.
- **Scope audit ini:** Hanya aturan dan dokumen memori. Aplikasi, database, migration, KPI, dan UI tidak diubah. Lihat `TASK_QUEUE.md` untuk pekerjaan yang masih terbuka.
- **AI (13 Des 2026):** Deep Insight OpenAI aktif di production sejak `main` `ba3f8eb` (PR #124). Migration `ai_core_usage_cache` diterapkan; `OPENAI_INTERNAL_API_KEY` ada di Production (belum di Preview umum). Uji SPV online lulus; uji online Leader/Staff menunggu login.

- **Meeting AI:** PR #123 merged ke `main` (`2e7c5b0`), production READY dan aktif. Migration additive `20261214011807`/`20261214011814`, private Storage, shared ledger, database gate budget $5/bulan, server-only env, serta Supabase Cron worker telah terpasang. Final CI lulus 702 tests, typecheck, lint, RLS, build, security/Semgrep. Worker production berhasil memproses meeting sintetis privat dengan OpenAI nyata dan mencatat usage. Audio/transkripsi/TUS, konversi dan recovery lulus lokal; smoke UI/audio production serta visual QC owner belum terverifikasi. Deep Insight tetap aktif dan terpisah ($3/bulan).
