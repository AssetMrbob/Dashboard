> Arsip historis fase desain. Pernyataan otoritas visual dan skill di bawah menggambarkan keputusan saat itu; aturan terkini ada di `AGENTS.md` (Dynamic Design Authority — Production First).

# Handover Pengembangan Dashboard Creative Marketing

Tanggal: 1 Desember 2026 (WIB)
Branch aktif: `desain/spv-v3-refinements`
Commit desain final yang disetujui owner: `ec78887`
Fase selesai: **09B — Preview Laporan Harian & Tim**
Fase berikutnya: **10 — AI Insight** (roadmap saja; implementasi atas instruksi owner).

## Keputusan desain

- SPV V3 tetap menjadi otoritas visual. Tidak ada perubahan komposisi dashboard, kartu KPI, grafik tambahan, atau tabel To-do yang disetujui.
- Pemilik memilih brand kanonikal **`#13C4E9`**. Token `--s3-brand`, `--s3-action`, dan `--s3-chart` memakai nilai persis ini pada kedua tema. Turunan interaksi, permukaan lembut, serta warna teks yang kontras diatur di `theme.css`. Hasil visual Phase 08B **masih menunggu persetujuan akhir pemilik**.
- Rail desktop memakai `DesktopRail` bersama dengan posisi tetap pada x/y 24px, lebar 62px, tinggi `calc(100dvh - 48px)`, scroll navigasi internal, dan toggle tema di bawah. `.s3-shell-layout` menghitung tepi kiri konten sebagai `24px + 62px + 24px = 110px`. SPV memakai rail bersama; Leader, Staff, dan To-do memakai `AppShell`. Navigasi bawah mobile tetap memakai `MobileBottomNav`.
- Callback fixture Leader dan Staff kini berada di komponen Client. Server hanya meneruskan data serializable. Mode fixture tetap eksplisit dan terpisah dari pemuatan data live.
- Label waktu `nowTime` sudah berisi `WIB`; prefiks ganda telah dihapus.
- Katalog komponen development kembali dapat dirender setelah fungsi data irisan output dipisahkan dari modul detail yang membentuk siklus impor dengan konteks data.

## Rute pratinjau

| Rute | Sifat |
| --- | --- |
| `/preview-dashboard/spv-v3` | Fixture SPV publik |
| `/preview-dashboard/spv-live` | Data aktual read-only, butuh sesi berwenang |
| `/preview-dashboard/todo-v3` | To-do read-only, butuh Leader/Super Admin |
| `/preview-dashboard/todo-v3-fixture` | Data contoh To-do terisolasi, tanpa kueri database dan tanpa aksi tulis |
| `/preview-dashboard/laporan-v3` | Laporan Harian/Tim read-only dengan data aktual; wajib login, scope menurut role |
| `/preview-dashboard/leader-v3?mode=fixture&tim=sosmed` | Fixture Leader; `tim=marketing` untuk tim lain |
| `/preview-dashboard/staff-v3?mode=fixture&u=m-a` | Fixture Staff; `u=m-b`, `m-c`, `m-f` untuk anggota lain |
| `/dev/design-system` | Katalog komponen pengembangan |

Tambahkan `tema=gelap` untuk tema gelap. Host lokal: `http://localhost:3000` saat server berjalan.

## Verifikasi Phase 08B

- `npm test`: 383/383 lulus, 28 file.
- `npm run typecheck`: lulus.
- `npm run lint`: lulus tanpa error; 149 peringatan pada repositori masih ada.
- `npm run build`: lulus.
- `git diff --check`: lulus.
- `node scripts/verify-phase08b.mjs`: 60 kombinasi browser 1280/1440/1920px dan 360/390/430px dalam dua tema untuk SPV, Leader Sosmed, Leader Marketing, Staff, dan To-do fixture; cek rail, jarak konten, scroll, overflow, token, kontras, error runtime, pergantian fixture, serta guard rute live. Katalog development diuji terpisah pada 1440/390px dalam dua tema (4/4 lulus). Screenshot di `docs/redesign/previews/phase08b/`.

## Batasan dan pekerjaan tertunda

- Owner menyetujui desain Dashboard `ec78887` pada Phase 08C. Sinkronisasi paket, starter, dan skill global tercatat di bagian akhir dokumen.
- Tidak ada sesi autentikasi yang digunakan pada pemeriksaan browser ini. Karena itu data produksi SPV/Leader/Staff dan tampilan To-do setelah login belum diklaim lolos verifikasi browser.
- `docs/redesign/11-AI-INSIGHT-ARCHITECTURE.md` tidak ditemukan di checkout ini. Integrasi API AI belum dimulai; Phase 09A hanya mencakup shell preview.
- Fase ini tidak mengubah rumus KPI, skema/RLS/autentikasi Supabase, data produksi, rute produksi, atau repositori desain eksternal.

## Panduan melanjutkan

Mulai dari `AGENTS.md`, `docs/design-system/spv-v3.md`, lalu periksa `git status` dan commit terbaru. Jangan ulangi audit fase 01–08C. Phase berikutnya hanya atas instruksi owner.

## Perbaikan setelah `efec0be`

- Donut komposisi output Leader fixture/live, SPV fixture/live, dan dashboard produksi lama memakai satu konfigurasi shade Turkish Blue `#13C4E9` di `src/lib/output-composition-colors.ts`. Label, hitungan, dan layout tetap.
- Protokol permanen Visual QC owner bersama ChatGPT dan pengujian proporsional risiko dicatat di `AGENTS.md` serta `docs/design-system/spv-v3.md`. Visual QC akhir tetap pada owner.
- Verifikasi perubahan ini lulus: `npm run typecheck`, `git diff --check`, dan satu smoke test runtime donut SPV/Leader fixture pada tema terang/gelap (4 sektor masing-masing dalam palet brand). Tidak ada full regression, build produksi, browser matrix, atau screenshot otomatis.
- Stop setelah commit. Jangan lanjut Phase 09, merge `main`, atau deploy production.

## Final UI consistency Leader (1 Desember 2026)

- Leader memakai `ReportingSummaryBar` bersama SPV fixture/live; metric cards, header section, kartu laporan, grafik, spacing, dan tipografi diselaraskan dengan SPV V3. Rincian aktivitas dan filter khusus Leader tetap tersedia; data scope, izin, dan rumus tidak berubah.
- Kontras segmen donut ditingkatkan lewat token palet komposisi bersama pada tema terang/gelap, dengan primary tetap `#13C4E9` dan token UI lain tetap.
- Verifikasi terarah lulus: `npm run typecheck`, `git diff --check`, dan satu smoke test runtime SPV/Leader fixture pada tema terang/gelap. Keempat segmen donut berbeda dengan jarak warna minimum 59 RGB (terang) dan 52 RGB (gelap). Visual QC akhir oleh owner bersama ChatGPT.

## Fluid width shell desktop (1 Desember 2026)

- Batas `max-width: 1360px` pada `.s3-shell-layout > main` dihapus. Konten SPV, Leader, Staff, dan semua pemakai `AppShell` mengisi lebar desktop yang tersedia; offset rail 110px dan padding kanan 24px tetap.
- Pembatas `max-w-6xl` pada konten dua preview To-do juga dihapus. Kartu status akses yang sengaja sempit dan layout mobile tidak diubah.
- Verifikasi terarah lulus: typecheck, diff check, dan satu smoke test runtime. Pada desktop 1920px, SPV/Leader/Staff/To-do memakai konten x=110–1896px (padding kanan 24px); SPV/Staff mobile 390px tetap berpadding 12px per sisi. Visual QC akhir oleh owner bersama ChatGPT.

## Phase 08C — Final Design System Lock (1 Desember 2026)

