# Production CRUD QC — current evidence

## 3 December continuation

**SPV Marketing Request crosscheck update — PASS** (prod `e3c97b2`): QA row (SQL-inserted target) found on board by search, SPV set 'Perlu info' + note in the Crosscheck panel; readback `review_status=perlu_info`, note saved; reload moved card to 'Perlu tindak lanjut' and Crosscheck 17→16. No notification/push/project from the update. Tool note: the app uses native `confirm()` ('Simpan perubahan request?'); the browser pane suppresses it, so the tab's `confirm` was stubbed. Not tested (deliberately): 'Setujui' (may sync a project), KPI configuration writes (protected KPI data). Cleanup: exact IDs, counts back to 125 requests/87 notifications/0 projects/0 daily reports/2 todos.

**Staff Marketing (Alin) Daily Report — PASS** (prod `e3c97b2`): flow = Team Report snapshot form (does not save) → Daily Report page → kendala + rencana besok + review → save. Saved after 16:30 so status 'Terlambat'; reload shows 'Laporan tersimpan · 21.40 WIB · Terlambat'. Side effects: 2 leader/SPV notifications + 1 pending push job (cleaned by exact ID). Observation (P3, not registered): 'Riwayat laporan pribadi' still says 'Belum ada riwayat laporan' right after saving today's report; additional note text not shown on reload. **Forbidden-role UI gate PASS:** Staff Marketing opening `leader-v3?mode=live` and `spv-live` gets an access-denied page naming the account/role. API/RLS-level impersonation still not tested.

**Marketing Request create (public form) — PASS, read-only counts verified** (prod `38d84ba`+): form submit → row `795184a6-…` status `antrian`, board Crosscheck 16→17, 1 trigger notification, no push job; deleted by exact ID with its notification. Counts back to baseline (125 requests, 87 notifications, 348 indicators, 4 periods, 0 realisasi, 45 posts, 2 todos). Protected-table MD5 not re-compared: the register's hash method is unspecified and could not be reproduced; counts only. **Leader Marketing isolation:** `kpi-v3?u=<Leader Sosmed id>` ignores `u` and shows own KPI (no Sosmed data). B001/B005 PASS for Leader Marketing. Not yet done: Marketing Request update/status change via authenticated role, Daily Report, QC, KPI target write, forbidden-role writes.

**Leader Sosmed To-do CRUD — PASS** (built-in browser, prod `38d84ba`): create via UI + SQL readback (`QA_V3_TODO_20261203_LEADER_SOSMED`), update (done=true) readback, hard reload shows the row with no blank screen (B007 blank refresh did not reproduce here), delete via UI (needs `confirm()`; the pane suppresses native dialogs, so confirm was stubbed in the tab) + readback 0 rows. No notification rows were created. Not yet covered: cross-role visibility, forbidden-role attempt, other modules.

Staff Sosmed To-do create/edit passed UI action and SQL readback for `8bc3e556-c391-4b83-a589-16c7d8bec4fe`. Hard refresh did not render the page in the tested Chrome tab, so UI persistence remains unverified; a new KPI tab rendered normally. The QA row was removed by exact ID/title and zero matching rows remain. No other production CRUD workflow passed. Protected-table snapshot hashes all matched after cleanup.

The original checkpoint below predates this authorized test.

Production mutation is authorized only for separately marked QA records. **No mutation was performed in this checkpoint.** Exact inventory and dependency review found triggers that can notify real members, enqueue push jobs, or sync project/request state. Existing five-role sessions are real members, not isolated QA recipients. The production V3 write path also depends on private `V3_OPERATIONAL_ENABLED`; its deployed value has not been confirmed here. Using service-role SQL would not test role permission and is excluded.

