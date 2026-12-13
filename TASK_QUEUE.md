# Antrean kerja aktif

Cocokkan setiap baris dengan `origin/main`, worktree, dan keadaan environment sebelum melanjutkan. Pekerjaan selesai/obsolete tidak menjadi instruksi kerja; riwayatnya ada di `CHANGELOG.md`.

| ID | Subtask | Status | Owner / branch | File terkait | Langkah berikutnya / acceptance |
| --- | --- | --- | --- | --- | --- |
| OPS-1 | Rekonsiliasi rebranding dan public booking | Terbuka; kepemilikan checkout utama | Agent `codex/rebranding` | Perubahan checkout utama | Pemilik pekerjaan memeriksa Git dan environment sebelum melanjutkan; jangan ambil alih. |
| PLAN-12 | Integrasi Phase 12 | Menunggu scope owner | Belum ditetapkan | `docs/redesign/PHASE-12-INTEGRATION.md` | Bandingkan rencana dengan implementasi aktual saat diotorisasi. |
| AI-1 | OpenAI production integration: Deep Insight online + layanan AI terpusat | Kode & docs siap di PR; migration production sudah diterapkan; key Production terpasang; menunggu key Preview, uji online, ACC final owner | Claude Code / `claude/openai-deep-insight-prod` | `src/lib/ai/*`, `src/app/preview-dashboard/social-v3/{page,preview,deep-insight-action}`, `src/components/spv3/deep-insight-page.tsx`, `src/app/preview-dashboard/ai-usage/*`, migration `20261213083540_ai_core_usage_cache.sql`, `docs/ai/README.md` | Terapkan migration, pasang `OPENAI_INTERNAL_API_KEY` (Production+Preview), uji SPV/Leader Sosmed/Leader Marketing/Staff di preview, ACC owner, merge, verifikasi production. Tidak menyentuh file Meeting AI (PR #123). |
| RADAR | Lanjutan TikTok Trend Radar | Menunggu otorisasi provider | Belum ditetapkan | `docs/redesign/trend-radar-tiktok-cloud.md` | Verifikasi kontrak dan status migration saat diotorisasi. |

QC-2/QC-3/QC-4 pada checkpoint lama **obsolete**: owner menyatakan fitur komentar QC selesai oleh agent lain; PR #104 (`c473167`) sudah masuk `main`. Jangan mengimplementasikan atau menguji ulang hanya berdasarkan antrean lama. MEM-REC selesai melalui PR #106 (`b63bff4`). Riwayat MEM/COMP/INT/VERCEL terdahulu ada di `CHANGELOG.md`.