- Owner menyetujui desain Dashboard `ec78887`. `mrbob-design-system` v1.1.0 (`418c10d`) dan `mrbob-web-starter` v1.1.0 (`e1f1d43`) disinkronkan pada branch `codex/phase08c-final-lock`: token, rail tinggi penuh, shell fluid, nav mobile, donut monokromatik, dan aturan analitik operasional ringkas, tanpa database atau business logic Dashboard.
- Sumber skill `mrbob-ui` disimpan di repository design system dan disalin ke direktori skill global Codex serta agents.
- Pemeriksaan terarah lulus: typecheck paket/starter, registry 15 komponen, diff check, validitas skill dan dua salinan global, serta satu smoke test runtime starter desktop/mobile dan tema. Tidak ada merge `main`, build produksi, screenshot otomatis, atau deploy.

## Phase 09A — Shared preview shell (1 Desember 2026)

- Dashboard preview SPV fixture/live, Leader, Staff, dan To-do memakai `AppShell` yang sama untuk rail desktop mengambang, navigasi bawah mobile, dan tema `data-spv3`. Rute induk `/preview-dashboard` menuju SPV V3.
- Navigasi dashboard dan To-do memilih rute preview sesuai role, mode fixture/live, dan tema. Menu lainnya menuju rute aplikasi aktual sesuai role; guard akses data live tetap di server. SPV live meneruskan role dan tim dari sesi resmi ke shell.
- Halaman produksi, rumus KPI, skema, RLS, dan autentikasi tidak diubah. Visual QC akhir dilakukan owner bersama ChatGPT.
- Verifikasi teknis: `npm run typecheck` dan `git diff --check` lulus. Smoke runtime memastikan rute Staff fixture dan To-do fixture merespons 200, serta navigasi mobile Staff → To-do menjaga identitas fixture `m-b` dan tema gelap. Pengujian klik kembali di browser dev terhalang overlay Next.js; rute kembali merespons 200 pada log server.

## Roadmap Phase 10 — AI Insight

| Kemampuan | Batas implementasi |
| --- | --- |
| Smart Insight | Deterministik dari data aplikasi, tanpa API eksternal. |
| Gemini Free | Hanya untuk data publik, maksimal 3 request per hari. |
| OpenAI Deep Insight | Analisis mendalam dengan plafon biaya US$5 per bulan. |
| Claude Schedule | Tetap dipakai untuk Metricool. |

Phase 10 adalah roadmap; belum ada integrasi API, kredensial, atau perubahan alur data pada Phase 09A.

## Phase 09B — Laporan Harian & Laporan Tim (1 Desember 2026)

- Preview baru: `http://localhost:3000/preview-dashboard/laporan-v3` setelah server lokal berjalan; tambahkan `?tema=gelap` untuk tema gelap. Wajib login resmi. Member melihat laporan sendiri, Leader melihat anggota timnya, Super Admin melihat seluruh anggota yang diizinkan RLS.
- Form preview menampilkan snapshot To-do, catatan, problem, referensi desain jika relevan, status pengiriman, riwayat, dan label alur WhatsApp. Semua kontrol penyimpanan dinonaktifkan. Halaman produksi `/laporan`, validasi tanggal, rumus, dan workflow kirimnya tetap utuh.
- Revisi feed mengganti rekap analytics dengan `MetricCard` pengiriman, filter tim/tanggal/anggota, dan kartu laporan collapsible dua kolom desktop/satu kolom mobile. Detail laporan tetap membuka `DetailHost`/`ReportDetail` SPV yang sama. Analytics dashboard dan rumusnya tidak diubah.
- Loader preview hanya memakai SELECT dan RPC dashboard yang sudah ada; tidak memanggil `carry_over_todos`, INSERT, UPDATE, DELETE, atau UPSERT. Scope anggota ditegakkan di server sebelum kueri laporan, ditambah RLS Supabase.
- Pemeriksaan terarah: typecheck, diff check, dan lint file terdampak lulus tanpa error; dua warning lama di `data-context.tsx`. Smoke runtime tanpa sesi mengembalikan 307 ke `/login` untuk tema terang dan gelap. Tampilan setelah login menunggu Visual QC owner bersama ChatGPT; tidak ada screenshot otomatis.

### Revisi Daily Report Feed & Team Issue Report

- Filter segmented **Semua Tim / Sosmed / Marketing** berlaku untuk metrik pengiriman, Team Issue Report, laporan anggota, dan anggota belum lapor. Leader/Member tidak dapat memilih tim di luar scope server. Filter tanggal dan anggota mengubah metrik serta feed. Status belum lapor hari ini netral sebelum 16:30 WIB; sesudah batas memakai status bahaya. Kartu feed membaca `todo_summary` tersimpan, termasuk tugas selesai/belum selesai, progres, jam kirim, kendala, dan catatan/rencana.
- Team Issue Report hanya tampil untuk Leader dan Super Admin. Belum ada model issue terstruktur di skema; lima kategori dan status **Open / On Progress / On Hold / Solved** ditunjukkan dengan fixture terisolasi, tanpa mutasi. Issue aktif tidak hilang saat filter tanggal laporan berubah. PIC, dampak, solusi, bantuan, tanggapan, prioritas, dan histori tersedia pada kartu.
- Kebutuhan database untuk fase implementasi: tabel issue berisi `team_id`, kategori, prioritas, judul, deskripsi, dampak, solusi, bantuan, PIC, tanggapan, status, dan waktu dibuat/selesai; tabel event histori status/tanggapan. RLS harus membatasi Member dari daftar issue dan membatasi Leader ke timnya; Super Admin dapat melihat semua. Query issue aktif harus mengabaikan filter tanggal laporan sampai status `Solved`. **Belum ada migrasi atau integrasi tulis.**
- Pemeriksaan revisi: `npm run typecheck`, lint pada file preview, dan `git diff --check` lulus. Smoke runtime tanpa login mengembalikan 307 ke `/login`; tidak ada sesi login untuk mengklaim Visual QC data aktual. Visual QC desktop/mobile dan dua tema dilakukan manual oleh owner bersama ChatGPT.

### Penyelarasan lanjutan Phase 09B

- Judul preview menjadi **Laporan Tim**. Empat kartu pengiriman tetap memakai `MetricCard` SPV yang sama, kini dengan cincin progres dan indikator status yang sesuai. Filter tim, tanggal, dan anggota tetap berlaku; kartu laporan individu tetap dua kolom desktop dan satu kolom mobile.
- Team Issue Report menjadi satu card berisi daftar vertikal ringkas. Tab **Aktif** hanya menampilkan Open, On Progress, dan On Hold; **Histori** menampilkan Solved. Setiap baris membuka detail lengkap. Warna status tidak lagi mengikuti prioritas; prioritas memakai titik indikator terpisah. Empty state dan daftar anggota menunggu laporan disederhanakan.
- Pemeriksaan terarah indikator **“1 Issue”**: rute publik SPV dan To-do fixture merespons 200 tanpa `pageerror` atau error console; overlay Next.js Dev Tools muncul sebagai kontrol development pada To-do fixture, tetapi tidak menampilkan detail issue pada pengujian ini. Sesi autentikasi Laporan tidak tersedia, sehingga penyebab indikator di sesi tersebut belum dapat dipastikan. Tidak ada screenshot otomatis.

### Final refinement Phase 09B