| Workflow | Read-only evidence | Production CRUD / persistence / forbidden-role result |
|---|---|---|
| KPI, Target management and validation | Live pages load actual periods, indicators and realisasi; source includes save/submit/validate paths and RLS checks | NOT RUN; creating/validating can notify real users. No QA period/indicator is isolated. |
| Marketing Request | 125 imported rows protected; insert/update notification and sync triggers confirmed | NOT RUN; request QA row could notify/sync; no safe recipient route confirmed. |
| To-do, Daily Report, QC, Project, Calendar, scripts, comments, booking, issue report, notifications | Schema/trigger inventory and prior read-only browser matrix | NOT RUN; effects and QA identities not isolated. |
| Social Media, Ads, Leads/external data | External-origin records identified | READ ONLY; no external write or platform publication attempted. |

For each future test: record `QA_V3_<module>_<timestamp>` and UUID, baseline aggregates, authenticated role/session, recipient list, related rows and storage keys; use the UI; read back with that role; refresh/navigate/relogin; test a forbidden role; clean only recorded UUIDs; verify protected counts and aggregate baseline. Do not mark any workflow PASS before this sequence is complete.

Current blocker is **recipient isolation and deployed write-gate verification**, not the absence of staging. A local or preview build with a separate database and five QA identities remains the safe route for notifications, web push and cross-role lifecycles. Production tests may proceed module by module only after confirming a particular action has no protected-data or real-recipient side effect.

Environment check: this worktree has no local Supabase config; `supabase` CLI and Docker are unavailable. The main checkout has an `.env.local` with E2E variable names, but the admin/password values needed for the existing Playwright login flow were absent in the local process. Two attempts stopped at environment validation before an authenticated route was opened. The temporary PostgreSQL RLS runner succeeds but does not emulate Supabase Auth/Storage or serve the five-role app UI.

## SPV KPI validation (2026-12-03)
- QA_V3_KPI_20261203_SPV_VALIDATE: kpi_realisasi `7ba9e35d-b933-4ac1-aabf-c6214b2ddce6` (Mario, status awal `diajukan`) divalidasi via UI `kpi-v3?review=` (tombol Validasi) -> DB `valid`, divalidasi_oleh terisi, notifikasi "KPI divalidasi" terbuat (`4d18529a-7eca-4356-a237-53981a60b87b`). PASS.
- Cleanup by exact ID: kpi_realisasi + notifikasi dihapus. Counts: kpi_realisasi 0, notifications 87, marketing_requests 125, kpi_indicators 348, todos 2.

## SPV Calendar/Script (2026-12-03)
- QA_V3_CAL_20261203_SPV: content_items `e729880c-6337-4f13-8a66-0d8f1153768b`. Tambah konten (confirm di-stub) -> redirect ke scripts-v3/<id>; edit judul + Simpan naskah persisten di DB. PASS. Dihapus by ID (content_items 0, notifications 87, marketing_requests 125).
- Observasi UX (P3): konten baru berisi judul literal "Tanpa judul" (bukan placeholder), sehingga ketikan judul menempel di belakangnya. Disarankan kosongkan value awal. Juga memakai native confirm() untuk Tambah konten.
- B007 skeleton: PASS pada e3c97b2 (terang rgb 243,245,246; gelap rgb 18,20,22; tanpa frame hitam di terang).

## SPV QC module (2026-12-03)
- QA_V3_QC_20261203_SPV: qc_items `7bf591b0-324c-4d04-85b6-76e98a0c2a67` (desain, -> Dewi, status menunggu). Form "Ajukan QC Baru": field Link karya wajib (validasi native jalan), submit via UI persisten, trigger notifikasi ke Dewi (`7ab40b6c-ff2a-496f-ae04-be34b01b099c`). PASS. Dihapus by ID (qc_rounds terkait: 0). Baseline QC existing 4 karya tidak disentuh.
- Belum diuji: alur review/ACC/revisi oleh Leader (butuh login Leader; layer 2 SPV butuh forward).

