# AGENTS.md — DYNAMIC DESIGN AUTHORITY & PROTOCOLS

> **STATUS: Dynamic Design Authority — Production First (13 Desember 2026)**
> Source code deployment production aktif adalah single source of truth identitas visual aplikasi. Versi prototype, palet, layout, komponen, dan screenshot lama adalah referensi historis, bukan penguncian permanen.

---

## 1. OTORITAS DESAIN DINAMIS

1. Sebelum mengimplementasikan fitur UI, identifikasi deployment production aktif dan commit sumbernya; audit halaman, token, komponen, tipografi, navigasi, interaksi, light/dark, dan responsivitas yang relevan. Catat jika checkout lebih lama atau lebih baru.
2. Reuse visual language dan komponen production yang sesuai. Gunakan skill `premium-ui-ux` sebagai panduan utama UI/UX. Skill `mrbob-ui` bukan aturan wajib.
3. Improvement dan eksplorasi UI/UX diizinkan dalam scope fitur jika meningkatkan usability serta konsisten dengan identitas aplikasi. Jangan memaksakan komponen lama bila solusi yang lebih baik diperlukan.
4. Perubahan desain yang disetujui owner dan masuk production otomatis menjadi referensi terbaru. Jika production tertinggal dari perubahan yang sudah disetujui owner, catat perbedaannya; jangan mengembalikan desain ke versi lama secara sembarangan.
5. Jangan redesign global atau mengubah halaman di luar scope tanpa persetujuan owner. Dokumen `docs/design-system/spv-v3.md` dan baseline visual mencatat implementasi pada masanya; keduanya tidak mengalahkan production atau keputusan owner terbaru.

---

## 2. ATURAN & BATASAN KETAT (NON-NEGOTIABLE CONSTRAINTS)

1. **Konsistensi UI dalam scope**:
   - Audit production terbaru sebelum fitur baru. Ikuti pola yang berlaku dan dokumentasikan penyimpangan yang disengaja.
   - Boleh membuat atau memperbaiki komponen dalam scope bila reuse komponen lama tidak memenuhi kebutuhan.
2. **Fondasi teknis yang tersedia**:
   - shadcn/ui, Recharts, Motion, Lucide, Tailwind, dan token tema existing adalah pilihan implementasi saat ini, bukan kontrak desain permanen. Gunakan sesuai kebutuhan fitur dan production terbaru.
3. **Identitas visual saat ini**:
   - Token Turkish Blue dan komponen SPV V3 masih dipakai pada bagian aplikasi tertentu. Nilai dan pola aktual di source production berlaku sampai digantikan oleh perubahan owner yang disetujui dan dirilis.
   - Jangan hardcode alternatif visual yang tidak konsisten. Status semantik harus tetap menyampaikan makna dengan kontras memadai.
4. **Density & Proportion — panduan saat ini (Phase 09F, bukan layout lock)**:
   - Hindari blank space berlebihan: ukuran container mengikuti isi, jangan menambah tinggi/ruang kosong hanya untuk dekorasi. Semua elemen terkait harus berdekatan, mudah dipindai, dan proporsional.
   - Kelompokkan metrik sejenis dalam satu strip compact bila lebih efisien; gunakan container terpisah untuk metrik berbeda. Panel satu baris harus stretch dan sama tinggi, dengan isi terpusat vertikal. Jangan memaksa banyak donut atau kartu terpisah jika angka saja sudah cukup.
   - Pada halaman yang masih mengikuti pola Phase 09F, gap elemen terkait sekitar 6–12px dan padding compact 10–16px (sesuaikan isi dan aksesibilitas); hindari justify-between tanpa batas untuk pasangan angka/visual. Desktop fluid, mobile responsif tanpa overflow halaman; jangan mengorbankan keterbacaan atau target sentuh.
   - Owner harus melihat prototype visual langsung untuk perubahan layout yang memerlukan ACC; hindari penjelasan panjang sebagai pengganti prototype. Pertahankan workflow, data, dan logika existing di luar scope permintaan owner.
