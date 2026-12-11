# Antrean kerja aktif

Cocokkan setiap baris dengan `origin/main`, worktree, dan keadaan environment sebelum melanjutkan. Pekerjaan selesai/obsolete tidak menjadi instruksi kerja; riwayatnya ada di `CHANGELOG.md`.

| ID | Subtask | Status | Owner / branch | File terkait | Langkah berikutnya / acceptance |
| --- | --- | --- | --- | --- | --- |
| MEM-REC | Rekonsiliasi aturan lintas agent dan checkpoint | Dalam proses | Codex / `codex/project-memory-reconcile` | Delapan dokumen memori/adapter | Pastikan aturan tunggal, QC lama ditutup, diff hanya dokumen; integrasikan ke `main`. |
| OPS-1 | Rekonsiliasi rebranding dan public booking | Terbuka; kepemilikan checkout utama | Agent `codex/rebranding` | Perubahan checkout utama | Pemilik pekerjaan memeriksa Git dan environment sebelum melanjutkan; jangan ambil alih. |
| PLAN-12 | Integrasi Phase 12 | Menunggu scope owner | Belum ditetapkan | `docs/redesign/PHASE-12-INTEGRATION.md` | Bandingkan rencana dengan implementasi aktual saat diotorisasi. |
| RADAR | Lanjutan TikTok Trend Radar | Menunggu otorisasi provider | Belum ditetapkan | `docs/redesign/trend-radar-tiktok-cloud.md` | Verifikasi kontrak dan status migration saat diotorisasi. |

QC-2/QC-3/QC-4 pada checkpoint lama **obsolete**: owner menyatakan fitur komentar QC selesai oleh agent lain; PR #104 (`c473167`) sudah masuk `main`. Jangan mengimplementasikan atau menguji ulang hanya berdasarkan antrean lama. MEM/COMP/INT/VERCEL terdahulu selesai dan disimpan di `CHANGELOG.md`.
