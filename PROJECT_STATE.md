# Keadaan proyek

Dicocokkan 14 Desember 2026 dengan `origin/main` `38af6d3`. Snapshot harus diverifikasi lagi sebelum migration dan deployment.

- **Aturan bersama:** `AGENTS.md` adalah sumber aturan tunggal. `CLAUDE.md` mengimpor file itu; `.agents/rules/project-memory.md` merujuk ke file yang sama untuk Antigravity. `HANDOVER.md` adalah checkpoint operasional yang harus dibandingkan dengan kondisi aktual. Riwayat desain ada di `docs/redesign/HANDOVER.md`.
- **Git:** `origin/main` terverifikasi pada `37b0007`; PR #104 (`c473167`) untuk komentar QC sudah masuk sebelum commit itu. Owner menyatakan fitur QC selesai oleh agent lain. Checkpoint lama yang menyebut QC terbuka sudah obsolete. Status migration pada database staging/production belum diperiksa dalam audit dokumentasi ini.
- **Pekerjaan paralel:** Checkout utama `codex/rebranding` dan worktree lain ada. Periksa status dan kepemilikan file aktual sebelum mengedit; keberadaan worktree bukan bukti agent masih aktif.
- **Vercel:** Ignored Build Step `node scripts/vercel-ignore-memory-docs.mjs` tetap memakai allowlist path persis di `DECISIONS.md`; diff yang tidak dapat diverifikasi menjalankan build. Tidak ada deployment manual untuk pekerjaan dokumentasi ini.
- **Scope audit ini:** Hanya aturan dan dokumen memori. Aplikasi, database, migration, KPI, dan UI tidak diubah. Lihat `TASK_QUEUE.md` untuk pekerjaan yang masih terbuka.
- **AI (13 Des 2026):** Deep Insight OpenAI aktif di production sejak `main` `ba3f8eb` (PR #124). Migration `ai_core_usage_cache` diterapkan; `OPENAI_INTERNAL_API_KEY` ada di Production (belum di Preview umum). Uji SPV online lulus; uji online Leader/Staff menunggu login.

- **Meeting AI:** owner memberi ACC rilis production tanpa staging cloud. Branch `codex/meeting-ai` sudah tersinkron dengan `origin/main` `38af6d3`; PR #123 tetap terbuka. Kode Meeting AI lulus E2E Supabase lokal, OpenAI, TUS, RLS, konversi, recovery, 688 unit tests, local RLS suite, typecheck, dan build setelah integrasi AI core. Migration Meeting AI belum diterapkan production. Deep Insight production dan migration `ai_core_usage_cache` sudah aktif; Meeting AI kini memakai ledger `ai_*` dan transport OpenAI yang sama, tanpa mengubah perilaku Deep Insight. Vercel Production memiliki budget=5 serta feature/background flag=0; service-role key dan backup masih perlu diverifikasi sebelum release.
