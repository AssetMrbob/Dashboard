# AGENTS.md — PERMANENT DESIGN SYSTEM LOCK & PROTOCOLS

> **STATUS: LOCKED & OFFICIALLY APPROVED (PHASE 08C, commit `ec78887`)**
> Tanggal Kunci: 1 Desember 2026
> Visual Authority: **Creative Marketing SPV Dashboard v3** (`/preview-dashboard/spv-v3`)  
> Standar Desain: Desain SPV V3 berbasis shadcn/ui adalah **Single Source of Truth** untuk seluruh aplikasi Creative Marketing Dashboard. Tidak boleh ada eksplorasi visual atau konsep alternatif baru.

---

## 1. HIERARKI OTORITAS DESAIN (DESIGN AUTHORITY HIERARCHY)

Setiap agen AI (Claude, Antigravity, Cursor, dsb.) atau pengembang yang mengerjakan aplikasi ini **WAJIB** mengikuti hierarki prioritas absolut berikut:

1. **Implementasi Terkini SPV V3** (`src/components/spv3/*`, `src/components/ui/*`, `src/app/preview-dashboard/spv-v3/*`).
2. **Token Desain & Reusable Components** (`src/components/spv3/theme.css`, `globals.css`).
3. **Dokumentasi Resmi Desain Sistem** (`docs/design-system/spv-v3.md`).
4. **Baseline Visual Acceptance Screenshot** (`docs/design-system/baseline/*`).
5. *Referensi Figma / desain lama*: Hanya untuk inspirasi historis, **TIDAK BOLEH** menimpa implementasi yang telah disetujui.

Jika ada instruksi atau spesifikasi lama yang bertentangan dengan implementasi SPV V3 yang sudah disetujui, **implementasi SPV V3 adalah pemenang mutlak**.

---

## 2. ATURAN & BATASAN KETAT (NON-NEGOTIABLE CONSTRAINTS)

1. **Dilarang Mendesain Ulang (No Redesign)**:
   - Eksplorasi konsep telah selesai. Jangan membuat tata letak, palet warna, tipografi, atau gaya kartu baru.
   - Semua halaman baru atau migrasi halaman lama wajib menggunakan komponen yang sudah ada di `@/components/spv3/*` dan `@/components/ui/*`.
2. **Fondasi Teknis Wajib**:
   - **shadcn/ui** (dengan penyesuaian token SPV v3, bukan default styling shadcn abu-abu/hitam).
   - **Recharts** (kurva monotone halus, sumbu Y mulai dari 0, kontras tinggi di mode terang & gelap).
   - **Motion** (`motion/react` dengan durasi dan kurva easing terstandarisasi di `src/components/spv3/motion.ts`).
   - **Lucide Icons** (stroke 1.8–2.2, seragam).
   - **Tailwind CSS**.
   - **Centralized Light & Dark Theme Tokens** via `data-spv3` di `src/components/spv3/theme.css`.
3. **Identitas Warna Turkish Blue**:
   - Brand Utama: `#13C4E9` (`--s3-brand`) pada kedua tema; disetujui owner pada Phase 08C.
   - Action / CTA: `#13C4E9` (`--s3-action`) dengan teks gelap `--s3-on-action`; tautan menggunakan `--s3-action-text` yang kontras.
   - Status Semantik: Hijau `#15803d` (Aman/Valid), Oranye `#b45309` (Peringatan/Telat), Merah `#b42318` (Bahaya/Kosong).
   - Seluruh grafik komposisi output memakai palet brand monokromatik dari `#13C4E9` melalui `src/lib/output-composition-colors.ts`. Warna semantik hanya dipakai untuk status yang relevan, bukan segmen grafik komposisi.
   - Implementasi portabel resmi: `@mrbob/design-system` v1.1.0, `mrbob-web-starter` v1.1.0, dan skill global `mrbob-ui`. Analitik operasional memakai label ringkas dan hanya menampilkan grafik yang membantu keputusan.