- Ringkasan akhir memakai dua kartu solid SPV: **Pelaporan** (jumlah terkirim, circular progress, status pengiriman, batas 16:30 WIB) dan **Pekerjaan Dilaporkan** (tugas selesai/total dari `todo_summary` laporan tersimpan, horizontal progress, jumlah issue aktif pada role berwenang). Tidak ada grafik atau rumus KPI baru.
- Team Issue Report tetap satu card dengan tab Aktif/Histori dan label **Data contoh**. Daftar memiliki kolom Masalah, Kategori, PIC beravatar, Prioritas, dan Status; setiap baris membuka detail. Solved hanya muncul di Histori.
- Feed laporan anggota kini full-width, satu laporan per baris, terbuka saat pertama tampil dan dapat ditutup. Isi detail desktop dua kolom dan mobile satu kolom. Filter tim/tanggal/anggota serta avatar anggota belum lapor tetap tersedia. Preview tetap read-only; role guard dan halaman produksi tidak diubah.
- Pemeriksaan terarah final: `npm run typecheck`, lint file preview, dan `git diff --check` lulus. Visual QC tetap manual oleh owner bersama ChatGPT.

### Screenshot prototype lock — final Phase 09B

- Dua screenshot prototype owner (terang/gelap, 1 Desember 2026) menjadi acuan komposisi ringkasan. Preview kini memakai **tiga card sama lebar**: Pelaporan hari ini (cincin 108px, angka di tengah, status dan deadline), Pekerjaan dilaporkan (total dan dua progress horizontal), dan To-do completion (gauge 180px, persentase di tengah, sisa pekerjaan). Grid desktop gap 16px, padding kartu 20px, tinggi 300px; mobile satu kolom. Nilai berasal dari laporan aktual dan snapshot `todo_summary`, memakai Turkish Blue `#13C4E9` pada kedua tema.
- Team Issue Report mengikuti referensi sebagai satu card ringkas di bawah tiga card, dengan tab Aktif/Histori. Daftar awal menampilkan satu baris di area gulir; seluruh issue tetap dapat diakses, dan detail yang dibuka memperluas area. Label data contoh tetap terlihat. Filter, izin role, loader read-only, business logic, dan halaman produksi tidak diubah.
- Validasi visual dua putaran memakai komponen implementasi dengan data simulasi **6/9 laporan, 18/24 tugas, 2 kendala individu, 4 issue aktif, 1 histori**. Screenshot terang diuji pada 790×617 dan gelap pada 816×625 sesuai lampiran owner. Putaran akhir mengukur kartu terang 234×300px dan gelap 226×300px, gap 16px, serta issue card awal ±124px. Cek teknis mobile 390px menunjukkan kartu bertumpuk satu kolom; tab Histori, expandable detail, dan tema gelap bekerja. Harness sementara dihapus sebelum commit. Visual QC akhir data aktual tetap oleh owner bersama ChatGPT.

### Lock Phase 09B — Desktop Laporan Tim (1 Desember 2026)

- Owner memberi visual ACC untuk desktop Laporan Tim. Susunan kartu, daftar Team Issue Report, dan feed laporan saat ini dikunci; jangan ubah desain yang sudah ACC.
- Pending Visual QC owner bersama ChatGPT: tampilan mobile, laporan anggota dengan data aktual setelah login, dan empty state **To-do completion** saat snapshot laporan tidak berisi tugas.
- Preview tetap read-only, tanpa perubahan data produksi, schema, permissions, business logic, atau `carry_over_todos`.

## Phase 09B.2 — Staff & Leader Reporting preview (1 Desember 2026)

- Preview: `http://localhost:3000/preview-dashboard/reporting-v3` (login resmi wajib); `?tema=gelap` untuk tema gelap. Rute ini terpisah dari Laporan Tim 09B yang sudah ACC. Tidak ada perubahan desain pada rute 09B.
- Audit alur existing: `/laporan` memanggil `carry_over_todos`, lalu menyimpan `daily_reports` dan membuka WhatsApp. Trigger database mengisi `todo_summary` dari To-do hari ini saat pengiriman. Schema `todos` memiliki `date`, `done`, dan `carried_from`; `daily_reports` memiliki `notes`, `problems`, `todo_summary`, dan `extras`. Belum ada field rencana besok atau Team Issue Report terstruktur.
- Preview membaca To-do hari ini, To-do Besok, tugas lama yang belum selesai, laporan hari ini, dan daftar PIC tim Leader melalui SELECT saja dalam scope sesi. Rencana besok mengutamakan To-do Besok, kemudian proyeksi carry-over dari tugas belum selesai, dengan deduplikasi ID dan judul ternormalisasi. Proyeksi bukan hasil eksekusi `carry_over_todos`.
- Staff/Leader yang mengisi laporan dapat menambah tugas besok sebagai **Draft lokal** atau mengonfirmasi belum ada rencana baru. Konfirmasi kendala ada/tidak wajib; rincian kendala wajib bila ada, catatan tambahan opsional. Tombol review menampilkan snapshot sebelum pengiriman. Draft dan review hanya state browser; tidak menyimpan tugas, laporan, atau membuka WhatsApp.
- Leader memiliki form Team Issue Report terpisah dengan PIC anggota tim aktual, kategori, prioritas, deskripsi, solusi, dan status. Draft issue berlabel lokal; tidak ada tabel issue maupun aksi tulis. Member tidak menerima form tersebut; daftar PIC dibatasi `team_id` Leader oleh query dan RLS.
- Integrasi berikutnya membutuhkan model penyimpanan rencana besok yang terikat laporan/tanggal serta aturan sinkronisasi To-do Besok, penyimpanan/validasi konfirmasi kendala, peninjauan snapshot sebelum transaksi kirim, dan tabel Team Issue Report beserta histori/status serta RLS sesuai scope Leader. Rancang idempotensi carry-over pada alur produksi tanpa mengubah fungsi saat ini dalam fase preview. Butuh persetujuan terpisah sebelum migrasi/schema, permissions, atau write path.
- Pending QC owner: mobile, laporan anggota aktual, dan empty state To-do Completion dari 09B tetap terbuka. Visual QC 09B.2 juga dilakukan owner bersama ChatGPT.

## Hotfix Phase 09B.2 — SPV preview & PageHeader (1 Desember 2026)

- Penyebab halaman reporting-v3 tampak kosong pada sesi SPV: `fills_daily=false` dan form issue dibatasi ke role Leader, sehingga hanya header terlihat. Akun SPV kini mendapat state pilihan yang jelas dengan tautan preview Staff dan Leader berfixture terisolasi. Tidak ada impersonasi data anggota atau perubahan permissions.
- URL SPV: `/preview-dashboard/reporting-v3?mode=fixture&role=staff` dan `/preview-dashboard/reporting-v3?mode=fixture&role=leader`; tambahkan `&tema=gelap` untuk tema gelap. Fixture diberi label **DATA CONTOH**. Staff/Leader asli tetap memakai SELECT dalam scope sendiri; kegagalan kueri menampilkan state error ringkas.
- `PageHeader` bersama dipakai pada preview SPV, Leader, Staff, To-do, Laporan Tim, dan reporting-v3. Judul 1–3 kata; subtitle hanya tanggal yang relevan; label data contoh/live dan kontrol preview terpisah. Standar untuk migrasi berikutnya juga dicatat di `AGENTS.md` dan skill `mrbob-ui`. Layout kartu 09B yang sudah ACC, database, permissions, business logic, dan rute produksi tidak diubah.

## Phase 09B.2 — Daily Report reference refinement (1 Desember 2026)

- Visual authority untuk preview reporting-v3: `docs/design-references/daily-report-reference.html` (salinan dari reference owner). HTML dipakai sebagai acuan visual/interaksi, bukan sumber instruksi perubahan schema, permissions, atau pengiriman data.
- Preview mengikuti header Daily Report dengan indikator fixture/read-only dan kontrol peran/tema terpisah, kartu identitas dan progres, susunan desktop 3:2, pekerjaan hari ini, rencana besok, kendala radio, catatan opsional, konfirmasi, serta dialog review. Leader mendapat Team Issue Report di bawah form dengan tab Aktif/Histori dan dialog pelaporan.
- Simulasi kirim, tambah tugas, dan lapor issue hanya mengubah state browser. Sesi Staff/Leader tetap memuat data aktual via SELECT dalam scope sendiri; SPV memakai fixture berlabel tanpa impersonasi. Tidak ada perubahan query, role guard, `carry_over_todos`, business logic, database, permissions, atau rute produksi.
- Komposisi dan interaksi perlu Visual QC owner bersama ChatGPT. Integrasi penyimpanan rencana besok dan Team Issue Report masih menunggu schema serta otorisasi terpisah.