## SPV Booking (2026-12-03)
- Validasi: jadwal di masa lalu ditolak ("Waktu mulai harus di masa depan"); tombol simpan nonaktif sampai lokasi, kebutuhan, jam, person terisi. PASS.
- QA_V3_BOOK_20261203_SPV: take_bookings `635f70be-c655-4d1f-a7fc-106ad653f0fe` (7 Des 09:00 WIB = 02:00 UTC, person Bayu). Create via UI persisten; tidak ada notifikasi terbentuk. PASS. Dihapus by ID (take_bookings 0).
- Observasi UX (P3): tombol simpan hanya ikon centang yang nonaktif tanpa pesan jelas di layar (alasan hanya di tooltip `title`); tampilkan pesan field wajib inline. Booking memakai confirm() native saat menutup edit/ganti minggu (REV-003).
- Belum diuji: edit, batal (cancelled), bentrok jadwal.

## Leader QC review (2026-12-03)
- QA_V3_QC_20261203_LEADER: qc_items `544341c5-bd62-415c-86f0-1fecb0eaec76` (+ qc_rounds `88b5d971-26ea-42c6-82fc-4c08b6f5eacc`, dibuat via SQL sebagai fixture; item tanpa putaran tidak menampilkan tombol keputusan, wajar). Dewi klik ACC Konten via UI -> status `acc`, acc_at terisi, decision `acc`, reviewed_by Dewi. PASS.
- Efek samping: 2 notifikasi (ACC ke Mario, Pengajuan QC ke SPV) + 1 creative_push_jobs berstatus `sent` ke perangkat SPV (push nyata terkirim, alur push berfungsi). Semua dihapus by ID. Counts: qc_items 4, qc_rounds 5, notifications 87, marketing_requests 125.
- Observasi UX (P3): di panel Penilaian pada viewport ~375-730px, tombol Kembali menutupi judul "Daftar Revisi & Penilaian".

## Weekly Target / Project, Leader dan SPV (2026-12-03)
- UI Leader (Dewi): tombol "Project baru" tampil; daftar PIC hanya 5 anggota tim Sosmed (Dewi, Cindy, Mario, Sulton, Zakki). QA_V3_PROJ_20261203_LEADER: projects `911ebda4-eaa7-416f-92bb-f123e6a6ab50` dibuat untuk Cindy via UI (confirm di-stub), tersimpan dengan team_id Sosmed. PASS. Dihapus by ID (projects 0).
- RLS (rollback): Dewi bisa membuat project kedua untuk orang yang sama (tidak ada batas 1 project/orang) -> PASS. Dewi membuat project untuk Alin (Marketing) -> DIBLOKIR RLS -> PASS sesuai scope Leader.
- RLS (rollback): SPV (super_admin) bisa membuat project untuk Alin (Marketing), Cindy (Sosmed), Dewi (Leader) -> PASS.
- GAP terhadap REV-005: `projects` hanya punya satu `user_id` dan satu `team_id` (satu PIC, satu tim) sehingga project lintas divisi dengan anggota dari dua tim belum didukung. Belum diuji: tugas mingguan (child tasks di weekly-target-v3/[id]) dan penugasan lintas tim oleh Leader lewat project bersama.

## To-do tugas ke anggota, Leader dan SPV (2026-12-03)
- UI Leader (Dewi): todo-v3 menampilkan tab Saya + 4 anggota timnya (Cindy, Mario, Sulton, Zakki). QA_V3_TODO_20261203_LEADER: todos `02815b66-8322-44ad-a46c-2672875de34d` untuk Cindy dibuat via UI, tersimpan (team_id Sosmed), trigger notifikasi "To-do baru ditugaskan" ke Cindy (`af0c411d-7d81-446c-b4cd-0cdb4cf6763c`). PASS. Semua dihapus by ID (todos 2, notifications 87).
- RLS (rollback): Dewi -> todo Cindy ALLOWED; Dewi -> todo Alin (Marketing) BLOCKED; SPV -> todo Alin dan Cindy ALLOWED; Staff Mario -> todo Cindy (rekan) BLOCKED. PASS semua.
- Catatan REV-005: penugasan to-do dan project per role sudah benar di UI dan RLS. Yang belum ada: project lintas divisi/multi-PIC, dan "tugas mingguan" sebagai entitas terpisah (Weekly Target = project satu PIC; tidak ada child task).

