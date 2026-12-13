# Keadaan proyek

Dicocokkan dengan `origin/main` pada **13 Desember 2026**. Status ini adalah snapshot, bukan pengganti pemeriksaan Git dan environment saat melanjutkan.

- **Aturan bersama:** `AGENTS.md` adalah sumber aturan tunggal. `CLAUDE.md` mengimpor file itu; `.agents/rules/project-memory.md` merujuk ke file yang sama untuk Antigravity. `HANDOVER.md` adalah checkpoint operasional yang harus dibandingkan dengan kondisi aktual. Riwayat desain ada di `docs/redesign/HANDOVER.md`. Otoritas desain terbaru bersifat production first menurut `AGENTS.md`; deployment aktif saat audit Meeting AI adalah commit `8ba4793`.
- **Git:** `origin/main` terverifikasi pada `37b0007`; PR #104 (`c473167`) untuk komentar QC sudah masuk sebelum commit itu. Owner menyatakan fitur QC selesai oleh agent lain. Checkpoint lama yang menyebut QC terbuka sudah obsolete. Status migration pada database staging/production belum diperiksa dalam audit dokumentasi ini.
- **Pekerjaan paralel:** Checkout utama `codex/rebranding` dan worktree lain ada. Periksa status dan kepemilikan file aktual sebelum mengedit; keberadaan worktree bukan bukti agent masih aktif.
- **Vercel:** Ignored Build Step `node scripts/vercel-ignore-memory-docs.mjs` tetap memakai allowlist path persis di `DECISIONS.md`; diff yang tidak dapat diverifikasi menjalankan build. Tidak ada deployment manual untuk pekerjaan dokumentasi ini.
- **Scope audit ini:** Hanya aturan dan dokumen memori. Aplikasi, database, migration, KPI, dan UI tidak diubah. Lihat `TASK_QUEUE.md` untuk pekerjaan yang masih terbuka.
