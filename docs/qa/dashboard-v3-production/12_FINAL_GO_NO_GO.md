# Final decision (update 3 Des 2026 23:2x WIB): CONDITIONAL GO, fungsional dan keamanan

## Update pasca-merge PR #32/#33 (prod `2939409`)
**Lolos di production (browser, tanpa data QA tersisa):** REV-001 (redirect halaman terlarang: Leader, Staff), REV-002 (kalender grid di lebar mobile), REV-003 (semua konfirmasi, dropdown, tanggal in-app), REV-004 (kelola metrik, editor konten format/hapus), REV-005/006 (project lintas tim multi-PIC, tugas mingguan, arsip, filter deadline), B008 (anon tanpa SELECT pada view, hanya RPC by token). Migration production = repo (35 versi).

**Security advisor (3 Des 23:12 WIB):** `security_definer_view` pada `marketing_request_tracking` dan `track_marketing_request` bisa dieksekusi anon: disengaja (B008, lookup by token). 35 fungsi SECURITY DEFINER dapat dieksekusi `authenticated`: fungsi sensitif diperiksa di dalam (`admin_guard()`, `can_manage_team`, `can_manage_marketing_requests`, cek profil aktif); tidak ada temuan celah. Empat tabel RLS tanpa policy (`booking_private.slots`, `content_todo_history`, `creative_push_devices`, `creative_push_jobs`): deny-all untuk klien, diakses lewat service role. **Leaked password protection nonaktif karena butuh paket Pro: risiko diterima owner**.

**Syarat tersisa sebelum GO penuh:**
1. ~~Aktifkan leaked password protection di Supabase Auth.~~ Tidak tersedia di paket saat ini (butuh Pro). **Risiko diterima owner (3 Des 2026).** Mitigasi: password minimal 8 karakter (sudah ada di `admin_set_password`), password dibuat/diganti admin; pertimbangkan naikkan paket atau aturan password lebih ketat sebelum buka pendaftaran publik.
2. B009 (tema gelap tidak persisten): perbaikan ada di working tree (`app-shell.tsx`), belum diuji; jalankan `npm run typecheck && npm test && npm run build`, lalu commit.
3. QA visual/responsif ditunda atas permintaan owner (redesign dikerjakan 4 Des); wajib diulang setelah redesign.
4. Tinjau akun anggota dan sisa item owner (lihat daftar lama di bawah).

---
## Keputusan sebelumnya (historis)


