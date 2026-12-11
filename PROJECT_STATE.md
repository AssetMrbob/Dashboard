# Keadaan proyek

Terakhir dicocokkan dengan Git lokal: **11 Desember 2026, 06:20 WIB**. Dokumen ini menggambarkan keadaan yang terverifikasi saat audit, bukan jaminan status semua environment. Periksa ulang `HANDOVER.md` dan Git saat melanjutkan.

## Sumber kebenaran

- Aturan kerja dan proteksi: `AGENTS.md`; desain yang disetujui: implementasi SPV V3 dan `docs/design-system/spv-v3.md` sesuai hierarki di `AGENTS.md`.
- Codex membaca `AGENTS.md`; `CLAUDE.md` mengimpornya untuk Claude Code; `.agents/rules/project-memory.md` adalah aturan workspace Antigravity yang merujuk ke file yang sama. Adapter tidak menyimpan salinan aturan. Pemuatan dalam sesi nyata masing-masing agent belum diuji.
- Status operasional terbaru: `HANDOVER.md`; antrean: `TASK_QUEUE.md`; keputusan tetap: `DECISIONS.md`; perubahan historis: `CHANGELOG.md`.
- `docs/redesign/HANDOVER.md` berisi riwayat fase desain sampai Phase 11D. Beberapa status tes dan branch di sana bersifat historis; jangan menganggapnya keadaan checkout saat ini. `docs/redesign/PHASE-12-INTEGRATION.md` adalah rencana, bukan implementasi yang sudah selesai.

## Git dan pekerjaan paralel

- `origin/main` saat audit integrasi berada pada `4fad993` (`fix(qc): reopen latest review on every notification click`, 10 Desember 2026). Branch `codex/project-memory-integration` dibuat dari commit ini; enam commit dokumentasi `codex/project-memory` di-cherry-pick. Diff terhadap `origin/main` hanya delapan file aturan/dokumentasi. Periksa ulang HEAD remote sebelum integrasi agar perubahan agent lain tidak tertimpa.
- Checkout utama `codex/rebranding` masih memiliki banyak perubahan aplikasi tracked dan file untracked, termasuk SQL migration `supabase/migrations/20261204042048_public_booking_code_access.sql`; semuanya tidak disentuh. Worktree lain yang tercatat: `codex/qa-tester` dan `claude/detail-grafik`; path worktree Claude tidak dapat diakses saat audit. Keberadaan worktree bukan bukti agent sedang aktif.
- Integrasi ke GitHub `main` dan status Vercel dicatat pada `HANDOVER.md`; jangan mengasumsikan branch lokal otomatis tersedia di GitHub.

## Aplikasi, database, dan verifikasi

- Fitur aplikasi, rumus KPI, skema/RLS/autentikasi Supabase, dan UI tidak diubah dalam branch dokumentasi ini.
- Riwayat lama dalam `CHANGELOG.md` menyebut migration production tertentu, tetapi status migration pada database/environment **belum diverifikasi langsung** dalam audit ini. SQL untracked pada checkout utama **tidak boleh dianggap diterapkan**. Sebelum tindakan database, periksa riwayat migration environment tujuan.
- Tidak ada deployment manual dari pekerjaan dokumentasi ini. Project Vercel `creative-dashboard` terhubung ke repository GitHub yang sama. Ignored Build Step `node scripts/vercel-ignore-memory-docs.mjs` telah diterima sebagai setting; script dipublikasikan melalui PR #95 dan preview build sedang berjalan karena perubahan script berada di luar allowlist. Periksa hasil PR dan deployment sebelum integrasi dokumentasi.
- Verifikasi pada branch ini dibatasi pada konsistensi Markdown, `git diff --check`, status Git, dan pemeriksaan tidak adanya rahasia pada dokumen baru/terubah. Typecheck, tes aplikasi, build, runtime smoke, dan visual QC tidak dijalankan karena tidak ada perubahan aplikasi.

## Pekerjaan terbuka

Lihat `TASK_QUEUE.md` untuk status, kepemilikan, dan acceptance check. Phase 12 dan Trend Radar hanya boleh dimulai dengan scope/otorisasi terkait; jangan menyimpulkan bahwa isi arsip desain otomatis siap dirilis.