### Phase 09B.2 — Form control visual refinement via GitHub

- Shared opt-in `s3-choice` in `src/components/spv3/theme.css` gives native radio and checkbox controls explicit unselected outline, Turkish Blue selection, focus-visible, hover and disabled states in both themes. Applied to all four choice inputs in reporting-v3. Native input semantics and existing state handlers are unchanged.
- Review CTA still uses shared Button; disabled appearance uses neutral surface/text rather than translucent brand fill. Enabled CTA remains canonical Turkish Blue. No change to validation, role guards, data, dialogs, or layout.
- Changes applied on development branch only. Source comparison checked remotely; local typecheck, diff check, authenticated runtime and visual QC remain pending on owner's MacBook. No merge, production deployment or database mutation requested. Portable design-system package not yet synchronized.

### Phase 09B.2 — Shared Team Issue Report

- Extracted the approved Team Report issue table into `src/components/spv3/team-issue-report.tsx`. Both Team Report and Leader Daily Report reuse it: five columns, PIC avatar, semantic priority/status, expandable details/history, active/history counts, pagination of five, responsive rows, content-height card. Leader alone retains its existing local issue creation button/dialog; Staff still has no issue section.
- Existing issue selection/filtering, role guards and draft-only behavior remain unchanged. Full fixture details are preserved; unavailable draft fields show a dash and empty history is explicit. No schema, write path, production route, or reporting logic changes.
- GitHub source comparison verified; local typecheck, diff check, light/dark/mobile and authenticated interaction QC pending. No merge or production deployment requested.

### Lock Phase 09B.2 — Desktop Daily Report (1 Desember 2026)

- Owner gave visual ACC for Staff/Leader Daily Report with corrected choice controls and shared TeamIssueReport (checkpoint d7810d1). Preserve approved desktop layout and interaction design. PIC in fixture is a role label; future real integration must resolve member name/avatar from a stable profile user ID within authorized team scope.
- Pending: local typecheck and authenticated interaction/mobile/dark QA, production reporting submission, tomorrow plan persistence, Team Issue schema/history and authorization, and portable design-system synchronization. No DB changes, merge, or deploy authorized.
- Next Phase 09C: design-first KPI Target and Weekly Target, preserving existing KPI definitions, period/member selection, edit policy, project status, archive and table/board modes. KPI realization remains separate in Scorecard. Obtain owner prototype approval before implementation.

## Phase 09C — KPI & Weekly Target (1 Desember 2026)

- Owner approved Weekly Target board and KPI v6: only KPI Score gauge + Insight at top; one horizontal row per indicator, Bobot/Target/Otomatis/Realisasi/Progress/Skor/Status, no status filter dropdown, centered numerical cells including realisasi input, right-aligned status, fixed detail action, horizontal separators only. Continuous target mint, automatic neutral gray, realization Turkish Blue bands through header/body/footer, using theme tokens in light/dark. Mobile scroll is confined to table.
- Shared `KpiGauge` uses Motion with a four-second animation, initial zero and subsequent animation from current displayed position even if interrupted. 0–100 tick scale, additional 100+ zone saturating visually at 120; true numeric score is uncapped. Reduced motion skips animation.
- `/preview-dashboard/kpi-v3` reads existing Scorecard indicators, realizations and automatic proposal inputs under the authenticated user's RLS/member scope; uses existing `skorIndikator`, `skorAkhir`, `skorKpi`. Per-indicator score is unweighted attainment, total uses official weights; empty is a dash and contributes zero. Insight is deterministic, explicitly not an AI API response yet.
- SPV-only isolated KPI fixture: `/preview-dashboard/kpi-v3?mode=fixture&role=staff` (role switch inside preview preserves simulation state; Leader/SPV may validate, reject requires reason). Staff can fill editable realization cells, use automatic proposal, add evidence/notes and submit local drafts. Live data preview also simulates changes in browser only; no Supabase write/RPC. Actual target configuration and original Scorecard/validation routes remain unchanged.
- `/preview-dashboard/weekly-target-v3` reads scoped active and archived projects. Four metric cards, deterministic insight detail, team/member filters, Board/Table/Archive, named PIC, deadline and progress, local creation/edit/status movement/archive simulation. SPV fixture: `/preview-dashboard/weekly-target-v3?mode=fixture`. No new calendar-week filter; all active projects remain visible. Original project document editor and persistence unchanged.
- AppShell preview navigation routes KPI/Scorecard and Weekly Target to their new previews. Dark theme via rail or `tema=gelap`. New presentation code is the review reference; no standalone HTML copy required for this revision.
- Pending: local typecheck, diff check, authenticated smoke and light/dark/mobile visual QC, real write-handler integration and reuse of the Scorecard read loader, project editor integration, target configuration UI migration, AI API (Phase 10), portable design-system synchronization. No DB/schema/RLS/auth/formula modifications, no production route replacement, no merge or deploy.

### Phase 09C — Automatic-first KPI and timeline refinement

- Owner replaced AI Insight with KPI Timeline. Preserve two summary cards on desktop, stack on mobile: current animated KPI gauge and shared SmoothAreaChart (Turkish Blue, pale fill, date tooltip).
- Preview score/progress uses available finite automatic proposal until realization status is valid, including when a draft/manual correction is pending or rejected. Prefill blank realization with the automatic proposal; existing manual submission stays visible for review. Valid manual overrides automatic, manual-only indicators retain provisional preview scoring. Prefilled/draft values can be submitted explicitly in local simulation. Official scoring functions and original production routes remain unchanged.
- Timeline is a read-only, explicitly labeled reconstruction, not stored daily score snapshots. Dated follower growth, QC ACC and reporting events can be reconstructed; content metrics (including winning content) are included only when all eligible current snapshots for the cutoff have known observation dates no later than that day, honoring existing 7-day content window. Never backdate current views/ER/viral to publication. Other mutable status sources lack reliable historical event data and are excluded from reconstruction. Full current automatic contribution is separately displayed; per-point coverage appears in tooltip. No future dates or fabricated live historical scores; fixture explicitly labeled. True complete historical series requires daily snapshots separately approved.
- No DB write, schema, auth, RLS, production route, formula or AI integration changes. Local typecheck and visual/runtime QA pending. Owner screenshot included Next dev issue badge, exact console message not yet available.

### Phase 09C — Timeline filter and typography QC

- Owner requested selectable pill filters: All (weighted automatic contribution) plus each eligible automatic indicator by ID, derived dynamically from selected member/period; individual chart uses unweighted attainment (0–100+) and tooltip shows actual proposal value/unit. Selecting a filter only changes the chart, not score or validation. Missing history shows an honest empty/one-point state; no fabricated live values.
- Timeline reconstruction retains per-indicator observed value and score; fixture aggregate derives from the same sample rows. Shared SmoothAreaChart, Turkish Blue fill and animation remain unchanged.
- Owner clarified original Dashboard typography is bolder than KPI preview. Keep Plus Jakarta Sans Variable, reuse shared CardTitle (16px/700), strengthen member name and score, keep secondary labels muted. No global font/theme change.
- Local typecheck and visual QA still pending. No production or database changes.

### Lock Phase 09C — KPI & Weekly Target (1 Desember 2026)