5. **Protokol Visual QC & Pengujian**:
   - Visual QC dilakukan oleh owner bersama ChatGPT; Codex fokus pada implementasi.
   - Revisi UI minor cukup `npm run typecheck`, `git diff --check`, dan satu targeted runtime smoke test. Gunakan output terminal dan laporan singkat.
   - Jangan jalankan full regression, production build, full browser matrix, atau screenshot otomatis kecuali diperlukan karena risiko perubahan atau diminta owner. Jangan ulang audit yang sudah selesai dan jangan baca file yang tidak relevan.
   - Pengujian keamanan dan business logic tetap wajib jika bagian tersebut terdampak.
   - Full QA dilakukan pada milestone dan sebelum production release, termasuk desktop 1920px/1440px/1280px, mobile 360px/390px/430px, serta tema terang dan gelap.
6. **Integritas Bisnis & Keamanan Data**:
   - Jangan mengubah rumus KPI resmi aplikasi (`src/lib/dashboard.ts`, `src/lib/skor.ts`, `src/lib/kpi.ts`) tanpa instruksi owner.
   - Terapkan **Scoped Autonomy**: permintaan implementasi fitur atau perbaikan bug dari owner mengotorisasi perubahan frontend, backend, schema, migration, RPC, RLS, API, dan komponen pendukung yang secara langsung diperlukan. Ambil keputusan teknis dalam scope tanpa konfirmasi berulang; catat keputusan dan hasilnya.
   - Minta izin tambahan hanya untuk penghapusan data production di luar permintaan, perubahan formula KPI atau penilaian, hierarki role/permission utama, workflow bisnis di luar scope, migration destruktif atau berisiko kehilangan data, biaya tambahan, perluasan akses data di luar kebutuhan fitur, atau dampak besar yang sulit dikembalikan.
   - Perubahan database dalam scope wajib aman, backward compatible, berprinsip least privilege, dan diuji sebelum diterapkan. Periksa riwayat migration environment tujuan agar tidak menjalankan migration dua kali.
   - Dilarang melakukan `git reset --hard` atau `git merge` ke branch `main`.

---

## 3. INVENTARIS KOMPONEN EXISTING (REFERENSI, BUKAN KEWAJIBAN)

