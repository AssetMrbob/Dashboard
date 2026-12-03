# Dashboard V3 QC — checkpoint

## Post-merge verification — 3 Dec 23:0x WIB
- PR #32 (REV-001..006 + B008 + migration sync) dan PR #33 (hapus penanda konflik merge, koreksi nama migration B008) merged ke `main`. Prod `2939409` (`dpl_ES5URAM9...`) READY; deployment docs-only `6e653ae` (PR #33) queued.
- Migration: 35 versi di Supabase production = 35 file di `supabase/migrations/` (termasuk `b008_public_tracking_by_token` 20261203151300, `rev005_project_collaboration`, `rev005_project_rosters`).
- B008 VERIFIED: `anon` tanpa SELECT pada `marketing_request_tracking`, EXECUTE pada RPC `track_marketing_request(uuid)` = true; `/tracking-request` publik = form lookup, tanpa daftar request. Nama migration di register dikoreksi ke `20261203151300`.
- Belum: retest REV-001..006 di browser per role (butuh login), sisa QC (QC, KPI target write, forbidden-role writes), visual/responsif/security, lalu keputusan go/no-go final.

## Takeover by Claude — 3 Dec 21:2x WIB
- Codex worktree `fix/v3-comprehensive-qc` verified clean at `f093bd6` (docs only); `origin/main` = `38d84ba` = Vercel prod `dpl_7EmE98Cg...` READY (GitHub + Vercel MCP). No unpushed code.
- Built-in browser, SPV session, prod: B001 PASS (legend 'Hari ini (3 Des)', no 30 Nov fixture), B003 PASS (Tim Sosmed modal opens, no crash), B004 PASS for SPV team modal (live indicators; realisasi empty). Read-only; no data written.
- Leader Sosmed, prod: B005 PASS (insight modal opens), B001 Leader PASS ('Hari ini (3 Des)'), B004 PASS (Zakki KPI tab: 10 live indicators, realisasi empty). All B001/B003/B004/B005 now browser VERIFIED on `38d84ba`.
- Leader Sosmed To-do CRUD PASS on prod: create/update/reload/delete verified by SQL; QA row `d18eb05d-...` removed, todos back to 2, no notifications created. Built-in browser suppresses native confirm() (stubbed for delete); B007 blank refresh not reproduced in built-in browser.
- PR #31 merged to main `e3c97b2` (B007 skeleton theme fix + docs); production deployment `dpl_418HFD…` was BUILDING at last check; B007 retest on new deployment still pending (owner asked to defer).
- Leader Marketing (prod): B001/B005 PASS; cross-user KPI URL isolation PASS; Marketing Request public-form create PASS, QA row+notification cleaned (see 16_QA_DATA_TRACKER).
- Production now `e3c97b2` READY (B007 fix live; retest deferred by owner). Staff Marketing (Alin): Daily Report PASS, QA data cleaned; forbidden Leader/SPV pages denied.
- Staff Sosmed (Cindy): cross-user KPI URL isolation PASS, kpi-management redirect, Leader/SPV denied. REV-001 (hide/redirect forbidden pages) logged in 11_RECOMMENDED_FIX_PLAN as owner's final revision note, deferred until QC done.
- SPV: Marketing Request crosscheck update PASS (QA row cleaned). KPI config writes intentionally not tested (protected).
- Next: other modules per role (Daily Report, Marketing Request via Leader Marketing/Staff, QC, KPI target) one role session at a time; then visual/responsive and security checks.
- (superseded) Next: Leader Sosmed (B005, B001 leader, B004 member KPI), then CRUD per role with QA_V3_* records. Sessions are logged in one role at a time by the owner.

## Latest deployment checkpoint — 3 December 2026

- GitHub `main` and tested QC branch reached `38d84ba3411996de5d5bae6ab72b0697133b9aef`. Automatic Vercel production deployment `dpl_7EmE98Cg7X5ZhHtukNruZLBiLudU` is READY; alias `https://creative-dashboard-creative-mrbob.vercel.app` is assigned. This commit changes only QC documentation and the verified booking migration filename relative to app release `cadc33d`.
- Staff Sosmed notification bell/list and unread filter passed read-only on production. In-tab navigation to the full list and a To-do hard refresh each left one Chrome tab blank grey; fresh tabs loaded both routes. Source of this tab-specific behavior is not established. Vercel runtime error/fatal query for app deployment `cadc33d` returned no entries in the queried 30-minute window; this does not rule out client-side failures.
- Next independent checks: authenticated B001/B003/B004/B005 browser retest using the relevant SPV/Leader sessions; five-role CRUD and permission/persistence matrix with identified QA records; owner visual/responsive QC. Do not repeat 479 unit tests, local RLS, lint, typecheck, or build unless application source changes.