- Owner approved the latest desktop preview and compact shared Select dropdown for KPI Timeline (checkpoint 2ae94e0). Supersedes the previous pill filter design; preserve automatic-first scoring, timeline reconstruction coverage, CardTitle typography, continuous column bands and 4s animated gauge.
- Weekly Target prototype remains ACC; local runtime/mobile/dark and authenticated write integration are not signed off. Existing production routes, DB and permission logic remain unchanged. Full KPI daily snapshots and structured Team Issue persistence require separate approval.
- Next: Phase 09D Marketing Request. Owner targets Thursday afternoon, 3 December 2026; prioritize remaining visual migration using existing shared components and existing functional handlers, then integration and QA. Deadline does not authorize skipping checks, changing schema/permissions, merging or deploying.

## Phase 09D — Marketing Request (1 Desember 2026)

- Owner approved Notion/Trello style board for Request Masuk (Crosscheck, Perlu tindak lanjut, Siap dijadwalkan) and Tracking (Waiting, On Progress, Revision, Deal Done). Waiting visually combines antrian and dijadwalkan without changing existing status values. Summary option A refined: no icons, count and status title adjacent, large type, percentage on the right of a separate fixed-width bar track, stable layout for one-to-three digit counts. Shared Select dropdown, CardTitle, Avatar, Dialog and AppShell use locked v3 design tokens.
- Authenticated preview: /preview-dashboard/request-v3. Public tracking design preview: /preview-dashboard/request-tracking-v3 (same public tracking view and 1000-row cap as existing public page). Public view receives no private request records or member profiles; existing authenticated scope and permission checks preserved.
- Existing search/division/status/received-or-completed date/month filters, calendar, missing-date history, detail fields and deep-link focus retained in preview. Board columns have individual pagination and confined horizontal scrolling. Crosscheck, planning and status changes are local simulation only; approved cards may be dragged to calendar dates and assigned in local state. No write/RPC or sheet import in preview; original routes and actual request/weekly-target integration untouched. Existing public form remains linked.
- Pending local typecheck, visual and authenticated/mobile/light-dark QA, actual handler/editor integration, public route cutover and DS synchronization. No production route replacement, database changes, merge, or deploy.

### Phase 09D — Desktop toolbar and Kanban drag-and-drop refinement

- Owner screenshot showed full-width desktop workspace with excessive empty board columns. Keep fluid desktop AppShell; move Link Tracking and Isi Form Request to right-hand toolbar after search/division, separated by spacing and divider. Board columns stretch equally and have a 300px minimum drop area; desktop long columns scroll independently within viewport. Mobile retains confined horizontal board scrolling.
- Authorized SPV/Marketing Leader can drag queue cards between crosscheck stages; attention drop opens detail for explicit Perlu info/Tolak choice. Scheduled requests with PIC can move between Waiting (dijadwalkan), On Progress, Revision and Deal Done. Unscheduled requests must complete planning first; public tracking and unauthorized staff remain read-only. Detail dialog remains keyboard/mobile alternative. Local simulated completion timestamp tracks status transition; no DB or RPC write.
- Pending typecheck and actual browser drag/desktop/mobile QC; production unchanged.

- Owner follow-up: Request Masuk now has four equally sized columns matching Tracking: Crosscheck, Perlu tindak lanjut, Siap dijadwalkan, Ditolak. Each maps directly to its existing review_status; rejected requests no longer share the attention column. Drag into Perlu tindak lanjut or Ditolak opens the detail dialog for explicit review action; other queue moves are local simulation. No persistence or permission change.

## Phase 09E — Content Calendar & Scripts (1 Desember 2026)

- Preview terautentikasi: `/preview-dashboard/calendar-v3`, `/preview-dashboard/scripts-v3`, dan `/preview-dashboard/scripts-v3/[id]`; `?tema=gelap` tersedia. Kalender mempertahankan guard Super Admin/tim Sosmed, platform, bulan, status, kalender/agenda mobile, tabel, dan konten belum dijadwalkan. Scripts mempertahankan filter kategori/pembuat, grid/list, serta empat template asli.
- Editor preview memakai BlockNote dan format JSON blok yang sama. Alias slash Bahasa Indonesia/Inggris serta Code diaktifkan. Draft dari template, autosave, komentar berjangkar, balasan, dan resolve hanya tersimpan di browser; tidak ada upload atau write Supabase di preview. Penyalinan naskah kini mencakup isi blok, bukan hanya judul.
- Komentar hardcoded pada editor produksi dihapus; teks UI tidak lagi mengklaim komentar langsung terkirim. Handler autosave naskah produksi tetap ada. Usulan skema, RLS, dan integrasi komentar tim dicatat di `PHASE-09E-COMMENTS-INTEGRATION.md`; komentar belum sampai ke tim sampai integrasi itu diotorisasi dan selesai.
- Belum ada migrasi database, perubahan RLS/auth, perubahan route produksi lain, merge, atau deploy. Visual QC oleh owner bersama ChatGPT; pemeriksaan teknis tercatat pada commit fase ini.

### Data contoh untuk QC Phase 09E

- Setelah login dengan sesi resmi, buka `/preview-dashboard/calendar-v3?mode=fixture`, `/preview-dashboard/scripts-v3?mode=fixture`, atau editor `/preview-dashboard/scripts-v3/fixture-ig-reels?mode=fixture`. Tambahkan `&tema=gelap` untuk tema gelap.
- Fixture Desember 2026 menampilkan contoh lintas platform, tahap produksi, PIC/pembuat, dan naskah BlockNote. Editor contoh `fixture-ig-reels` berisi komentar berjangkar serta balasan; tombol selesai/buka kembali hanya menyimpan perubahan di browser.
- Mode fixture dipilih eksplisit, tetap terbawa melalui navigasi kalender, scripts, editor, dan draft template. Setelah guard sesi/role, jalur fixture tidak mengambil konten atau profil contoh dari database. ID contoh tidak pernah diteruskan ke kueri konten produksi; unggah tetap nonaktif.

### Revisi Script Editor bergaya Notion

- Canvas dokumen preview kini memenuhi area shell tanpa kartu besar. Metadata konten aktual ditampilkan di bawah judul dari kolom `content_items` yang sudah ada, dengan nama PIC/pembuat dari loader anggota read-only. Mode Data Contoh tersedia langsung dari editor untuk QC.
- Toolbar format BlockNote menambahkan tombol Comment saat teks diseleksi. Komentar memakai ID blok dan posisi rentang teks; highlight kuning menggunakan CSS Highlight API tanpa mengubah JSON blok. Kartu komentar diposisikan di kanan sejajar dengan teks, lalu ditumpuk bila berdekatan; pada layar kecil tampil setelah dokumen. Sidebar hilang jika tidak ada komentar dan composer ditutup. Reply dan Resolve tetap lokal di browser.
- Tema BlockNote mengikuti `data-spv3` untuk kontras teks dan toolbar light/dark. Slash command, format JSON, autosave lokal, dan pembatasan upload preview tetap. Belum ada penyimpanan komentar untuk tim, migrasi, perubahan RLS/auth, atau write Supabase pada preview.

### Penyederhanaan properti dan fokus dokumen

- Properti di bawah judul menjadi baris vertikal ringkas: status naskah, PIC, platform, jadwal, referensi, files/media, serta link postingan hanya bila tersedia. Nilainya tetap berasal dari kolom yang sudah ada; properti teknis dan kosong yang tidak membantu penulisan disembunyikan.
- Saat dokumen script dibuka, shell memakai lebar layar penuh tanpa rail dan navigasi bawah. Tombol kiri atas membuka panel navigasi samping berisi menu sesuai role serta sakelar tema. Daftar Scripts dan halaman lain tetap memakai shell biasa. Komentar kanan tetap hanya muncul bila ada komentar atau composer terbuka.


