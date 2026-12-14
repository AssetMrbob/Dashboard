# Antrean kerja aktif

Cocokkan setiap baris dengan `origin/main`, worktree, dan keadaan environment sebelum melanjutkan. Pekerjaan selesai/obsolete tidak menjadi instruksi kerja; riwayatnya ada di `CHANGELOG.md`.

| ID | Subtask | Status | Owner / branch | File terkait | Langkah berikutnya / acceptance |
| --- | --- | --- | --- | --- | --- |
| MEET-AI | Meeting Intelligence & Execution System | ACC owner untuk production tanpa staging cloud; PR #123 masih draft | Codex / `codex/meeting-ai` | `docs/meeting-ai/`, `src/lib/meeting-ai/`, `src/lib/ai/*`, migration baru | Integrasi AI core, local RLS, 688 tests, typecheck/build selesai. Migration additive production, service-role key, CI/security terverifikasi; owner melewati konfirmasi backup. Selesaikan CI versi file final, merge PR, deploy nonaktif, worker/aktivasi, dan smoke test QA nyata. Nonaktifkan fitur jika gagal. |
| OPS-1 | Rekonsiliasi rebranding dan public booking | Terbuka; kepemilikan checkout utama | Agent `codex/rebranding` | Perubahan checkout utama | Pemilik pekerjaan memeriksa Git dan environment sebelum melanjutkan; jangan ambil alih. |
| PLAN-12 | Integrasi Phase 12 | Menunggu scope owner | Belum ditetapkan | `docs/redesign/PHASE-12-INTEGRATION.md` | Bandingkan rencana dengan implementasi aktual saat diotorisasi. |
| AI-1 | Deep Insight OpenAI + layanan AI terpusat | Rilis production (PR #124); uji SPV online lulus | Claude Code / `main` | `src/lib/ai/*`, migration `20261213083540_ai_core_usage_cache.sql`, `docs/ai/README.md` | Jangan ulang migration atau mengganti kode AI-1. Uji online Leader/Staff masih menunggu akses akun owner; Meeting AI mengintegrasikan layanan ini. |
| RADAR | Lanjutan TikTok Trend Radar | Menunggu otorisasi provider | Belum ditetapkan | `docs/redesign/trend-radar-tiktok-cloud.md` | Verifikasi kontrak dan status migration saat diotorisasi. |

QC-2/QC-3/QC-4 pada checkpoint lama **obsolete**: owner menyatakan fitur komentar QC selesai oleh agent lain; PR #104 (`c473167`) sudah masuk `main`. Jangan mengimplementasikan atau menguji ulang hanya berdasarkan antrean lama. MEM-REC selesai melalui PR #106 (`b63bff4`). Riwayat MEM/COMP/INT/VERCEL terdahulu ada di `CHANGELOG.md`.