## 3 December 2026 — production release continuation

- B002 production migration equivalence verified read-only: all nine booking/notification function bodies match the local SQL; columns, defaults, constraints, triggers, indexes, RLS and key grants match. Local migration file renamed from `20261203015944` to production's recorded `20261203021009`. No database migration was replayed. This resolves the known production version mismatch; other environments were not inventoried.
- GitHub `main` at `cadc33d378b9169a9569d10a66c317f5b8a1e044` triggered automatic Vercel deployment `dpl_H7jW3opk6TA4DExEPGg6YYuofM9x`. Deployment is READY and the production alias `https://creative-dashboard-creative-mrbob.vercel.app` points to it. Earlier manual Create Deployment attempts failed (`incorrect_git_source_info` and payload schema); no duplicate deployment was needed.
- Authenticated Staff Sosmed production smoke: Daily Report → To-do retained `tema=gelap`. KPI Scorecard showed **Data aktual**, actual Cindy indicators and score 12.7; Naskah IG detail opened with actual operational contribution/evidence. This verifies the label and one B004 detail path for this role only.
- UI To-do create/edit produced QA row `8bc3e556-c391-4b83-a589-16c7d8bec4fe` (`QA_V3_TODO_20261203_CINDY_EDIT`). Database readback confirmed the edited title. Chrome hard refresh then remained a blank grey surface; a new KPI tab loaded. Cause and refresh persistence in UI remain unverified. The exact QA row was deleted via SQL, and a second query confirmed zero matching QA rows.
- Post-cleanup counts and ordered JSON MD5 hashes for all eight protected tables in `14_PROTECTED_DATA_REGISTER.md` exactly match the pre-change snapshot. No protected row changed.
- B001/B003/B005, all five-role workflow matrix, other CRUD modules, visual/responsive owner QC, and upload/notification remain open. Chrome control intermittently failed; authenticated Staff Sosmed browser work resumed, while a separate Chrome Leader profile had no app session. Existing automated suite was not rerun because application source code is unchanged. Release verdict remains NO-GO.

## 3 December continuation — authorization update

- Owner authorized technical release, production QA and deployment while preserving existing KPI, Social Media and all 125 imported Marketing Requests. No deployment or production mutation has occurred in this continuation.
- Vercel project configuration lists `V3_OPERATIONAL_ENABLED=true` for production; the current KPI period (10 Nov–7 Dec) is `berjalan`. The production “Simulasi lokal” scorecard text comes from an unconditional label in `kpi-v3/preview.tsx`, not evidence that the write flag is off. Label now follows fixture/operational/period state locally; typecheck and diff check pass. Authenticated write behavior still needs browser and database verification.
- Protected-data snapshot hashes were taken read-only before further work and recorded in `14_PROTECTED_DATA_REGISTER.md`. No protected rows changed.
- Sequential checkpoint after label fix: 479/479 Vitest, local RLS runner (309 checks reported), lint, typecheck, production build 65/65 and diff check all passed. Production deployment and authenticated browser verification remain open.

## 3 December 2026 continuation — production inventory and KPI navigation

