# Antrean kerja aktif

Cocokkan setiap baris dengan `origin/main`, worktree, dan keadaan environment sebelum melanjutkan. Pekerjaan selesai/obsolete tidak menjadi instruksi kerja; riwayatnya ada di `CHANGELOG.md`.

| ID | Subtask | Status | Owner / branch | File terkait | Langkah berikutnya / acceptance |
| --- | --- | --- | --- | --- | --- |
| MEET-AI | Implementasi Meeting Intelligence & Execution System | Berjalan; checkpoint aturan desain selesai | Codex / `codex/meeting-ai` | `docs/meeting-ai/`, `src/app/(app)/meeting-ai/`, `src/lib/meeting-ai/`, migration baru | Bangun dan verifikasi fitur end-to-end; jangan mengubah pekerjaan OPS-1. |
| OPS-1 | Rekonsiliasi rebranding dan public booking | Terbuka; kepemilikan checkout utama | Agent `codex/rebranding` | Perubahan checkout utama | Pemilik pekerjaan memeriksa Git dan environment sebelum melanjutkan; jangan ambil alih. |
| PLAN-12 | Integrasi Phase 12 | Menunggu scope owner | Belum ditetapkan | `docs/redesign/PHASE-12-INTEGRATION.md` | Bandingkan rencana dengan implementasi aktual saat diotorisasi. |
| RADAR | Lanjutan TikTok Trend Radar | Menunggu otorisasi provider | Belum ditetapkan | `docs/redesign/trend-radar-tiktok-cloud.md` | Verifikasi kontrak dan status migration saat diotorisasi. |

QC-2/QC-3/QC-4 pada checkpoint lama **obsolete**: owner menyatakan fitur komentar QC selesai oleh agent lain; PR #104 (`c473167`) sudah masuk `main`. Jangan mengimplementasikan atau menguji ulang hanya berdasarkan antrean lama. MEM-REC selesai melalui PR #106 (`b63bff4`). Riwayat MEM/COMP/INT/VERCEL terdahulu ada di `CHANGELOG.md`.
