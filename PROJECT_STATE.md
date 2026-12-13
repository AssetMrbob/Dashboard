# Keadaan proyek

Dicocokkan 13 Desember 2026 dengan `origin/main` `8ba4793` dan production Vercel `creative-dashboard` deployment READY `dpl_DFN1EQ2cpFJaXKM12qck45UtutHh`. Snapshot ini tidak menggantikan verifikasi Git, database, dan deployment aktual pada sesi berikutnya.

- `AGENTS.md` adalah aturan bersama Codex, Claude Code, Antigravity, dan agent lain; `CLAUDE.md` serta `.agents/rules/project-memory.md` hanya adapter. Otoritas visual adalah **Dynamic Design Authority — Production First**; skill utama UI/UX `premium-ui-ux`. Arsip SPV V3 tetap dokumentasi historis.
- `codex/meeting-ai` adalah worktree terpisah pada `/Users/bayuaji/.codex/worktrees/meeting-ai/Dashboard`; checkout utama `codex/rebranding` memiliki perubahan lain dan tidak disentuh. Aturan desain pada `4057509`; fitur pada `d5b5d79` dan `ffbf444`.
- Meeting AI belum dirilis. Migration `20261213073526_meeting_ai.sql` lulus suite RLS Postgres lokal dan belum ada dalam riwayat production. Tidak ada staging Meeting AI yang diterapkan.
- Kode telah lulus typecheck, lint terarah, dua schema tests, local RLS suite, dan production build. PR draft #123 terbuka; preview Vercel READY tetapi fitur live belum dapat diuji tanpa migration/env. Tidak ada browser QC atau live OpenAI test. Seluruh pemeriksaan PR lulus. Inventaris Vercel belum memiliki internal OpenAI key, service role key, serta budget Meeting AI.
- Pekerjaan terbuka dan batasan rinci ada di `TASK_QUEUE.md`, `HANDOVER.md`, dan `docs/meeting-ai/README.md`. Jangan menganggap checkpoint ini sebagai readiness production.