- Production Supabase was queried read-only. Exact per-table counts, sources, foreign keys, trigger effects, buckets and cron jobs are in `13_DATABASE_INVENTORY.md` and `14_PROTECTED_DATA_REGISTER.md`. No production record was created, edited or deleted.
- All 125 Marketing Requests are `sheet_2026` imports; all 45 social posts are Metricool sourced. Existing rows are protected. `storage.objects` has 0 rows, but two buckets and their policies remain configuration.
- Production Chrome, Staff Sosmed: KPI route loaded actual Cindy indicators and current timeline, but the scorecard explicitly displayed **Simulasi lokal**. The local source contains write paths guarded by server flag `V3_OPERATIONAL_ENABLED`; deployed flag value has not been verified. This is a confirmed feature-parity gap in the observed production UI, not proof of a missing implementation in the branch.
- A Reporting → KPI → Reporting navigation was attempted in light/dark mode. The address/title changed while the accessibility tree and screenshot still showed the previous page briefly. Black flicker was **not captured**, so root cause and smoothness fix remain unverified. Chrome ScreenCaptureKit intermittently failed; no filmstrip/recording was produced.
- Production CRUD was held at the safety boundary: Marketing Request/To-do/KPI/QC triggers can notify real accounts, and notification insert enqueues an active push dispatcher. Existing five-role accounts are not isolated QA recipients. See `15_PRODUCTION_CRUD_QC.md` and `16_QA_DATA_TRACKER.md`.
- Migration B002: production has matching booking function names/signatures and overlap/exclusion constraints; exact function bodies, grants, policies, indexes and triggers have **not** yet been compared in full. Do not rename/apply migration based on name matching.
- New docs `13`–`17` include the proposed pre-launch reset classification. **No reset was executed or approved.**
- Local navigation fix: preview parent layout now owns teardown of `data-spv3`; child `AppShell` keeps theme tokens during route loading, and the document background matches the V3 canvas. The regression check observed no token drop on a dark fixture route change. This addresses a source-supported flash path, but black frames on the authenticated production route were not recorded or retested on new code.
- Latest code checks: typecheck PASS; `git diff --check` PASS; 479/479 unit tests PASS; lint PASS; local RLS runner PASS; production build 65/65 static generation PASS. Preview fixture matrix: 69 checks PASS before authenticated-route checks timed out without a local Supabase configuration. The suite was stopped after repeated initialization timeouts; do not report the full preview suite as passing.
- Further KPI parity review found the prior B004 local fix linked to classic `/target-kpi`. The live detail tab now queries actual period indicators and realisasi under the viewer's Supabase session/RLS, shows the rows inside the dialog and links to KPI V3. Browser verification on the latest code is pending. The checkout-main E2E key names exist but usable admin/password values are absent; two read-only local login attempts stopped before opening any authenticated route. No production write occurred.
- After the KPI detail edit: 479/479 unit tests PASS, lint PASS, production build 65/65 PASS, typecheck PASS when rerun after build, diff check PASS. The first concurrent typecheck raced Next.js replacing `.next/types` during build and failed with missing generated type files; the sequential rerun passed. Local RLS passed on the navigation code; no DB/RLS code changed afterward.
- Booking migration B002 additional read-only comparison: production `take_bookings_active_read` is an authenticated SELECT policy with `my_role() IS NOT NULL`; `take_bookings_start_idx`, primary indexes and GiST slot exclusion index exist; anon cannot execute the nine booking/notification functions, while authenticated can execute only the expected people/save RPCs. Function bodies, trigger definitions and complete schema equivalence remain unproven. No migration was applied.