## Phase 09F — Quality Control (UI-only preview)
- Owner approved existing workflow unchanged; six compact summary cards desktop, horizontal filters, table/grid and review panel styling refreshed. `/preview-dashboard/qc-v3` uses existing authenticated read loader, `/preview-dashboard/qc-v3?mode=fixture` uses isolated dummy rows. Existing DriveAnnotator imported unchanged; no edits to its toolbar, timestamp, player or stream route.
- Existing production QC page, action handlers, RLS, database, scoring helpers and review panel untouched. Preview copies the panel with mutation stubs; submission/review/resubmit/forward intentionally cannot send data. Dummy file URLs are nonfunctional placeholders; use authorized actual data for playback/timestamp QC. No merge/deploy.
- Pending local typecheck/lint, diff and authenticated visual/runtime QC (light/dark/mobile); preview styling to migrate only after owner acceptance. Phase 09E comment persistence and additional property persistence remain pending before release.


## Phase 09G — Social Media Performance (1 Desember 2026)

- Owner ACC: empat metrik horizontal untuk kedua platform, grafik + insight dalam satu panel compact, ringkasan top content; menu Instagram dan TikTok terpisah di AppShell preview.
- Rute: `/preview-dashboard/social-v3?platform=instagram` dan `/preview-dashboard/social-v3?platform=tiktok`; `&tema=gelap` untuk dark. Guard Super Admin/Leader Sosmed. Query existing dan seluruh enam tab tetap digunakan; no upsert/RPC mutasi di preview.
- Detail top content membuka tab Konten & Reels / Konten & Video, menampilkan metrik platform, tanggal, PIC, sumber, status viral dan pengecualian KPI, serta tautan posting. Tabel existing tetap lengkap.
- CSS token scoped ke `.performa-v3`, dropdown periode shared Select, kartu utama SPV v3. Menu split bersifat opt-in preview; halaman produksi dan integrasi Metricool tidak berubah.
- Catatan: sebagian insight dan jam tayang ringkas pada source lama adalah teks aturan/hardcoded, bukan output AI atau pengukuran dinamis; verifikasi data waktu tayang via heatmap existing. Integrasi AI Phase 10 terpisah.
- Typecheck, runtime visual QC light/dark dan mobile belum dijalankan pada Mac owner. Tidak ada klaim QA lulus.

### Phase 09G — Revisi density dan chart (owner ACC)
- Overview empat metrik disatukan dalam satu strip compact, area chart Recharts, ringkasan insight + modal detail, target dan waktu tayang disandingkan dengan Top Content.
- Adapter preview `social-v3/charts.tsx` memakai shadcn ChartContainer dan Recharts ComposedChart, DonutChart serta SimpleBarChart; mempertahankan seri asli, nilai null, sumbu ganda, target, tooltip dan tabel angka. Komponen tambahan preview memakai adapter sama. Heatmap tetap menggunakan matriks data existing.
- Content list preview memakai shared Select/Input/Button, sorting dan filter existing; data dan aksi produksi tidak diubah. Sidebar preview menggunakan SVG brand monochrome lokal, tanpa dependensi Flaticon/CDN atau export ikon brand Lucide.
- Insight aktual Phase 10 belum tersambung; ringkasan saat ini deterministik, interpretasi lama tersedia dengan penanda di modal. Waktu posting ringkas diturunkan dari fungsi waktuPosting existing.
- Typecheck dan smoke test setelah revisi belum dijalankan di lingkungan lokal. Visual QC menunggu owner.

### Phase 09G — Rombak layout setelah visual QC owner (1 Desember)
- KPI overview kembali ke rail kiri desktop, grid 2×2 mobile; chart penuh kanan tanpa panel/dropdown data harian. Tooltip menampilkan semua seri tanggal yang dipilih, termasuk Gain/Loss/Net; null tetap ditampilkan sebagai —. Warna pembanding cyan/ungu, status gain/loss/net cyan/merah/hijau. Insight mengikuti metrik aktif dan seluruh insight tab ditampilkan langsung, bukan modal. Ringkasan masih deterministik; AI aktual Phase 10.
- Konten: tabel compact satu container dengan filter shared yang sama, metadata thumbnail, judul, format, tanggal, PIC, link, sumber, pillar/talent/status publikasi jika tersedia, viral/pengecualian KPI dan semua kolom metrik spesifik platform. Tabel per-Reels menggantikan dua grafik yang sulit dibaca; ER/views tiap konten tersedia pada daftar lengkap; distribusi format berupa bar horizontal. Data historis harian tetap tersedia dalam tab Followers.
- No DB/auth/RLS/production changes. Typecheck dan visual QC lokal masih belum diverifikasi.

### Phase 09G — Performance Intelligence (owner ACC)
- Overview: KPI rail, chart utama, insight dinamis berdampingan desktop lebar; report performance seluruh konten terbit dengan metrik tersimpan (termasuk pengecualian KPI), cakupan sinkronisasi, views/reach/likes/comments/share/save/interaksi/ER sesuai platform. KPI existing tetap dihitung terpisah. Nilai ER agregat memakai rumus existing, target performance menampilkan persentase aktual tanpa cap pada label.
- Efisiensi format berdasarkan views per konten dan jumlah sampel, target progress, peluang konten spesifik. Net followers hanya tooltip/tabel; Gain & Loss sebagai garis. Chart akun yang redundan dan chart interaksi per hari digantikan tabel, data tetap dapat dibaca.
- Insight seluruh tab memakai data dan aturan eksplisit, rekomendasi uji A/B yang spesifik dengan metrik keberhasilan; tidak mengklaim hubungan sebab-akibat atau AI aktual. Phase 10 akan mengganti/menambah interpretasi AI tervalidasi. Data periode pembanding belum ditambahkan pada revisi ini.
- Production, formula KPI, auth/RLS dan penyimpanan tetap tidak diubah. Typecheck dan visual QC lokal belum dilakukan.

### Phase 09G — Cover CSP, upload cadence, insight detail (1 Desember)
- Regression identified: preview ContentThumb used `unoptimized`, causing external CDN requests to violate existing img-src CSP. Restored Next image optimizer for allowlisted CDN origins, fallback to calendar thumbnail and exact configured Supabase origin; same component across All Content, Top Content, Opportunities and detail/insight. Missing or expired source still displays explicit unavailable state; no invented cover, no CSP change. TikTok official cover URL TTL 6 hours; refreshing missing/expired covers requires verifying Metricool payload and authenticated sync, not implemented in preview.
- Followers target and total growth charts side by side on desktop; Story count per day (IG) and date × publication-hour WIB heatmap, including out-of-KPI publications and excluding stories from post heatmap. No additional write, formula or production change.
- Shared InsightList uses actual finding headlines, context-specific metrics, comparisons, supporting cover where present, concrete experiments, success criteria, and limitations; overview follows selected KPI. Retention analysis compares measured skip rate with sample average; does not claim to watch video. All insights deterministic until Phase 10 live AI integration. Typecheck and visual runtime not verified from connector.

## Phase 09H — KPI Management (2 Desember 2026)

- Owner approved compact validation queue with single three-status strip, small 13px/500 shared Tabs, aligned Request-style Input/Select filters and horizontal table rows; avoid excess blank space. Summary buttons have compact 58px minimum height and 8px card padding.
- `/preview-dashboard/kpi-management-v3` reads actual submissions in selected period under existing authenticated RLS and active-member scope. Review opens the existing KPI Scorecard by authorized member/period/indicator ID, highlights the matching row and offers return to queue; no separate approval form. Scorecard validation remains local simulation as in Phase 09C. Preview navigation points Validasi KPI to this page.
- Target tab preserves existing indicator fields, target summary/insight, edit permission checks, duplicate-name and total-weight validation, and previous-period copy; changes are simulated locally, not written to Supabase.
- Existing production routes, formulas, DB schema, RLS and auth are unchanged. Connector source verification completed; local typecheck, diff check and authenticated desktop/mobile smoke remain pending. No production merge.