| Kategori | Komponen | Lokasi File | Fungsi & Penggunaan |
|---|---|---|---|
| **Layout** | `MobileBottomNav` | `@/components/spv3/mobile-bottom-nav` | Navigasi bawah mengambang sticky mobile dengan 5 item utama. |
| **Layout** | `Section`, `StatGrid`, `TwoCol`, `Stack` | `@/components/spv3/kit` | Struktur layout modal analitis & halaman detail. |
| **Kartu** | `MetricCard` | `@/components/spv3/cards` | 5 kartu KPI utama (ketinggian seragam `min-h-[112px]`, vertically centered). |
| **Kartu** | `MemberCard` | `@/components/spv3/cards` | Ringkasan kinerja anggota tim dengan avatar, status, dan progress bar. |
| **Kartu** | `TeamCard` | `@/components/spv3/cards` | Perbandingan tim Sosmed vs Marketing. |
| **Kartu** | `InsightPanel` | `@/components/spv3/cards` | Daftar ringkas temuan analitis dengan titik tingkat keparahan. |
| **Grafik** | `SmoothAreaChart` | `@/components/spv3/charts` | Area chart Recharts monotone dengan gradient Turkish Blue. |
| **Grafik** | `DonutChart` | `@/components/spv3/charts` | Donut chart komposisi output dengan ring interaktif & legenda klik. |
| **Grafik** | `ReportingTimeline` | `@/components/spv3/reporting-timeline` | Matriks heatmap riwayat kedisiplinan & jam pengiriman laporan. |
| **Grafik** | `DisciplineComparison` | `@/components/spv3/discipline-comparison` | Horizontal comparison bar vs benchmark tim dalam poin persentase (`pp`). |
| **Grafik** | `CircularProgress` | `@/components/spv3/circular-progress` | Indikator radial to-do hari ini & skor disiplin. |
| **Grafik** | `Sparkline` | `@/components/spv3/sparkline` | Tren mikro mini 7-15 hari tanpa sumbu. |
| **Dialog** | `DetailHost`, `useDetail` | `@/components/spv3/detail-host`, `detail-context` | Satu modal analitis terpusat dengan riwayat tumpukan & kembali. |
| **UI Form** | `Button` | `@/components/ui/button` | Tombol terstandarisasi (`primary`, `secondary`, `ghost`, `danger`, `link`). |
| **UI Form** | `Input` | `@/components/ui/input` | Input teks dengan token border & focus ring Turkish Blue. |
| **UI Form** | `Select` | `@/components/ui/select` | Dropdown kustom Radix dengan trigger & content bertema SPV v3. |
| **UI Form** | `Tabs` | `@/components/ui/tabs` | Segmented control tabs dengan background kartu aktif. |
| **Tampilan** | `Avatar` | `@/components/ui/avatar` | Avatar dengan fallback inisial otomatis (menghilangkan prefix "Anggota"). |
| **Tampilan** | `Pill` | `@/components/spv3/kit` | Badge status dengan warna semantik (`brand`, `ok`, `warn`, `bad`, `neutral`). |
| **Tampilan** | `CountUp` | `@/components/spv3/count-up` | Animasi hitung angka bertahap halus saat kartu muncul. |

---

## 4. RUTE KATALOG PENGEMBANG (DEV-ONLY)

- Dokumentasi komponen interaktif dapat diakses pada:  
  **`/dev/design-system`**  
  *(Otomatis menghasilkan HTTP 404 pada lingkungan produksi via `if (process.env.NODE_ENV === "production") notFound();`)*.
- Prototipe lengkap aplikasi:  
  **`/preview-dashboard/spv-v3`** (Mode Terang)  
  **`/preview-dashboard/spv-v3?tema=gelap`** (Mode Gelap)

---

## 5. INSTRUKSI UNTUK AGEN SELANJUTNYA

Ketika Anda menerima tugas terkait dashboard ini:
1. Baca file ini (`AGENTS.md`) dan `HANDOVER.md` sebelum bekerja; baca `docs/design-system/spv-v3.md` bila subtask menyentuh UI/desain.
2. Audit production terbaru dan gunakan skill `premium-ui-ux`; prototype dan Figma lama hanya dipakai bila relevan dan tidak mengalahkan production atau persetujuan owner terbaru.
3. Ikuti protokol pengujian pada bagian 2.5 sesuai risiko dan cakupan perubahan.
4. Semua commit harus deskriptif dan menjaga kestabilan build produksi.

## 6. Catatan PageHeader historis (Phase 09B.2 hotfix)

- `src/components/spv3/page-header.tsx` dipakai pada preview SPV V3 saat Phase 09B.2. Saat mengembangkan halaman baru, pilih header sesuai source production terbaru. Jangan ubah halaman lain hanya untuk penyeragaman.
- Judul harus singkat (1–3 kata), misalnya **Daily Report**, **Team Report**, **Dashboard**, **To-do List**, **KPI Target**, **Weekly Target**. Hilangkan eyebrow seperti “KERJA HARIAN · DATA AKTUAL”.
- Subtitle hanya tanggal bila relevan. Status development, fixture, dan live masuk `PreviewIndicator` terpisah dari judul/subtitle. Gunakan tipografi dan spacing `PageHeader` yang sama di semua preview.

## 7. Memori proyek dan handover lintas agent