- Current phase: three confirmed P1 live defects and one P2 fixture leak repaired locally; final local tests passed; read-only checks reached all five roles, while workflow and persistence QC remain pending.
- Baseline: production deployment `dpl_6hjfVJm6vdhvHEujmTAaDfgkqjAG`, commit `b35d728e2068c70a59169fe90be9154f0bc412ec` (3 December 2026); branch `fix/v3-comprehensive-qc` starts at the same commit.
- Existing work: eight modified UI files on `codex/rebranding` were left untouched. This worktree contains local fixes and QA documents.
- Completed checks: Vercel deployment and aliases; main CI; Supabase migration list and public-table RLS metadata; booking RPC and exclusion constraint presence; anonymous login redirect, preview 404, public request required-field validation; SPV read-only module checks in `02_FUNCTIONAL_QC.md`; local typecheck, lint, unit tests, RLS runner, and build.
- Pending: remaining workflows for both Leaders and both Staff roles; safe staging mutations and database readback; owner visual and responsive QC; browser retest of local fixes after safe deployment.
- Identified bugs: B001 live timeline fixture leak, B003 SPV team detail crash, B004 live KPI detail fixture leak, B005 Leader insight crash (fixed locally, browser verification pending). B002 migration version discrepancy (`20261203015944` local booking file versus `20261203021009` production history) requires environment reconciliation.
- Verified fixes: none by browser; local code passed tests and build.
- Blockers: real sessions for all five roles became available in Chrome, but no staging target or disposable QA records exist. Production mutations avoided to protect operational records. Staff Sosmed and Staff Marketing Daily Report forms loaded without submission after earlier navigation delays.
- Last successful tests on final code: typecheck; ESLint `--quiet`; 479/479 Vitest; local RLS runner exit 0; Next.js production build 65/65 routes; `git diff --check`.
- Next steps: reconcile migration history; obtain authorized nonproduction QA setup for five roles; run role matrix and safe CRUD readback; deploy local fixes to staging and browser retest; complete owner visual QC and release review.
- SPV KPI validate: PASS, cleaned (2026-12-03). Next: B007 skeleton retest, booking/calendar, QC module, visual/responsive.
- Calendar/Script SPV PASS+cleaned; B007 PASS. Next: responsive/visual QC, QC module.
- Responsive 375px (SPV, 3 Des): spv-live, leader-v3, request-v3 tanpa overflow horizontal. kpi-management-v3: innerWidth emulasi 637 vs viewport 375 (tabel min-w-640 sudah di container overflow-auto; tidak ada elemen bocor), bottom nav tidak terlihat di screenshot. Belum terkonfirmasi, kemungkinan artefak emulasi; verifikasi di perangkat nyata. Tablet/desktop & dark mode: belum.
- REV-002 ditambahkan (kalender tetap tampil saat kosong).
- QC create SPV PASS+cleaned. Next: booking-v3, anggota-v3, pengaturan-v3, social-v3 read checks, tablet/desktop+dark visual, RLS tests.
- Booking SPV create PASS+cleaned. Next: anggota-v3, pengaturan-v3, social-v3, tablet/desktop+dark, RLS.
- RLS Staff (Alin) PASS 8/8 (rollback). Next: RLS anon+Leader lintas tim, anggota/pengaturan/social read, visual tablet/desktop+dark.
- RLS anon + Leader Sosmed PASS (no cross-team writes). Next: anggota/pengaturan/social read checks, tablet/desktop+dark, final summary.
- Read checks SPV (3 Des): anggota-v3 (11 akun, 2 tim; Tambah akun TIDAK diuji, akun dilindungi), pengaturan-v3 (profil, tema, ganti password; tidak diubah), social-v3 (478.440 views KPI, 20 konten, followers +1.163; data Metricool tidak diubah) render normal.
- Gap V3 parity (tautan ke dashboard klasik): social-v3 "Kelola metrik · Mode Klasik"; pengaturan-v3 "Buka pengaturan akun aktif"; scripts-v3/[id] "Editor existing: format, pillar, upload thumbnail, hapus" -> /kalender/<id>. Untuk "tanpa dashboard klasik", fitur Kelola metrik, pengaturan akun, serta format/pillar/thumbnail/hapus konten belum ada di V3. Catat ke REV (keputusan owner).
- Visual tablet 768 + gelap (SPV): spv-live OK (sw 753), booking-v3 OK (sw 768), tampilan gelap konsisten. kpi-v3: documentElement.scrollWidth 991 > 768 padahal tidak ada elemen di luar container scroll (tabel min 900px ada di `s3-kpi-scroll` overflow-auto); pola sama dengan kpi-management-v3 di 375px. Belum terkonfirmasi (kemungkinan artefak emulasi pane); WAJIB cek di perangkat nyata (iPad/HP) sebelum final. Jika terbukti, perbaiki dengan `overflow-x:clip`/`contain: inline-size` pada pembungkus tabel.
- Belum dilakukan: QC Leader review/ACC (butuh login Leader), tes upload/notifikasi push, sisa visual (mobile gelap, desktop penuh), migration equivalence recap, deploy akhir (tidak ada perubahan kode produksi sejak e3c97b2).
- Leader QC ACC PASS+cleaned; push nyata terverifikasi. REV-005 ditambahkan. Next: Weekly Target/Project create as Leader (Dewi) lalu SPV.
- Project Leader/SPV: PASS (multi per orang OK, Leader tim sendiri OK, SPV semua OK). Gap: project lintas divisi/multi-PIC belum ada (REV-005). Next: tugas mingguan child tasks, final wrap.
- To-do Leader/SPV assign PASS+cleaned. Sisa: SPV UI project lintas tim (butuh login SPV), upload, visual mobile gelap/desktop, rekap migrasi.