Produksi: `e3c97b2` (PR #31), Vercel `dpl_418HFDazNx6nnJBM5TogKezMvPnt` READY. Tidak ada perubahan kode produksi pada sesi QC ini; hanya dokumen.

**Lolos (production, data QA dihapus by ID; baseline utuh):** B001, B003, B004, B005, B006, B007 terverifikasi. CRUD dan persistensi: KPI validasi (SPV), Kalender/Script, QC (ajukan oleh SPV, ACC oleh Leader), Booking, Project dan To-do (Leader tim sendiri, SPV semua). RLS lintas role (Staff, Leader, anon) tanpa kebocoran atau tulis lintas tim; upload terisolasi per folder; push notification nyata terkirim.

**Syarat sebelum GO penuh:**
1. Putuskan B008: view `marketing_request_tracking` terbuka untuk anon (125 baris judul+PIC). **SELESAI 3 Des 23:00 WIB:** migrasi dan kode live (prod `2939409`); anon tidak bisa SELECT view, hanya RPC by token.
2. Aktifkan leaked password protection di Supabase Auth.
3. Salin draft `v4_notification_archive` dan `v4_web_push` ke `supabase/migrations/` agar repo = produksi. **SELESAI:** ke-35 versi migration di Supabase production sama dengan nama file di repo (dicek 3 Des 23:00 WIB).
4. Tinjau akun anggota, penugasan lintas divisi (REV-005), dan parity tanpa dashboard klasik (REV-004) sesuai keputusan owner.

**Belum dilakukan / ditunda atas permintaan owner:** QA tampilan (visual, responsif, perangkat nyata; temuan sementara kpi-v3 di 768px dan kpi-management-v3 di 375px belum terkonfirmasi). Tes UI SPV untuk project lintas tim (butuh login SPV; RLS sudah PASS). Tambah akun tidak diuji (data akun dilindungi). Trend Radar dan Quick Overview Redesign tetap ditahan.

**Revisi akhir owner** (jangan dikerjakan sebelum QC selesai): REV-001 sampai REV-006 di `11_RECOMMENDED_FIX_PLAN.md`.

---
Riwayat checkpoint sebelumnya (historis):


Deployment checkpoint: `38d84ba3411996de5d5bae6ab72b0697133b9aef` is READY in production as `dpl_7EmE98Cg7X5ZhHtukNruZLBiLudU` with the requested alias. Application code is unchanged from `cadc33d`; this release aligns the verified B002 migration filename and QC documentation. The functional coverage gaps below still determine NO-GO.

Deployment checkpoint: `38d84ba3411996de5d5bae6ab72b0697133b9aef` is READY in production as `dpl_7EmE98Cg7X5ZhHtukNruZLBiLudU` with the requested alias. Application code is unchanged from `cadc33d`; this release aligns the verified B002 migration filename and QC documentation. The functional coverage gaps below still determine NO-GO.

Latest release continuation: `cadc33d` deployed automatically and is READY as `dpl_H7jW3opk6TA4DExEPGg6YYuofM9x` on the production alias. Staff Sosmed dark navigation, actual KPI label and one detail path passed browser smoke. To-do create/edit passed database readback, and its exact QA row was cleaned. Chrome hard refresh stayed blank in one tested To-do tab; a new tab loaded correctly. B002 production migration definitions were verified and the local filename aligned with production history without replaying SQL. Five-role CRUD, B001/B003/B005 retest and owner visual/responsive QC remain open. Protected-table counts and hashes match the baseline. Verdict remains **NO-GO**.

Historical findings below refer to earlier checkpoints before this deployment.

Latest follow-up: 479 unit tests, local RLS (309 checks reported), lint, sequential typecheck and build (65/65 pages) pass after the KPI label correction. Operational production flag is already `true`; the unconditional “Simulasi lokal” label is fixed locally. Deployment and authenticated CRUD verification are still outstanding, so NO-GO remains.

3 December continuation: production data inventory is complete for current Postgres public/Auth/Storage counts, but external effects and record-level reset choices remain under review. Production KPI remains visibly simulated. No production CRUD or browser verification of the four local fixes was performed. Navigation black flicker has not been captured or resolved. See `13`–`17` for protection, QA tracking, and reset proposal. This is **not** an approved release or reset decision.

The local theme-token fix passed a fixture navigation regression and 69 fixture preview checks, plus unit tests (479), lint, typecheck, local RLS and build. Authenticated route checks in the preview suite timed out without local Supabase configuration and were stopped. Production remains on the older commit; B001/B003/B004/B005/B007 are not browser verified on the fixed code. Verdict remains **NO-GO**.

The later KPI detail edit also passed 479 unit tests, lint, typecheck and build. For release: deploy the committed branch to a nonproduction preview with scoped configuration; use five QA identities to retest B001/B003/B004/B005/B007 and CRUD; verify production migration equivalence before any migration action; review protected-data register and approve the exact reset list separately. Rollback is to retain/reassign the existing production deployment `b35d728` and restore any verified data backup only if an approved release or reset changed data. No release, migration, reset, or rollback was executed.

The production baseline is running, but B001, B003, B004, and B005 are only fixed locally, not browser verified or deployed. Five-role workflow, permission, persistence, and owner visual QC coverage is incomplete. B002 migration tracking also needs reconciliation. Accordingly, neither production GO nor release-candidate GO is supported by current evidence.

Branch: `fix/v3-comprehensive-qc`. No push, merge, production migration, or deployment was performed. See `PROGRESS.md` for the next checkpoint.