Dokumen akar repository adalah konteks bersama Codex, Claude Code, Antigravity, ChatGPT, dan pengembang lain. Baca `AGENTS.md` dan `HANDOVER.md` sebelum bekerja; baca dokumen lain sesuai subtask. **File ini satu-satunya sumber aturan proyek.** `CLAUDE.md` dan `.agents/rules/project-memory.md` hanya penghubung untuk pemuatan aturan oleh agent masing-masing; jangan menyalin aturan ke sana. `PROJECT_STATE.md` memuat status terverifikasi, `TASK_QUEUE.md` pekerjaan terbuka, `HANDOVER.md` checkpoint operasional terkini, `DECISIONS.md` keputusan permanen, dan `CHANGELOG.md` riwayat perubahan. `docs/redesign/HANDOVER.md` adalah arsip fase desain, bukan status sesi terkini. Aturan desain mengacu pada otoritas dinamis di bagian 1; `docs/design-system/spv-v3.md` adalah catatan historis yang dapat membantu audit.

### Sebelum dan selama pekerjaan

1. Sebelum melanjutkan handover, `git fetch` lalu verifikasi commit terbaru `origin/main`, branch aktif, `git status`, commit terakhir, dan perubahan belum di-commit. Bandingkan fakta repository dengan `HANDOVER.md`; checkpoint adalah petunjuk pemulihan, bukan otoritas yang mengalahkan Git atau status database/deployment aktual. Periksa `git worktree list` dan status worktree terkait; koordinasikan kepemilikan file saat beberapa agent bekerja bersamaan. Git yang bersih tidak membuktikan file bebas dikerjakan agent lain.
2. Bagi pekerjaan besar menjadi subtask kecil di `TASK_QUEUE.md` dengan owner/agent, branch, file, status, dan acceptance check. Kerjakan pada feature branch; jangan commit perubahan milik agent lain. Jangan melakukan `git reset --hard`, force push, atau merge langsung ke `main`.
3. **Simpan checkpoint mandiri tanpa menunggu instruksi owner:** segera setelah setiap subtask, dan selama subtask panjang paling lambat tiap 30 menit kerja aktif. Simpan juga sebelum pekerjaan besar/berisiko, perpindahan agent, pause, penutupan sesi, atau saat context/usage limit mendekat. Verifikasi sesuai risiko, commit perubahan kode/dokumen yang sudah koheren pada feature branch dengan pesan deskriptif, lalu perbarui `TASK_QUEUE.md` dan `HANDOVER.md` saat itu juga. Jika kode belum aman untuk di-commit, catat file/perubahan yang belum di-commit beserta alasannya; jangan mengklaim subtask selesai. Bila terputus mendadak, checkpoint berkala terakhir menjadi titik pemulihan.
4. Setiap checkpoint `HANDOVER.md` wajib mencatat waktu dan agent, tujuan, branch/commit/status Git, perubahan kode dan file, progress/subtask selesai-belum selesai, perubahan database, migration beserta environment dan status penerapannya, perintah serta hasil pengujian (atau belum dijalankan), blocker/error, risiko, langkah berikutnya yang spesifik, status deployment, dan tindakan yang tidak boleh diulang. Perbarui nilai yang ada, bukan menumpuk catatan sesi. Jangan menulis rahasia.
5. Pisahkan keputusan permanen ke `DECISIONS.md`, riwayat ke `CHANGELOG.md`, dan status terkini ke `PROJECT_STATE.md`/`HANDOVER.md`. Tandai checkpoint atau antrean yang obsolete, ganti status lama, dan hapus rincian sesi yang tidak lagi membantu pemulihan. Catat hasil tes hanya jika dijalankan. Jalankan pengujian, build, dan deployment hanya bila diperlukan oleh risiko perubahan atau milestone; untuk dokumentasi saja, pemeriksaan dokumen dan diff cukup.

### Recovery dan proteksi