## Migration equivalence (3 Des 2026, read-only)
Database (31 migrasi tercatat) vs repo `supabase/migrations` (30 file):
- Sama/ekuivalen: 0001-0019, 0022 (dicatat di DB sebagai `marketing_requests`), 0023, 0024, legacy_request_history, request_completion_dates, request_received_dates, lock_request_date_triggers, v3_booking_notifications, v3_final_collaboration. Nama berbeda untuk 0013/0014/0012 (urutan versi tanggal) tetapi isinya ada.
- Ada di DB, TIDAK di `migrations/` repo: `v4_notification_archive` (kolom notifications.archived_at) dan `v4_web_push` (creative_push_devices, creative_push_jobs). Di repo hanya sebagai `supabase/drafts/v4_*.sql`. Dampak: DB baru yang dibangun dari repo tidak punya arsip notifikasi dan web push. Rekomendasi: salin draft ke `supabase/migrations/` dengan versi 20261203064346 (archive/webpush sesuai urutan DB) agar repo = produksi.
- Ada di repo, tidak tercatat di riwayat DB: 0020_ads_creative_snapshots, 0021_ads_creative_advertiser_filter. Tabel `ads_creative_snapshots` ada di produksi, jadi kemungkinan diterapkan manual/tanpa riwayat. Tidak ada tindakan pada data; cukup tercatat agar tidak diterapkan ganda (gunakan IF NOT EXISTS).
Tidak ada migrasi yang saya terapkan selama QC; tidak ada perubahan skema.
- Migrasi + advisor keamanan tercatat (07_SECURITY_AUDIT). Sisa: visual mobile gelap/desktop, upload, tes SPV UI lintas tim, final GO/NO-GO.
- REV-006 ditambahkan (project di bawah to-do, all project tim, arsip, filter+sort deadline).
- Upload/storage RLS PASS (07_SECURITY_AUDIT). Sisa: visual mobile gelap + desktop, final GO/NO-GO update.
- 12_FINAL_GO_NO_GO diperbarui (CONDITIONAL GO fungsional/keamanan). QA tampilan ditunda atas permintaan owner.

## 3 Des 2026 — Batch FINAL REVISION
- [x] B008 DB migration applied + verified; kode tracking + tombol salin link siap (belum di-push). tsc bersih (build copy di $HOME/build, Linux).
- Baseline checksum protected data tersimpan di 14_PROTECTED_DATA_REGISTER.md.
- [x] Sinkron migrasi: v4_notification_archive/v4_web_push/booking/collaboration identik dengan riwayat produksi (md5 tanpa komentar) → disalin ke `supabase/migrations/` bernama `<versi produksi>_*.sql`; semua file lama di-rename ke versi produksi; 0020/0021 didaftarkan ke riwayat (versi 20261125200001/2) tanpa dijalankan ulang; `supabase/migrations/README.md` menjelaskan prosedur. Build segar dari repo di PGlite (33 file, urutan nama) sukses; skema = produksi (index 99, policy 79, trigger 63, view, constraint 277, 93 fungsi identik; beda hanya lokasi ekstensi gen_random_uuid). Skrip uji: $HOME/build/freshbuild.mjs (di sesi, tidak di repo).
- [x] Leaked password protection: plan Free → tidak didukung, didokumentasikan (07_SECURITY_AUDIT.md).

## REV-001..006 status (2026-12-03, updated)
| ID | Status | Catatan |
|---|---|---|
| REV-001 hide/redirect halaman terlarang per role | DONE (kode, tsc OK; deploy+verifikasi browser PENDING) | spv-live & leader-v3 redirect via previewRoleHome |
| REV-002 kalender grid selalu tampil (mobile) | DONE (kode, tsc OK; verifikasi browser PENDING) | grid 7 kolom + daftar hari |
| REV-003 hapus UI native browser | DONE (kode, tsc/eslint/vitest OK; verifikasi browser PENDING) | confirm/alert → askConfirm (ConfirmHost di layout); select → SelectField/MultiPick; date/time/datetime → DateField/TimeField/DateTimeField; form QC/anggota/team-issue noValidate + error inline |
| REV-004 paritas V3 standalone | DONE (kode; verifikasi browser PENDING) | social-v3 MetricsManager (follower, metrik konten, kecualikan KPI); link pengaturan klasik dihapus (profil/avatar/password sudah di V3); scripts-v3/[id] ContentExtras (format, pillar, thumbnail, hapus) |
| REV-005 project multi-PIC lintas tim | DONE di DB (RLS teruji) + UI; deploy PENDING | migration 20261203152646/152917 |
| REV-006 project di To-do, arsip, filter deadline | DONE (kode, 4 unit test); deploy PENDING | |
| B008 tracking token | DONE di DB, deploy PENDING | |
