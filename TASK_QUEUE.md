# Antrean kerja

Perbarui baris saat subtask berubah status. `HANDOVER.md` mencatat checkpoint terkini; keputusan permanen masuk `DECISIONS.md`. Sebelum mengambil tugas, cocokkan owner, branch, file, dan keadaan Git/worktree.

| ID | Subtask | Status | Owner / branch | File terkait | Acceptance check / langkah berikutnya |
| --- | --- | --- | --- | --- | --- |
| MEM-1 | Audit aturan, dokumen lama, Git dan worktree | Selesai 10 Des 2026 | Codex / `codex/project-memory` | `AGENTS.md`, `CHANGELOG.md`, `docs/redesign/HANDOVER.md`, `docs/design-system/spv-v3.md` | Arsip desain dipertahankan; checkout utama yang kotor dicatat. |
| MEM-2 | Tetapkan protokol memori dan keputusan tetap | Selesai, commit `a589059` | Codex / `codex/project-memory` | `AGENTS.md`, `DECISIONS.md` | `git diff --check` lulus; commit pada feature branch. |
| MEM-3 | Catat status proyek dan antrean tanpa klaim yang belum diverifikasi | Selesai, commit `6028b32` | Codex / `codex/project-memory` | `PROJECT_STATE.md`, `TASK_QUEUE.md`, `HANDOVER.md` | Fakta Git dipisahkan dari status database/deployment yang belum diketahui. |
| MEM-4 | Finalisasi handover operasional dan catat perubahan | Selesai, checkpoint akhir di HEAD | Codex / `codex/project-memory` | `HANDOVER.md`, `CHANGELOG.md`, `TASK_QUEUE.md` | Field handover lengkap; referensi file, diff, dan pola rahasia dicek. |
| COMP-1 | Hubungkan Claude Code dan Antigravity ke aturan utama; wajibkan checkpoint berkala | Selesai, commit `ff3a427` | Codex / `codex/project-memory` | `AGENTS.md`, `CLAUDE.md`, `.agents/rules/project-memory.md`, `HANDOVER.md` | Format adapter mengacu dokumentasi resmi; aturan checkpoint hanya di `AGENTS.md`. |
| COMP-2 | Sinkronkan status/keputusan/riwayat dan validasi dokumen | Selesai; checkpoint akhir di HEAD | Codex / `codex/project-memory` | `PROJECT_STATE.md`, `TASK_QUEUE.md`, `HANDOVER.md`, `DECISIONS.md`, `CHANGELOG.md` | Diff check, pemeriksaan referensi dan rahasia; commit checkpoint akhir. |
| OPS-1 | Rekonsiliasi pekerjaan rebranding dan public booking pada checkout utama | Terbuka, bukan bagian dari tugas ini | Belum ditetapkan / `codex/rebranding` | File aplikasi yang sudah berubah; `supabase/migrations/20261204042048_public_booking_code_access.sql` | Pemilik pekerjaan memeriksa diff/status dan environment sebelum melanjutkan; jangan menimpa perubahan. |
| PLAN-12 | Integrasi Phase 12 sesuai rencana lama | Menunggu scope dan acceptance owner | Belum ditetapkan | `docs/redesign/PHASE-12-INTEGRATION.md` | Tinjau rencana, cek implementasi aktual, pecah menjadi subtask saat diotorisasi. |
| RADAR | Lanjutan TikTok Trend Radar | Menunggu otorisasi provider dan verifikasi kontrak | Belum ditetapkan | `docs/redesign/trend-radar-tiktok-cloud.md` | Cek izin provider, schema/endpoint aktual, dan status migration sebelum implementasi. |