4. **Density & Proportion — Aturan Utama UI (owner approved, Phase 09F)**:
   - Hindari blank space berlebihan: ukuran container mengikuti isi, jangan menambah tinggi/ruang kosong hanya untuk dekorasi. Semua elemen terkait harus berdekatan, mudah dipindai, dan proporsional.
   - Kelompokkan metrik sejenis dalam satu strip compact bila lebih efisien; gunakan container terpisah untuk metrik berbeda. Panel satu baris harus stretch dan sama tinggi, dengan isi terpusat vertikal. Jangan memaksa banyak donut atau kartu terpisah jika angka saja sudah cukup.
   - Default gap elemen terkait 6–12px, padding compact 10–16px (sesuaikan isi dan aksesibilitas); hindari justify-between tanpa batas untuk pasangan angka/visual. Desktop fluid, mobile responsif tanpa overflow halaman; jangan mengorbankan keterbacaan atau target sentuh.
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

## 3. REGISTRI KOMPONEN RESMI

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
2. Jangan mengimpor komponen dari prototype versi lama (`v1`, `v2`, atau Figma mentah).
3. Ikuti protokol pengujian pada bagian 2.5 sesuai risiko dan cakupan perubahan.
4. Semua commit harus deskriptif dan menjaga kestabilan build produksi.

## 6. Standar PageHeader global (Phase 09B.2 hotfix)

- Gunakan header bersama `src/components/spv3/page-header.tsx` pada halaman preview SPV V3; terapkan standar yang sama saat halaman lain dimigrasi. Jangan ubah layout yang sudah ACC atau rute produksi hanya untuk penyeragaman ini.
- Judul harus singkat (1–3 kata), misalnya **Daily Report**, **Team Report**, **Dashboard**, **To-do List**, **KPI Target**, **Weekly Target**. Hilangkan eyebrow seperti “KERJA HARIAN · DATA AKTUAL”.
- Subtitle hanya tanggal bila relevan. Status development, fixture, dan live masuk `PreviewIndicator` terpisah dari judul/subtitle. Gunakan tipografi dan spacing `PageHeader` yang sama di semua preview.

## 7. Memori proyek dan handover lintas agent

Dokumen akar repository adalah konteks bersama Codex, Claude Code, Antigravity, ChatGPT, dan pengembang lain. Baca `AGENTS.md` dan `HANDOVER.md` sebelum bekerja; baca dokumen lain sesuai subtask. **File ini satu-satunya sumber aturan proyek.** `CLAUDE.md` dan `.agents/rules/project-memory.md` hanya penghubung untuk pemuatan aturan oleh agent masing-masing; jangan menyalin aturan ke sana. `PROJECT_STATE.md` memuat status terverifikasi, `TASK_QUEUE.md` pekerjaan terbuka, `HANDOVER.md` checkpoint operasional terkini, `DECISIONS.md` keputusan permanen, dan `CHANGELOG.md` riwayat perubahan. `docs/redesign/HANDOVER.md` adalah arsip fase desain, bukan status sesi terkini. Aturan desain tetap mengacu pada hierarki di bagian 1 dan `docs/design-system/spv-v3.md`.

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
- Jangan menyimpan credential, API key, token, atau password dalam dokumen. Pertahankan workflow dan sistem desain yang disetujui. Pemeriksaan keamanan tetap wajib untuk bagian yang terdampak; visual QC oleh owner bersama ChatGPT, tanpa screenshot otomatis kecuali diminta.
- Vercel Ignored Build Step hanya boleh melewati build bila diff dari deployment sukses terakhir dapat diverifikasi dan **semua** path berubah persis ada dalam allowlist dokumen memori/aturan agent di `DECISIONS.md`. Jika SHA/diff tidak tersedia, kosong, atau ada satu path lain (termasuk source, migration, dependency, atau konfigurasi), build wajib berjalan. Jangan menonaktifkan auto-deploy secara global; uji kasus dokumen saja, aplikasi saja, dan campuran setiap kali aturan ini berubah. Simpan checkpoint dokumentasi berkala di feature branch, tetapi kelompokkan integrasinya; saat deployment aplikasi terdahulu masih berjalan, tunggu statusnya sebelum merge dokumentasi agar guard tidak membangun ulang perubahan aplikasi yang sama.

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
11. Aset statis baru di `public/` dikompres (WebP/AVIF untuk foto, target < 300 KB per gambar). Dependency server berat dicek dampaknya pada ukuran function sebelum ditambahkan.
