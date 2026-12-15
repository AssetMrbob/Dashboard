# Antrean kerja aktif

## Meeting AI quality & daily timeline — 15 Desember 2026

Owner: Claude Code (alih dari Codex), branch `codex/meeting-ai-quality-timeline`, uncommitted. Selesai: typecheck, lint, 719 unit test, build (15 Des). Terbuka: (1) owner jalankan local preview port 3100 dan visual QC report, rekam, progres, mobile, light/dark, PDF; (2) commit di Mac; (3) `npm run test:rls`; (4) migration `20261214153000` ke production **sebelum** deploy; (5) PR/CI, merge, satu deploy, smoke 1 audio pendek. Jangan menebak nama PIC ambigu.

## Shortcut izin mikrofon — 14 Desember 2026

PR #143 merged dan paket desktop 1.3.6 tersedia di GitHub Release untuk Mac ARM, Mac Intel, dan Windows. Selesaikan deployment manifest pembaruan, verifikasi URL dan SHA-256 production, serta uji shortcut dari aplikasi Mac lokal. Perangkat desktop lama tetap memakai panduan manual sampai diperbarui.

## Update izin mikrofon — 14 Desember 2026

Rekaman production di desktop Mac lokal berhasil setelah PR #141 dan koreksi handler Electron. Selesaikan PR koreksi akhir, lalu distribusi paket desktop 1.3.5 ke perangkat lain melalui kanal rilis yang dapat menangani file >100 MB; konektor Drive tidak dapat mengunggah paket 112 MB. Website production sudah aktif.

## Update upload audio — 14 Desember 2026

PR #138/#139 memperbaiki upload M4A dan worker; smoke M4A production mencapai transkrip, analisis, dan action. Koreksi usage untuk durasi pecahan sedang dirilis. Setelah itu pantau upload audio lain dan visual QC owner; jangan mengulang migration.

## Riwayat koreksi visual QC Meeting AI sebelum rilis — 14 Desember 2026

`MEET-AI-UX` dibuka kembali setelah owner menolak visual production PR #134/#135. Revisi terarah ada di branch lokal `codex/meeting-ai-visual-qc`; preview `http://localhost:3001/preview-dashboard/meeting-ai` menunggu ACC visual. Jangan merge/deploy sampai ACC; production masih versi PR #134. Baris status lama di bawah adalah riwayat release sebelumnya.

Cocokkan setiap baris dengan `origin/main`, worktree, dan keadaan environment sebelum melanjutkan. Pekerjaan selesai/obsolete tidak menjadi instruksi kerja; riwayatnya ada di `CHANGELOG.md`.

| ID | Subtask | Status | Owner / branch | File terkait | Langkah berikutnya / acceptance |
| --- | --- | --- | --- | --- | --- |
| MEET-AI-UX | Koreksi visual Meeting AI setelah QC ditolak | PR #136 merged; production READY; test owner berjalan | Codex / `main` | `src/app/preview-dashboard/meeting-ai/workspace.tsx`, dokumentasi | CI dan UI smoke lokal SPV lulus. Owner uji visual production dengan akun SPV; sesi QA-only yang tersedia redirect ke QC. Audio/transkripsi production pada revisi ini belum diuji ulang. Jangan ulang migration. |
| MEET-AI | Meeting Intelligence & Execution System | Production aktif; PR #123 merged | Codex / `main` | `docs/meeting-ai/`, `src/lib/meeting-ai/`, `src/lib/ai/*` | Migration, CI, server env, cron, dan analisis OpenAI production lulus. Uji audio/transkripsi, Ask AI, konversi, recovery pada sesi SPV production serta visual QC owner masih perlu bukti; akun `qa_only` diarahkan ke QC. Jika gagal, nonaktifkan gate database dan cron tanpa mengganggu Deep Insight. |
| OPS-1 | Rekonsiliasi rebranding dan public booking | Terbuka; kepemilikan checkout utama | Agent `codex/rebranding` | Perubahan checkout utama | Pemilik pekerjaan memeriksa Git dan environment sebelum melanjutkan; jangan ambil alih. |
| PLAN-12 | Integrasi Phase 12 | Menunggu scope owner | Belum ditetapkan | `docs/redesign/PHASE-12-INTEGRATION.md` | Bandingkan rencana dengan implementasi aktual saat diotorisasi. |
| AI-1 | Deep Insight OpenAI + layanan AI terpusat | Rilis production (PR #124); uji SPV online lulus | Claude Code / `main` | `src/lib/ai/*`, migration `20261213083540_ai_core_usage_cache.sql`, `docs/ai/README.md` | Jangan ulang migration atau mengganti kode AI-1. Uji online Leader/Staff masih menunggu akses akun owner; Meeting AI mengintegrasikan layanan ini. |
| RADAR | Lanjutan TikTok Trend Radar | Menunggu otorisasi provider | Belum ditetapkan | `docs/redesign/trend-radar-tiktok-cloud.md` | Verifikasi kontrak dan status migration saat diotorisasi. |

QC-2/QC-3/QC-4 pada checkpoint lama **obsolete**: owner menyatakan fitur komentar QC selesai oleh agent lain; PR #104 (`c473167`) sudah masuk `main`. Jangan mengimplementasikan atau menguji ulang hanya berdasarkan antrean lama. MEM-REC selesai melalui PR #106 (`b63bff4`). Riwayat MEM/COMP/INT/VERCEL terdahulu ada di `CHANGELOG.md`.