### Final Phase 09H — Follower target YoY (owner request)
- KPI followers remains Instagram net growth, not total account followers. Preview target uses complete API-synchronized daily net growth over the matching calendar dates one year earlier, multiplied by 1.10 and rounded upward. Leap date endpoints clamp to the last valid day. Missing, duplicate, nonpositive or unreadable history retains the stored manual KPI target.
- Shared resolver is used by KPI Scorecard, timeline, validation queue, target settings and Social Media Performance. Social preview reads the configured Sosmed leader target rather than hardcoded 990. Automatic target input is read-only; manual target remains editable in fallback mode. The existing realization source and scoring formula are unchanged. No schema, policy or production changes.
- This is a preview-only effective target, not a persisted target. Archived periods retain their stored configuration; before production integration, persist/freeze the effective target at period close and verify RLS visibility across permitted roles so historical scores cannot revert. Target editing and validation in preview remain simulations; existing production target settings still save manual values.
- Added targeted Vitest cases for same-period net growth, missing history, duplicates, nonpositive baselines, archive and leap dates. Full project typecheck and authenticated runtime QC remain pending.
- Final KPI Management layout supersedes the earlier strip/insight design: filters and table only, count in validation table header, total weight in target footer. Shared Insight remains the standard for pages that require analytical insight.
- Next: Phase 10 AI Insight, following the documented Smart Insight / Gemini Free / OpenAI Deep Insight roadmap. No new API key, paid call or production rollout authorized in this checkpoint.

## Phase 10A — Deep Insight UI dry run (2 Desember 2026)

- Owner approved testing the Phase 10 prototype. Shared InsightList adds an opt-in Deep Insight action for SPV on all five Social Media Performance insight sections. Uses existing Button, Card, Dialog and theme tokens. Existing Detail analisis remains unchanged; no extra dashboard cards.
- Deep Insight opens the shared analytical dialog with an explicit simulation label and existing deterministic period findings/recommendations. No provider request, credentials, external transmission, API cost or claim of AI-generated analysis. Live OpenAI/Gemini integration, enforceable server-side budget/rate limits and provider response validation remain pending.
- Isolated check of follower-target-yoy function (copied source, actual date helper, TypeScript strict compilation and Node assertions): 15/15 cases passed. Project-wide Vitest, typecheck and authenticated runtime smoke remain unverified.
- No production, database, RLS, auth, or KPI formula changes. Continue on desain/spv-v3-refinements.

- Owner revision (Phase 10A): shared InsightList dialog uses vertically stacked, independently collapsible topic surfaces instead of analytical tabs. Reuses Daily Report native details/summary pattern, existing theme and analytical content. First topic open on entry; multiple topics can be expanded. Both Detail analisis and Deep Insight use the same layout. Runtime/typecheck pending.

## Phase 10B — Local OpenAI and full-page Deep Insight

- Owner verified a successful live response in local preview (screenshot status Analisis tersedia, GPT-5.4 mini). Actual provider requests require manual click and existing SPV server authorization.
- Owner-approved full-page view uses existing Social route and AppShell with view=deep, retaining platform/period/tab/metric. Detail analisis remains in the ordinary modal. Full-page topic accordions use separate highlight and comparison containers, desktop 10:90 with minimum 112px highlight, stacked mobile. AI recommendation replaces rather than duplicates the system recommendation; system fallback remains labeled. Technical evidence/limitations are disclosed on demand. No automatic API request or provider budget change.
- AI output prompt now requests concise interpretation and practical short recommendations. Source readback verified; full project typecheck, authenticated smoke and visual QC pending. Results remain component-local; leaving the page may require a fresh paid request.

## Phase 10C — Credential isolation foundation

- Internal Deep Insight accepts OPENAI_INTERNAL_API_KEY, falling back only to the legacy OPENAI_API_KEY for existing installations. If configured public and internal keys match, AI is disabled; public key is never used as internal fallback. The operator must still verify project data-sharing settings. Env example and focused credential-routing tests added.
- Public research provider, curated public-only inputs, separate enforceable quota and Gemini integration are NOT connected yet. Design/approve public research workflow before enabling outbound calls. No new credentials, paid calls, database/RLS/auth modifications or production merge performed in this checkpoint.

## Phase 10D.1 — Trend & Moment Radar local preview
- Owner approved broad Indonesia internet culture, viral content formats, editing/VFX, pop culture, career/education moments and current events. No dedicated trending-sound monitoring.
- SPV-only preview /preview-dashboard/trend-radar, existing AppShell/rail/PageHeader, compact summary, filter, per-candidate accordion, source and timestamp, optional adaptation/hook/production role and session-only bookmarks. No fixtures presented as actual trends.
- Manual scan uses fixed Google Trends RSS ID and two Google News RSS queries (content/trends and moments). Freshness windows: 48h and 7d for moment reports; broad other topics retained. Candidate classification is heuristic; news is not proof of viral content. Source fetch failure surfaced, no arbitrary user URLs, no direct scraping. Parser filters timestamps, validates source hosts, deduplicates normalized same-source titles. No claims about official event dates from headlines.
- Optional non-grounded Gemini 3.5 Flash-Lite public-headline adaptation, only server-fetched public metadata and a generic English-course brief; no internal data, account names, team identities or KPI. Separate GEMINI_PUBLIC_API_KEY and explicit MRBOB_TREND_AI_LOCAL=1; use a separate project with billing disabled and verify actual model eligibility. 3 AI attempts/day and 12 scans/day local WIB, exclusive files, no retries. These are application limits, not provider-wide caps. No API calls executed from connector. Current Google Search grounding costs/terms make automated archival/shared radar via grounded responses inappropriate without further review.
- Added focused parser tests, source readback checked, full typecheck/runtime/network/model smoke and visuals unverified.
- NEXT: verify actual source coverage with owner; direct Reels/TikTok content discovery, video evidence, reliable 30-day future moments, persistent shared saved ideas, scheduled 07/12/17 WIB scan and notification/dedupe require separate permitted sources, storage and scheduler approval. RSS-only cannot guarantee detection of social-native memes. No DB/schema/RLS/auth/production changes.

## Phase 10D.2 — Daily OpenAI Trend Radar (owner approved)
- Replaces active RSS/Gemini scan with OpenAI GPT-5.4 mini Responses web_search. Fixed public-only prompt, 5 max_tool_calls, 3000 max_output_tokens, no automatic retries, store:false. No account KPI, private data, custom input or private links transmitted; explicit OPENAI_PUBLIC_API_KEY distinct from either internal alias and MRBOB_TREND_AI_LOCAL=1. Verify project sharing, tool access and key ownership separately.
- Worker scripts/trend-radar-daily.mjs runs on owner's Mac; --install registers LaunchAgent checking every five minutes, only runs during 07:00–07:59 WIB, one exclusive daily reservation. Mac must be awake/logged in during window; no cloud deployment. --now uses same day's reservation for manual testing; --status reads most recent status. Failed attempt consumes reservation; no paid retry. Approx. max 155 built-in tool calls in 31-day month, $1.55 tool fees at $0.01/call, plus input/search/output tokens, taxes; $5 is a planning target, not hard provider cap. 
- Results persisted atomically in ~/.mrbob-dashboard/trend-radar/daily-openai; UI automatically loads latest success, Muat hasil reads disk without API, failed latest run flagged. URL must appear in tool sources or annotations, freshness checked against AI-reported dates, duplicate title removed. Source date not independently verified; cannot guarantee social-native discovery or confirmed viral status. No Gemini/Apify, no DB/auth/RLS/production changes.
- New Node tests cover WIB, distinct keys, citation filtering, duplicate and stale/future dates, invalid response. Source readback verified; tests, typecheck, real web search response, launchd registration, and visual QC not executed on owner machine. Scheduler inactive until owner installs it.