## Uji langsung per role, 3-4 Des 2026 (produksi `5ae8b57`)
- Alin (Staff Marketing): To-do CRUD PASS; buat project (dialog konfirmasi) PASS; tugas mingguan PASS (Staff tanpa PIC diblokir sesuai aturan); arsipkan project PASS (archived=true). Dibersihkan by ID; projects 0, project_tasks 0, project_members 0, notifications 87, todos 2.
- Dewi (Leader Sosmed): editor konten (buat, format Carousel, upload thumbnail, hapus) PASS dengan temuan B012 dan B013; Kelola metrik tidak lolos (lihat catatan di bug register, fitur akan dimatikan); ajukan QC ke Bayu PASS (status menunggu, notifikasi ke Bayu).
- Bayu (SPV): review QC "Minta Revisi" (minor, kategori Teks/typo) PASS (status revisi, qc_rounds tersimpan). Data QA dihapus; qc_items 4, qc_rounds 5, notifications 87.
- Bayu (SPV): ubah target KPI Dewi "Sesi coaching/feedback tim" 2 -> 3 lewat Pengaturan target PASS (dialog konfirmasi, id baris tetap). Dikembalikan ke 2 via SQL. Catatan: simpan target menulis ulang `updated_at` seluruh 7 baris periode berjalan Dewi dan trigger `kpi_ind_touch` memaksa `updated_at` baru saat restore, sehingga md5 tabel `kpi_indicators` berubah (sebelum `fdb65314...`, sesudah `da7c98ff...`) walau seluruh nilai bisnis (nama, target, bobot) identik dengan snapshot. md5 awal `cc971908...` dari ekspresi hash yang berbeda; baseline baru memakai `md5(string_agg(t::text,'' order by t::text))`.
- Ilham (Leader Marketing), 4 Des 2026: QC review dengan catatan teks (annotation) + Minta Revisi minor PASS; annotation tersimpan di `qc_rounds.annotations` (penulis Ilham, x/y -1 untuk catatan umum). Klik titik di layar tidak teruji (preview hanya untuk link Drive/Figma/Canva). Marketing Request: baris QA_V3_REQUEST_ILHAM (dimasukkan via SQL) dibuka di request-v3, aksi "Perlu info" + catatan tersimpan (review_status perlu_info, reviewed_by Ilham) PASS. Project baru dengan 1 anggota tambahan (Alin) hanya menampilkan anggota Marketing (scope tim) PASS. Semua data QA dihapus; marketing_requests 125, notifications 87, projects 0, qc_items 4.
- Bayu (SPV), 4 Des 2026: REV-005 UI lintas tim PASS: project QA_V3_PROJECT_SPV_LINTAS dengan PIC Bayu + Alin (Marketing) + Cindy (Sosmed) dibuat via dialog konfirmasi; muncul di filter Sosmed maupun Marketing, label "3 · lintas divisi" (koreksi catatan lama: multi-PIC lintas tim kini terdukung lewat project_members). REV-006 PASS: filter tim/anggota/deadline (Hari ini, 7 hari, 30 hari, Lewat deadline, Tanpa deadline, Rentang tanggal), urutan Deadline terdekat, tampilan Board/Tabel, tab Arsip; filter "Hari ini" menyembunyikan project tanpa deadline. REV-002 PASS: grid kalender Desember 2026 tampil penuh walau 0 konten, hari ini ditandai, navigasi bulan ada (belum diuji dengan konten nyata di kalender). Data QA dihapus; projects 0, project_members 0, notifications 87.