- Agent penerus membaca `HANDOVER.md` setelah memeriksa `main` terbaru, mencocokkannya dengan Git serta keadaan database/deployment aktual bila relevan, lalu memverifikasi checkpoint terakhir. Jika pekerjaan sudah selesai oleh agent lain, tandai selesai dan jangan implementasikan ulang. Jika checkpoint tidak relevan, tandai obsolete dan perbarui langkah berikutnya. Jika environment tidak dapat diperiksa, tulis **belum diverifikasi**, bukan menebak status migration atau deployment.
- Terapkan Scoped Autonomy pada bagian 2.6 untuk seluruh agent. Permintaan fitur/bug owner adalah otorisasi atas pekerjaan teknis yang langsung diperlukan; jangan meminta konfirmasi ulang bila scope jelas. Dokumentasikan keputusan teknis di `DECISIONS.md` bila berlaku permanen dan laporkan hasil setelah selesai.
- Sebelum migration, periksa riwayat migration pada environment tujuan; migration yang sudah diterapkan tidak boleh dijalankan lagi. Jangan menimpa perubahan agent lain, mengubah formula KPI tanpa instruksi owner, mengaktifkan fitur tanpa acceptance test, atau deploy production pada setiap checkpoint.
- Jangan menyimpan credential, API key, token, atau password dalam dokumen. Pertahankan workflow dan visual language production terbaru serta keputusan owner yang sudah disetujui. Pemeriksaan keamanan tetap wajib untuk bagian yang terdampak; visual QC oleh owner bersama ChatGPT, tanpa screenshot otomatis kecuali diminta.
- Vercel Ignored Build Step hanya boleh melewati build bila diff dari deployment sukses terakhir dapat diverifikasi dan **semua** path berubah persis ada dalam allowlist dokumen memori/aturan agent di `DECISIONS.md`. Pada branch preview baru yang belum punya deployment sukses, pembanding diambil dari merge-base dengan `main`. Jika SHA/merge-base/diff tidak tersedia, kosong, atau ada satu path lain (termasuk source, migration, dependency, atau konfigurasi), build wajib berjalan. Jangan menonaktifkan auto-deploy secara global; uji kasus dokumen saja, aplikasi saja, dan campuran setiap kali aturan ini berubah. Simpan checkpoint dokumentasi berkala di feature branch, tetapi kelompokkan integrasinya; saat deployment aplikasi terdahulu masih berjalan, tunggu statusnya sebelum merge dokumentasi agar guard tidak membangun ulang perubahan aplikasi yang sama.

## 8. Deployment Efficiency Protocol (permanen, 14 Des 2026)

Berlaku untuk Codex, Claude Code, Antigravity, ChatGPT, dan pengembang lain. Tujuan: menjaga Vercel Deployment Storage team `creative-mrbob` di bawah batas tanpa mengganggu production. Keputusan rinci dan angka audit ada di `DECISIONS.md`.

### Sebelum push
1. **Uji lokal dulu.** Jalankan pemeriksaan sesuai risiko (bagian 2.5) di mesin lokal/sandbox. Preview Vercel bukan alat debug; jangan push berulang hanya untuk melihat apakah build lulus.
2. **Satu push per titik uji.** Kumpulkan commit lalu push sekali. Rangkaian push beruntun ke branch yang sama menghasilkan build yang dibatalkan dan build ganda.
3. **Dokumentasi dan checkpoint internal tidak butuh preview.** Simpan checkpoint dokumen di commit lokal atau gabungkan dengan push perubahan aplikasi berikutnya. Jangan membuat branch baru yang hanya berisi dokumen memori bila bisa digabung ke PR yang sudah ada.
4. **Cek siapa yang sedang deploy.** Sebelum push/merge, periksa deployment yang sedang `BUILDING`/`QUEUED` di project dan branch agent lain (`git for-each-ref --sort=-committerdate refs/remotes/origin`). Jangan memicu build untuk SHA yang sama dari dua agent.