## Phase 10D.3 — Strict Viral Radar (owner feedback)
- No evergreen, generic ideas, ordinary calendar moments, audio focus, partisan/SARA/sensitive promotion, or quota filling. Three categories: repeated viral content formats, actively discussed news, breakout internet phenomena. Research broadly, then adapt naturally for English-course audience. Examples are guidance only, not current-trend claims.
- V2 report requires understandable context, why-now signal, AI brand-safe/current flags, category-specific evidence type, at least two distinct cited URLs (different hosts or distinct social post permalinks), and evidence dates within today or preceding two WIB calendar dates. Zero findings is a valid success. AI evidence statements, independence, dates, safety and actual viral status still require human source review; parser checks structure, URL provenance and dates, not source semantics.
- UI shows context immediately, explanation/evidence before adaptation, old V1 results excluded, older V2 reports flagged as not today's research. Existing daily reservation, five-tool limit and key separation unchanged. No extra provider call or scheduler/cloud/database changes. Updated network-free test cases; execution and authenticated UI/API smoke still pending.

## Phase 10E.1 — TikTok-first discovery preparation
- Owner submitted Discovery scope; app status Pending. Legacy OpenAI Web Search scheduled entrypoint now exits without provider calls; internal Deep Insight unchanged. Local cleanup via node scripts/trend-radar-daily.mjs --uninstall.
- New read-only opt-in probe scripts/tiktok-discovery-probe.mjs and network-free test cases. Published v1.3 contract uses trending_list and video_list, country ID, 1DAY, up to 5 eligible hashtags and 100 deduplicated video references, max two requests per probe. Portal paths differ, actual authorization and schema compatibility remain untested. The video endpoint returns IDs/share/embed links, not sufficient content semantics or individual engagement metrics; do not invent them or treat ranking as FYP frequency.
- SPV preview displays pending/actual snapshot, not old Web Search results or artificial trends. No OpenAI call. Cloud storage SQL draft and Supabase Cron/Edge Function activation plan in docs/redesign/trend-radar-tiktok-cloud.md; not applied/deployed. No migration or scheduler created, no OAuth callback implemented yet.
- Approval gate: authorized token and advertiser ID, confirm endpoint and payload, verify TikTok permitted processing/retention, then implement cloud worker and AI only if adequate authorized metadata. No live external API call, typecheck, local runtime test or provider quality validation executed.

## Phase 11A — Anggota directory (owner ACC)
- Preview /preview-dashboard/anggota-v3, default team-grouped directory (Leader first among active accounts), compact avatar/name/job rows, search, no repeated analytics cards, no grid/table toggle. Desktop groups side by side at lg; mobile vertical. Unassigned/admin and inactive accounts retained where authorized. Header count represents visible accounts, not only daily reporters.
- Selected member uses existing Radix DialogContent, constrained to 560px desktop/fullscreen mobile, shared CircularProgress and Meter. Main KPI ring; smaller to-do and Output ACC bars; Ringkasan/KPI/Aktivitas/Akun tabs. Existing date, score, avatar, progress, UI token and auth utilities. Focus returns to selected row. Existing dashboard aggregate stats for active non-admin accounts; active period only. Validated-only KPI from susunPeringkat and existing effective follower target helper; no discipline fallback, no score cap in printed value, absent KPI shown as dash. Distinguish from automatic-first scorecard. Output waiting count from actual completed typed todos with approval menunggu; missing/truncated count shown as dash. No inferred waiting count from subtraction. 
- Member redirected, Leader query and returned rows restricted to own team (or own account when no team); RLS remains in force. Account tab and admin link only for super_admin. Admin email not sent to Leader. Existing account changes (add/edit/reset/activate/delete) remain in original /anggota; no write handlers in preview. Activity tab opens actual member to-do preview and existing report/QC modules; latter links are module-level, not prefiltered. No new database schema or permission changes, no production route replacement.
- Shared AppShell maps /anggota to preview only. Source readback checked. Typecheck, authenticated role/runtime smoke, and owner visual QC still pending; no claim of successful runtime tests. Next after ACC/QC: Leaderboard then remaining secondary pages.

## Phase 11B — Leaderboard (owner ACC)
- Preview /preview-dashboard/leaderboard-v3. Existing shared AppShell, PageHeader, Avatar, Select, Tabs and SPV3 tokens; no changes to production route. Wide desktop 70:30 podium/rank list, intermediate desktop 60:40 for readability, stacked mobile. Both panels stretch equally with aligned headers and padded content; podium blocks bottom-aligned, heights 138/100/68 px for ranks 1/2/3, actual avatars or initials. Rank list shows photo, name, team, score, and actual rank. No repeated podium member, no summary cards or gradients. Both sections link to selected-period Scorecard preview.
- Existing validated-only susunPeringkat calculation; effective follower target helper matches Anggota V3 and KPI preview. Team filter recomputes ranking in the chosen scope; ties preserve competition ranks (1,1,3) and share correct podium rank group, not position by index. Only positive scores qualify for podium; if none, show ranked list. If all participants are on podium, omit empty remaining-list container. No numeric score cap.
- Existing authenticated SELECT and RLS; SPV authorized members, Leader own team, Staff own score only (no meaningless personal rank/podium). No DB writes, formula/auth/RLS edits, API usage, deployment or main merge. Readback verified; local typecheck and authenticated visual/runtime QC remain pending.

### Final Phase 11B corrections
- Owner's localhost showed all scores zero, which previously hid the podium. c4b3228 retains all three empty podium positions and the remaining list; unvalidated ranks displayed as dash. b29485d changes desktop split to 60:40 with a 290px list minimum; mobile remains stacked. Formula unchanged.

## Phase 11C — Panduan KPI (owner ACC)
- Preview /preview-dashboard/panduan-v3; authenticated shared AppShell, preview-only nav mapping, light/dark, four compact tabs (Rumus skor, Grade, Project, Validasi). Existing guide rules preserved, including grade thresholds, min-target-zero rule, empty realization, weekly project timing and no leader self-validation.
- Interactive client-only example for max indicators, defaults 20 target / 18 actual / 25% weight, yielding 90 indicator score and 22.5 weighted contribution. Calls unchanged skorIndikator/skorAkhir helpers, accepts finite valid inputs, permits above-100 scores, labels weighted result as one indicator not total KPI. No persistence, provider calls, DB changes, or production route changes.
- Desktop formula and calculator side by side, mobile stacked; compact other tabs with content-width limit. Source readback checked, local typecheck/runtime and owner visual QC pending. Next Phase 11D Pengaturan.

### Phase 11C final layout
- b86b495: remove topic tabs and the special-rules display block per owner. Formula/simulator top row 60:40; grade/project/validation aligned below in one desktop row, stacked on mobile. Calculation engine unchanged.

## Phase 11D — Pengaturan (owner ACC)
- /preview-dashboard/pengaturan-v3, authenticated own-profile only, shared SPV3 AppShell/PageHeader/Avatar/Button/Input. Desktop 50:50: profile and theme stacked left, security right; mobile vertical. Profile displays current own name, avatar, email, role and team. Light/dark thumbnail buttons share AppShell theme state through context; sidebar theme control stays in sync. Preview-only theme state, not persistent account preference; legacy system-theme choice remains available at /pengaturan.
- Password example inputs support visibility toggle and live minimum-eight-character/matching confirmation indicators; actual save and avatar upload disabled with explicit preview copy and link to existing active settings. No credentials transmitted or stored by this preview. Existing upload/password/sign-out logic untouched. No auth, RLS, database, production route or deployment changes.
- Source readback checked, local typecheck and runtime/visual QC pending. Phase 11 visual migration complete for planned pages; Phase 12 integration of existing operational handlers, role/permission QA, and release gates still required. TikTok Trend Radar remains pending provider approval.
