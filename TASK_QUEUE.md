# Antrean kerja aktif

- [ ] KPI likes TikTok total akun — Claude / `claude/likes-tiktok-akun`: kode dan tes selesai; sisa ACC migration `20261224010000`, isi data 35 hari, merge, smoke akun Mario.

- [ ] QC pending withdrawal role scope — ChatGPT / `chatgpt/qc-delete-role-scope`: prior #176 live; owner authorized Leader same-team/SPV all teams; role CI and migration pending.

## KPI output, request, dan bukti — 16 Desember 2026

Claude / `claude/kpi-output-bukti`: kode dan tes selesai. Sisa: merge owner, migration `20261222031200` sudah diterapkan 22 Des; sisa smoke akun Zakki dan satu leader.


## Global realtime — 15 Desember 2026

ChatGPT / `chatgpt/realtime-migration-verification`: PR #168 merged; production DB migration `20261215085910` applied and verified. CI/build and authenticated multi-user/multi-tab acceptance remain open; follow-up aligns migration history and adds SQL regression. Do not reapply migration.



- **Creative AI** — agent Claude, PR #167; rilis production 15 Des (#167, #169, konteks memory); tersisa smoke akun Leader/Staff dan visual QC owner.

## AI Control Center chart cleanup — 15 Desember 2026

ChatGPT / `chatgpt/ai-remove-chart-summary`: remove four-metric strip below daily chart; preserve standalone activity breakdown and details. CI and visual smoke pending. No migration.

## Content Calendar bulk reschedule — 15 Desember 2026

ChatGPT / `chatgpt/content-calendar-bulk-drag`: source calendar, helper, atomic SQL candidate, unit/RLS tests. Acceptance: CI, actual desktop drag, month boundary, undo and rollback, mobile select/date input, permissions; migration not applied and production release pending. No redesign.


## AI usage reliability — 15 Desember 2026

ChatGPT / `chatgpt/ai-usage-reliability`: production credit migration applied and verified; follow-up persistent official snapshot/cooldown, manual save without cost baseline, CI and migration pending. No data deletion. Confirm Billing balance again after provider sync.

## AI credit & layout — 15 Desember 2026

ChatGPT / `chatgpt/ai-control-center-credit`: chart biaya aktual, saldo manual terpusat dan estimasi pengurangan biaya. Acceptance: CI, additive migration/RLS, owner visual QC dan cek Billing. Belum rilis.

## AI Control Center compact — 15 Desember 2026

Owner: ChatGPT / `chatgpt/ai-control-center-simple`. Basis #151 live. Implementasi summary-first, detail collapse, status limit internal, cache 15 menit dan refresh SPV. Acceptance: CI, visual desktop/mobile, validasi actual vs Billing dan cache. Tidak ada migration. Belum rilis.

## AI Control Center — 15 Desember 2026

Owner: ChatGPT / `chatgpt/ai-control-center-live`. Implementasi biaya/usage OpenAI aktual dan menu SPV; acceptance: CI, visual QC, SPV-only, key production, biaya cocok dengan provider, saldo melalui Billing. Tidak ada migration. Belum rilis.

## Meeting AI home alignment — 15 Desember 2026

Owner: ChatGPT / `chatgpt/meeting-ai-home-refinement`. Basis PR #149 merged. Panel dan riwayat satu lebar; draf collapse, toast sementara, metadata compact. Acceptance: CI, visual desktop/mobile, data draf tetap dapat dibuka. Tidak ada migration. Belum rilis saat checkpoint.

## Meeting AI focused processing & natural language — 15 Desember 2026

Owner: ChatGPT / `chatgpt/meeting-ai-focused-progress`. Implementasi terarah UI processing dan prompt bahasa dari production #148. File: workspace.tsx, openai.ts. Acceptance: ring turquoise, tidak ada report lama saat processing, progress dari checkpoint, retry/error tetap, AI ringkas dan tidak mengarang, CI lulus, satu release. Tidak ada migration. QC visual dan hasil bahasa live belum diverifikasi.

## Meeting AI final UX & functional polish — 15 Desember 2026

Owner: Claude Code. PR #147 live. Revisi polish (PIC persisten end-to-end, dialog Convert ringkas, Select/Combobox dashboard, spacing timeline, bahasa AI, tombol Perbarui laporan) uncommitted di worktree `meeting-ai`. Selesai: tsc, lint, 725 test, build. Terbuka: visual QC lokal → ACC → satu PR/deploy → Perbarui laporan meeting `45a6ae35` di production tanpa konversi. Tidak ada migration.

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