### Selama release
5. **Satu SHA, satu deployment production.** Jangan redeploy, `vercel --prod`, atau promote ulang SHA yang sudah `READY` di production. Branch selain `main` tidak boleh dideploy ke target production.
6. **Rilis production paralel dikoordinasikan.** Bila ada release yang sedang berjalan (mis. Meeting AI), agent lain menunggu sampai deployment selesai dan terverifikasi sebelum merge ke `main`.
7. **Ignored Build Step existing dipertahankan** (`node scripts/vercel-ignore-memory-docs.mjs`, bagian 7). Jangan melonggarkan allowlist, membuatnya fail-open, atau mematikan auto-deploy global tanpa ACC owner.

### Pembersihan
8. Penghapusan deployment hanya dengan ACC owner per daftar, setelah laporan kandidat dan estimasi penghematan. Selalu lindungi: deployment production aktif, minimal tiga SHA production terakhir yang berbeda, preview terbaru setiap branch yang masih aktif atau dipakai agent lain, dan deployment apa pun yang masih punya alias/domain. Gunakan mode aman (`vercel remove --safe`) agar deployment beralias tidak terhapus.
9. Dilarang menghapus source code, database, project Vercel, environment variables, data production, atau mengaktifkan layanan berbayar tanpa ACC owner.
10. Retention Policy project mengikuti nilai di `DECISIONS.md`; perubahan nilai butuh ACC owner.

### Ukuran build
11. Branch `dependabot/**` tidak membuat preview Vercel (`vercel.json` `git.deploymentEnabled`); pembaruan paket diuji oleh CI GitHub Actions, dan versi baru dibangun saat masuk `main`.
12. Aset statis baru di `public/` dikompres (WebP/AVIF untuk foto, target < 300 KB per gambar). Dependency server berat dicek dampaknya pada ukuran function sebelum ditambahkan.

## 9. Bersih-bersih setelah selesai (permanen, 24 Des 2026)

Berlaku untuk semua agent (Claude, Codex, ChatGPT, Antigravity) dan pengembang. Tujuan: GitHub, Vercel, Supabase, dan folder lokal Owner tidak penuh oleh sisa kerja.

1. **Branch**: setelah PR di-merge (atau ditutup), hapus branch remote-nya saat itu juga. Branch tanpa commit baru selama 7 hari dan isinya sudah ada di `main` boleh dihapus agent mana pun.
2. **Preview Vercel**: setelah branch di-merge/dihapus, hapus preview deploy branch itu (`vercel remove <id> --safe`). Yang selalu dilindungi tetap mengikuti bagian 8 nomor 8 (production aktif, 3 SHA production terakhir, preview terbaru branch aktif, deploy beralias).
3. **Worktree & folder lokal**: worktree, clone sementara, salinan, skrip `.command`/`.sh` sekali pakai, `.patch`, log, dan file daftar buatan agent dihapus begitu tugasnya selesai (`git worktree remove`, lalu `git worktree prune`). Jangan tinggalkan folder baru di `WEBSITE BARU` tanpa dicatat di laporan.
4. **Data uji di database produksi**: hindari membuat data uji di produksi. Bila terpaksa, beri penanda jelas (`[TES]`, `(UJI)`), catat id-nya, dan hapus di akhir tugas yang sama beserta turunannya (notifikasi, booking, komentar, file storage). Jangan hapus data asli.
5. **Laporan**: setiap Catatan Serah Terima menyebut apa yang dibuat untuk uji dan apa yang sudah dihapus. Yang belum bisa dihapus (misalnya karena izin) ditulis dengan daftar lengkapnya supaya Owner atau agent berikutnya bisa menuntaskan.
6. **Tidak pernah dihapus tanpa ACC Owner**: project Vercel/Supabase, database, environment variables, `Kunci Aplikasi Android`, folder project lain (mis. `BOBFESS`), dan apa pun yang belum pasti sisa kerja.
