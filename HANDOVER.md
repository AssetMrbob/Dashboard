# Handover operasional terkini

- **Diperbarui:** 11 Desember 2026, 08:37 WIB
- **Agent terakhir:** Codex
- **Tujuan:** Konfigurasi Ignored Build Step Vercel dengan allowlist dokumen memori yang fail open, lalu integrasikan aturan/dokumentasi ke GitHub `main` tanpa menimpa pekerjaan agent lain.
- **Branch aktif:** `codex/project-memory-integration` (worktree `/Users/bayuaji/.codex/worktrees/project-memory-integration/Dashboard`); target `main`.
- **Commit terakhir:** HEAD pada branch aktif; ambil SHA aktual dengan `git log -1 --format='%h %s'`. Basis integrasi `origin/main` saat checkpoint: `428fa572` (PR script #95).

## Progress aktual

- **Subtask selesai:** MEM-1 sampai MEM-4 dan COMP-1/COMP-2 pada branch sumber; INT-1 memindahkan enam commit dokumentasi ke branch dari `main`; INT-2 memeriksa scope/referensi; VERCEL-1 merancang dan menguji allowlist sebagai script repository.
- **Subtask belum selesai:** INT-3 publikasi GitHub dan integrasi dokumen ke `main`. OPS-1, PLAN-12, dan RADAR tetap terpisah.
- **Perubahan kode:** Script build guard `scripts/vercel-ignore-memory-docs.mjs` ditambahkan; bukan kode aplikasi. Diff lainnya hanya delapan file aturan/dokumentasi. Perubahan script sendiri berada di luar allowlist dan harus menghasilkan build.
- **File yang sedang dikerjakan:** `scripts/vercel-ignore-memory-docs.mjs`, `DECISIONS.md`, `TASK_QUEUE.md`, `HANDOVER.md`; file aplikasi tidak disentuh.
- **Koordinasi agent:** Checkout utama `codex/rebranding` memiliki perubahan aplikasi yang belum di-commit; jangan mengambil alih file tersebut. Worktree `codex/qa-tester` tercatat; worktree `claude/detail-grafik` tercatat tetapi path-nya tidak dapat diakses. Aktivitas agent tidak dapat dipastikan dari Git saja.

## Database, pengujian, dan deployment

- **Perubahan database:** Tidak ada dalam pekerjaan dokumentasi ini.
- **Migration diterapkan / environment:** Tidak ada migration yang dijalankan di branch ini. Status migration pada staging/production **belum diverifikasi langsung**. SQL public booking pada checkout utama masih untracked saat audit; jangan menerapkannya tanpa mengecek riwayat environment tujuan.
- **Hasil pengujian:** Enam cherry-pick tanpa konflik; referensi/impor/frontmatter/diff check/pola rahasia lulus. Script versi repository lulus 11 fixture Git: dokumen saja exit 0; aplikasi saja, campuran, migration, dependency, konfigurasi, perubahan script, beberapa commit campuran, SHA hilang/tidak ada, dan rename source→dokumen exit 1. PR #95: keamanan dan Semgrep lulus, preview/production Vercel READY. Guard dengan `VERCEL_GIT_PREVIOUS_SHA=428fa572` pada branch dokumentasi exit 0. Tes aplikasi lokal/build/visual tidak dijalankan.
- **Error atau blocker:** Perintah inline ditolak API Vercel karena batas 256 karakter; diganti dengan script repository. CI PR #95 gagal dua kali saat fixture RLS memuat `20261210072122_script_mentions.sql`: fungsi `public.can_access_content(text)` tidak ditemukan. Migration itu tidak diubah oleh PR. Owner melarang penonaktifan auto-deploy global.
- **Risiko belum diselesaikan:** Pada branch tanpa deployment sukses sebelumnya atau shallow clone yang tidak memuat SHA basis, aturan akan membiarkan build berjalan sesuai fail open. Pemuatan aturan dalam sesi nyata Claude Code/Antigravity belum diuji; status database tidak diverifikasi.
- **Status deployment:** Preview dan production commit script `428fa572` READY; build ini diperlukan karena script di luar allowlist. Belum ada deployment dari perubahan dokumentasi murni.

## Langkah berikutnya

1. Cek ulang HEAD `main`, push branch dokumentasi yang diff-nya hanya delapan file, dan integrasikan via PR. Auto-deploy tetap aktif dengan Ignored Build Step.
2. Baca commit/file di GitHub; verifikasi build production dokumentasi dilewati dan catat SHA final.

**Tindakan yang tidak boleh diulang:** Jangan ulang audit seluruh fase desain atau menerapkan migration berdasarkan arsip. Jangan menyalin aturan `AGENTS.md` ke adapter, menimpa perubahan `codex/rebranding`, mengulang subtask MEM-1 sampai MEM-4/COMP-1/COMP-2, memakai `git reset --hard`/force push, mengubah formula KPI, atau deploy production untuk checkpoint dokumentasi.
