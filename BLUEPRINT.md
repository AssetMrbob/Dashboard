# BLUEPRINT — Dashboard Workflow Creative (Phase 0–7)

Dokumen ini adalah sumber acuan tunggal untuk melanjutkan pembangunan di Antigravity.
Sumber asli: "Spesifikasi Phase 0 — Dashboard Workflow Creative" (30 Okt 2026). Semua keputusan di bawah sudah final kecuali ditandai **[TERBUKA]**.

Repo: `AssetMrbob/Dashboard` (Private). Pemilik/pemelihara: Bayu.

> **20 Nov 2026:** repo lama `timkontenmrbob-cloud/creative-dashboard-` tidak bisa diakses, jadi Phase 1 dibangun ulang dan Phase 2 dibangun di repo baru ini. Tabel `users` di blueprint diimplementasikan sebagai `profiles` (terhubung ke `auth.users`).

---

## 0. Cara memakai dokumen ini di Antigravity

1. Taruh file ini di root repo sebagai `BLUEPRINT.md`, sejajar dengan `README.md` dan `SETUP.md`.
2. Sebelum menulis kode apa pun, minta agent membaca: `BLUEPRINT.md`, `SETUP.md`, seluruh `supabase/migrations/*.sql`, `supabase/tests/`, dan `src/lib/auth*`.
3. Kerjakan **satu phase per sesi**. Jangan lompat phase; urutan ini disusun supaya tiap phase menghasilkan sesuatu yang langsung dipakai tim.
4. Aturan keras untuk setiap perubahan:
   - Akses data ditegakkan di **database (RLS)**, bukan hanya di UI. Setiap tabel baru wajib punya kolom pemilik + tim dan policy RLS, plus uji di `supabase/tests/rls_test.sql`.
   - Setiap migrasi baru bersifat additive (file baru di `supabase/migrations/`), jangan edit migrasi lama.
   - Upload gambar: kompres di browser, server menolak > 2 MB, hanya gambar.
   - Semua teks UI berbahasa Indonesia.
   - Tiap phase ditutup dengan: uji RLS lulus (`npm run test:rls`), `next build` lulus, dan kriteria "Selesai ketika" terpenuhi.
   - UI clean dan minimalis: satu aksi utama per layar, detail muncul saat diklik, tanpa elemen dekoratif yang tidak perlu.

---

## 1. Ringkasan produk dan keputusan

Web app internal untuk tim Creative Marketing. Semua pekerjaan pindah ke sini: to-do, target, kalender konten, daily report, dan KPI. Notion dan Google Sheet hanya dipakai sekali untuk migrasi. Tim tidak lagi mengetik angka KPI; angka terbentuk dari pekerjaan harian.

| Topik | Keputusan |
|---|---|
| Stack | Next.js 15 + Tailwind, Supabase (Postgres + Auth + Storage), Vercel, domain milik Bayu |
| Editor halaman | Editor blok ala Notion (ketik `/`), isi disimpan sebagai blok JSON |
| Kalender konten | Pindah total ke dashboard; migrasi Notion hanya 74 konten Oktober 2026 |
| Sumber data KPI | Dashboard saja; Google Sheet tidak dipakai lagi; hasil bisa diekspor PDF |
| To-do → KPI | 1 centang = 1 unit; belum dicentang tidak dihitung; to-do belum selesai pindah otomatis ke besok |
| Kategori to-do | Satu kolom "Jenis output" (dipakai KPI) + kategori bebas per orang |
| Target Mingguan | Tidak reset otomatis; member boleh membuat project sendiri |
| Performa IG | Metricool (paket Free) lewat scheduled task Claude + MCP, otomatis tiap pagi. Diputuskan Owner 25 Nov 2026 (opsi B2), menggantikan Instagram Graph API |
| Performa TikTok | Metricool lewat scheduled task yang sama (setelah TikTok disambungkan di Metricool). Input manual tetap ada sebagai cadangan |
| Daily report | Tombol kirim → buka WhatsApp dengan teks siap kirim ke grup report; batas 16.30; pengingat 16.00 lewat notifikasi dashboard (tanpa email) |
| Validasi KPI | Leader beri catatan atau ubah angka; validasi akhir oleh Bayu (termasuk KPI Bayu sendiri) |
| Status KPI | Exceeding ≥100, On Track 80–99, At Risk 60–79, Off Track <60 |
| Leaderboard | Satu ranking gabungan semua tim; semua anggota melihat nilai penuh |
| Insight AI | Scheduled task di langganan Claude, bukan API berbayar |
| Login | Email + password; akun dibuat Bayu; lupa password = Bayu reset (tanpa layanan email) |

---

## 2. Tim, role, dan hak akses

Tiga role: **Member** (hanya miliknya), **Leader** (seluruh timnya), **Super admin** Bayu (semua).

| Nama | Tim | Jabatan | Role | Isi to-do & daily report |
|---|---|---|---|---|
| Bayu | Semua | SPV Creative Marketing | Super admin | Tidak |
| Dewi | Sosmed | Leader Sosmed | Admin (leader) | Ya |
| Mario | Sosmed | Social Media Officer | Member | Ya |
| Cindy | Sosmed | Content Creator | Member | Ya |
| Sulton | Sosmed | Video Editor | Member | Ya |
| Zakki | Sosmed | Desain Grafis | Member | Ya |
| Ilham | Marketing | Leader Marketing | Admin (leader) | Ya |
| Reni (Desnita Dwireni) | Marketing | Content Creator Marketing | Member | Ya |
| Amar | Marketing | Video Editor | Member | Ya |
| Alin (Linda) | Marketing | Desain Grafis | Member | Ya |

Tidak masuk dashboard: Sonia (tidak aktif), Febriansyah (tidak aktif).

| Aksi | Member | Leader | Bayu |
|---|---|---|---|
| Lihat data sendiri | Ya | Ya | Ya |
| Lihat rekan satu tim | Tidak | Ya (timnya) | Ya (semua) |
| Lihat tim lain | Tidak | Tidak | Ya |
| Edit item orang lain | Tidak | Ya (timnya) | Ya |
| Atur target KPI | Tidak | Ya (timnya) | Ya |
| Validasi akhir KPI | Tidak | Ya (lihat catatan: validasi akhir tetap Bayu) | Ya |
| Tambah/hapus akun | Tidak | Tidak | Ya |
| Kalender konten | Tim Sosmed saja | Dewi | Ya |

Pengecualian: **Leaderboard** terbuka untuk semua anggota dengan nilai penuh (lintas tim).

---

## 3. Struktur data inti (11 tabel)

Setiap baris menyimpan pemilik dan timnya agar RLS bisa menegakkan "hanya lihat tim sendiri".

| Tabel | Isi utama | Relasi |
|---|---|---|
| `users` (implementasi: `profiles`) | nama, email, jabatan, role, tim | teams |
| `teams` | Sosmed, Marketing; leader | users |
| `periods` | tanggal mulai/selesai, status (berjalan/arsip) | — |
| `todos` | judul, tanggal, progress %, selesai, jenis output, kategori bebas, deadline, waktu selesai | users, content_items |
| `daily_reports` | tanggal, waktu kirim, catatan, problem, ringkasan to-do | users |
| `projects` | Target Mingguan: judul, status, deadline, target, realisasi, jenis (Campaign/lainnya), halaman editor | users |
| `content_items` | kalender konten + halaman editor | users (PIC), content_metrics |
| `content_metrics` | views, reach, like, komentar, share, save, ER, watch time, retensi, sumber (API/manual), tanggal tarik | content_items |
| `kpi_indicators` | per orang per periode: nama, bobot, target, satuan, arah Max/Min, sumber, aturan hitung | users, periods |
| `kpi_values` | realisasi otomatis, realisasi koreksi leader, bukti, catatan, status validasi | kpi_indicators |
| `audit_log` | siapa mengubah apa dan kapan | semua tabel |

Tabel pendukung yang ditambahkan di Phase 2: `output_types` (daftar jenis output per tim + perlu ACC atau tidak) dan `notifications` (notifikasi dalam dashboard).

Aturan: target KPI disalin otomatis dari periode sebelumnya saat periode baru dibuat, lalu leader menyesuaikan.

---

## 4. Periode KPI dan mesin skor

- Satu periode = **20 hari kerja** Senin–Jumat, **mulai Selasa, selesai Senin**. Target tidak dikurangi saat libur. Periode lama diarsipkan.

| Periode | Mulai | Selesai |
|---|---|---|
| Sebelumnya | Sel 15 Sep 2026 | Sen 12 Okt 2026 |
| Berjalan | Sel 13 Okt 2026 | Sen 9 Nov 2026 |
| Berikutnya | Sel 10 Nov 2026 | Sen 7 Des 2026 |
| Berikutnya | Sel 8 Des 2026 | Sen 4 Jan 2027 |

Rumus (persis dari sheet; sudah diverifikasi: rapor Cindy 15 Sep–12 Okt = 114,1):

```
Skor (Max)  = Realisasi / Target × 100
Skor Akhir  = Skor × Bobot / 100
Skor KPI    = Σ Skor Akhir
```

- Skor **tidak dibatasi 100** (target 6, realisasi 12 → skor 200).
- Indikator **Min**: target 0 dan realisasi 0 → skor 100; target ≠ 0 dihitung seperti Max.
- Grade (hanya di rapor PDF): A 93–100 ke atas, B 82–92, C 70–81.
- Ketepatan waktu project: Intime = 1, Ontime = 0,5, Overtime = 0. (Reni: H-2 = 1, H-1 = 0,5, H-0 = 0.)
- Indikator **akurasi revisi dikosongkan sementara**: tetap tampil di rapor dengan realisasi kosong, bobot tetap sama dengan Excel, kontribusi 0 sampai diisi. Kolom "Jumlah revisi" di kalender disiapkan tapi belum dipakai.
- Jenis sumber: **Otomatis** (sistem hitung, leader approve), **Semi-otomatis** (sistem isi angka awal, leader boleh ubah), **Manual** (pemilik isi + bukti link/catatan, lalu divalidasi).

---

## 5. Mapping indikator KPI per orang

Format: indikator — bobot — target — sumber. Semua angka dari periode 15 Sep–12 Okt 2026 (total bobot masing-masing = 100). Sudah di-seed lewat `supabase/seed/kpi_indicators.sql`.

### Cindy — Content Creator
- Naskah IG dealdone (grafis + reels) — 15 — 34 — Otomatis: kalender, platform IG, status Naskah ACC
- Naskah TikTok dealdone — 15 — 18 — Otomatis: sama, platform TikTok
- Ide konten baru / trend (min 1/minggu) — 10 — 4 — Otomatis: tanda "Ide baru / Trend"
- Creative campaign lolos approval — 5 — 1 — Otomatis: Target Mingguan jenis Campaign disetujui leader
- Konten berkualitas avg views ≥17k (IG 60%, TikTok 40%) — 10 — 100% — Rata-rata dari performa konten
- Hook retention 3 detik ≥30% — 10 — 31 — Performa konten; jika tidak otomatis, tim isi manual di performa konten
- Konten viral (IG >30K, TikTok >100K views) — 10 — 6 — Performa konten
- Min. 20 akun berkomentar per posting — 5 — 90 — Semi-otomatis: komentar dari API, dicek leader
- Kedisiplinan project — 10 — 100% — Otomatis: tanggal selesai vs deadline
- Daily report terisi — 10 — 20 — Otomatis: jumlah hari kirim

### Bayu — SPV
- Rata-rata KPI seluruh divisi — 20 — 93% — Otomatis: rata-rata skor tim
- Pertumbuhan follower bersih ≥10% vs tahun lalu — 10 — 990 — Instagram saja
- Engagement rate rata-rata — 5 — 7% — IG otomatis, TikTok manual
- Konten takedown/teguran (Min) — 5 — 0 — Otomatis: status Takedown di kalender
- Winning content sosmed — 10 — 6 — Otomatis: konten viral seluruh akun
- Winning content marketing (iklan) — 15 — 1 — Manual + link iklan
- Event marketing terlaksana — 5 — 1 — Manual
- Ide campaign lintas divisi dieksekusi — 5 — 1 — Semi-otomatis: Target Mingguan jenis Campaign
- Sesi coaching/mentoring — 10 — 5 — Manual
- Pemenuhan target produksi konten — 15 — 90% — Otomatis: terjadwal vs published
- Inisiatif SOP/workflow — 0 — 1 — Manual

### Dewi — Leader Sosmed
- Pertumbuhan follower bersih ≥10% — 20 — 990 — Instagram saja
- Konten dengan ER ≥4% — 20 — 100% — Otomatis dari performa konten
- Winning content seluruh tim — 15 — 6 — Otomatis dari performa konten
- Tidak ada konten takedown — 10 — 100% — Otomatis: status Takedown
- Ide kreatif tim (2 ide, 1 dieksekusi) — 15 — 2 — Semi-otomatis: Target Mingguan Campaign
- Kerja sama sesuai campaign bulanan — 10 — 100% — Manual + daftar collab/medpart
- Sesi coaching/feedback tim — 10 — 2 — Manual

### Mario — Social Media Officer
- Maintenance akun: upload harian, min 15 story/hari — 15 — 100% — Semi-otomatis: posting dari kalender + jumlah story dari IG API (**ditarik tiap hari**, story hilang setelah 24 jam)
- Pertumbuhan follower IG — 10 — 990 — Otomatis IG API
- Penambahan likes TikTok — 10 — 100.000 — Usulan otomatis dari likes video, divalidasi seperti KPI lain
- Posting IG dengan ER ≥4% — 5 — 26 — Otomatis dari performa konten
- Avg views Instagram ≥17k — 15 — 100% — Otomatis dari performa konten
- Avg views TikTok ≥17k — 15 — 100% — Performa konten (TikTok manual)
- Konten viral — 10 — 6 — Otomatis dari performa konten
- Report harian akun + to-do — 15 — 20 — Otomatis: Laporan Harian
- Evaluasi konten 2x/periode + 2 ide baru — 5 — 2 — Manual (link PPT) + tanda "Ide baru / Trend"

### Zakki — Desain Grafis
- Konten grafis dealdone — 15 — 22 — Otomatis: kalender, format Grafis/Carousel, PIC Eksekutor Zakki, Konten ACC
- Thumbnail IG dealdone — 15 — 12 — Otomatis: Status Thumbnail = Ready
- Request selesai ontime — 10 — 100% — Otomatis: to-do kategori Request vs deadline
- Ide visual/trend baru — 10 — 2 — Otomatis: tanda "Ide baru / Trend" PIC Zakki
- Konten IG ER ≥4% — 5 — 17 — Otomatis dari performa konten
- Konten grafis viral — 10 — 4 — Otomatis dari performa konten
- Visual impact (save + share ≥30) — 5 — 17 — Otomatis dari performa konten
- Kedisiplinan project — 10 — 100% — Otomatis
- Akurasi revisi (maks 1 revisi/desain) — 10 — 93% — Dikosongkan sementara
- Daily report — 10 — 20 — Otomatis

### Sulton — Video Editor
- Video IG dealdone — 15 — 12 — Otomatis: kalender, format Reels/Video, PIC Sulton, Konten ACC
- Video TikTok dealdone — 15 — 18 — Otomatis: platform TikTok
- Request selesai ontime — 10 — 100% — Otomatis
- Ide editing/trend baru — 10 — 2 — Otomatis: tanda "Ide baru / Trend" PIC Sulton
- Konten berkualitas avg views ≥17k (IG 60%, TikTok 40%) — 10 — 100% — Rata-rata dari performa konten
- Konten viral — 10 — 4 — Otomatis dari performa konten
- Penyelesaian project intime — 10 — 100% — Otomatis
- Akurasi revisi teknis — 10 — 95% — Dikosongkan sementara
- Daily report — 10 — 20 — Otomatis

### Ilham — Leader Marketing
- Konten iklan siap upload dari tim — 15 — 6 — Semi-otomatis: to-do/project jenis Iklan tim Marketing
- Winning content / winning ads — 20 — 1 — Manual + link iklan dan CTR
- Event/campaign marketing dieksekusi — 15 — 3 — Semi-otomatis: Target Mingguan Campaign
- Sesi evaluasi performa ads & creative — 15 — 1 — Manual
- Pengembangan skill tim — 10 — 100% — Manual
- Naskah konten marketing — 10 — 100% — Semi-otomatis: to-do jenis Naskah
- Lead campaign ≥200 per periode — 15 — 200 — Manual

### Reni — Content Creator Marketing
- Naskah iklan dealdone — 20 — 6 — Otomatis: to-do "Naskah Iklan" disetujui leader
- Naskah YouTube dealdone — 10 — 4 — Otomatis: to-do "Naskah YouTube" disetujui leader
- Request selesai ontime — 10 — 100% — Otomatis
- Ide marketing (iklan/campaign/event) — 10 — 2 — Semi-otomatis: Target Mingguan Campaign/Ide
- Akurasi revisi — 5 — 90% — Dikosongkan sementara
- Winning content (iklan CTR >1%) — 15 — 1 — Manual + link iklan dan CTR
- Evaluasi & optimasi konten/campaign — 10 — 100% — Manual + link laporan
- Penyelesaian project intime — 10 — 100% — Otomatis
- Lead campaign ≥200 — 10 — 200 — Manual

### Amar — Video Editor Marketing
- Video iklan dealdone — 20 — 6 — Otomatis: to-do "Video Iklan" disetujui leader
- Video YouTube dealdone — 15 — 4 — Otomatis: to-do "Video YouTube" disetujui leader
- Request selesai ontime — 10 — 100% — Otomatis
- Ide editing/trend baru — 10 — 2 — Semi-otomatis: tanda "Ide baru / Trend" di to-do
- Winning content (iklan CTR >1%) — 15 — 1 — Manual + link iklan dan CTR
- Penyelesaian project intime — 10 — 90% — Otomatis
- Akurasi revisi — 15 — 80% — Dikosongkan sementara
- File tertata (final, raw, project file) — 5 — 100% — Manual, dinilai leader

### Alin — Desain Grafis Marketing
- Desain request dealdone — 35 — 30 — Otomatis: to-do "Desain" disetujui leader
- Thumbnail YouTube dealdone — 0 — 4 — Otomatis: to-do "Thumbnail YouTube"
- Request selesai ontime — 10 — 100% — Otomatis
- Ide visual/trend baru — 20 — 2 — Semi-otomatis: tanda di to-do
- Referensi desain harian ke leader — 10 — 20 — Semi-otomatis: dicentang di Laporan Harian, dicek leader
- Kedisiplinan project — 10 — 100% — Otomatis
- Penurunan major revision — 15 — 100% — Dikosongkan sementara

**Catatan tim Marketing:** belum memakai kalender konten, output dihitung dari to-do. "Jenis output" to-do Marketing: Naskah Iklan, Naskah YouTube, Video Iklan, Video YouTube, Desain, Thumbnail YouTube. To-do jenis output **perlu disetujui leader** sebelum dihitung dealdone.

---

## 6. Kalender konten: struktur baru (untuk Phase 4)

Struktur lama Notion menghalangi KPI otomatis karena tidak ada PIC, kolom Pillar mencampur format dan tema (74 pilihan), dan tidak ada link postingan.

| Kolom | Isi | Fungsi |
|---|---|---|
| Judul | Teks | — |
| Platform | Instagram, TikTok, IG Story, YouTube (tab terpisah) | Tampilan kalender per platform |
| Format | Grafis, Carousel, Reels/Video, Story | Menentukan jenis KPI |
| PIC Eksekutor | Zakki, Sulton, atau anggota lain | Konten dihitung ke KPI orang ini |
| Pillar | Daftar tema yang dirapikan dari 74 pilihan | Analisis performa per tema |
| Status Naskah | Draft, Revisi, Naskah ACC | Naskah ACC → KPI Cindy |
| Status Produksi | Take, Editing, Revisi, Retake, Drive | Naskah ACC otomatis membuat to-do untuk PIC Eksekutor |
| Status Thumbnail | Editing, Ready | Ready → KPI Zakki |
| Status Konten | Konten ACC, Scheduled, Published, Takedown | Published ke KPI; Takedown ke KPI Dewi & Bayu |
| Jumlah revisi | Ditunda | Disiapkan, belum dipakai KPI |
| Ide baru / Trend | Centang | Ide konten (Cindy, Mario) dan ide visual/editing (Zakki, Sulton) |
| Publish Date | Tanggal + jam | — |
| Link postingan | URL, **wajib saat Published** | Dipakai menarik performa IG |
| Talent, Referensi, Aset, Thumbnail | Teks/link/file | Sama seperti Notion |
| Isi halaman | Editor ala Notion | Hook, isi slide, naskah |

Atribusi KPI per konten: Cindy, Mario, dan Dewi selalu tercatat. Format Grafis/Carousel menambah Zakki; Reels/Video menambah Sulton. Template halaman Notion (Instagram, TikTok, YouTube, Instastory, Photo Post) dibuat ulang sebagai template. Data migrasi: 74 konten Oktober 2026 (IG Published 29, IG Drive 3, IG Editing/Naskah 2, TikTok Drive 17, TikTok Published 2, Instastory Naskah 21).

---

## 7. Menu dan halaman

| Menu | Halaman | Siapa |
|---|---|---|
| Utama | Dashboard Tim / Dashboard Saya | Leader & Bayu / Member |
| Kerja Harian | To-do, Laporan Harian | Semua kecuali Bayu |
| Target | Target KPI, Target Mingguan | Semua |
| Konten | Kalender Konten, Performa Konten | Tim Sosmed, Bayu |
| Tim & Kinerja | Anggota, Validasi KPI, KPI Scorecard, Leaderboard | Leader & Bayu (Leaderboard: semua) |
| Bantuan | Panduan KPI, Pengaturan | Semua |

Dashboard Tim: kartu Team KPI Score, Laporan hari ini (mis. 3/4), To-do selesai periode ini, Konten published; grafik tren; Latest Updates; tabel Team Performance dengan status. KPI Scorecard memuat kalender disiplin laporan per hari kerja.

---

## 8. Phase plan

### Phase 0 — Discovery ✅ SELESAI
Spesifikasi disetujui Bayu; semua pertanyaan terbuka sudah dijawab.

### Phase 1 — Fondasi ✅ KODE SELESAI (dibangun ulang 20 Nov 2026, perlu setup produksi)
**Isi:** login email+password, role, pemisahan tim (RLS), sidebar sesuai role, tema terang/gelap/ikut perangkat, tampilan HP, halaman Anggota (Bayu tambah/ubah/reset/nonaktif/hapus akun), skrip pembuat 10 akun dari satu file, kompresi + batas 2 MB upload, backup mingguan (Minggu 23.00 WIB → Google Drive via GitHub Actions, hapus backup > 12 minggu), menu Phase 3–7 tampil sebagai placeholder "dibangun di Phase N".

**Selesai ketika:** 10 akun bisa login dan hanya melihat area masing-masing.

**Status:** kode di `AssetMrbob/Dashboard` (migrasi `0001_fondasi.sql`). Uji RLS gabungan Phase 1+2 lulus (43 uji, `npm run test:rls`; juga dicek di Supabase lokal penuh). **Produksi (20 Nov 2026):** live di https://creative-dashboard-plum-seven.vercel.app (Vercel tim `creative-mrbob`, region sin1). Supabase project `creative-dashboard` (ref `swujoziqhsiwckbytxso`, Singapore): migrasi 0001–0009 (dicek 21 Nov 2026 di tabel riwayat migrasi Supabase; 0010 menunggu persetujuan Bayu), 10 akun email asli, seed target KPI, pg_cron aktif. Akun dikelola lewat fungsi database `admin_*` (tanpa service role key di aplikasi). Login 3 role sudah dicek di produksi.
**Sisa:** matikan *Allow new users to sign up* di Supabase Auth; pasang backup mingguan (secrets GitHub, `SETUP.md` bagian 4); domain sendiri menyusul.

**Batasan yang diketahui:** backup hanya data dan akun; file gambar tetap di Supabase. Perhatikan limit Supabase free tier (ukuran DB dan storage) untuk jangka panjang.

### Phase 2 — Kerja harian ✅ KODE SELESAI (20 Nov 2026, tunggu dipakai tim)
**Isi:**
- To-do: centang, progress %, deadline, waktu selesai, kolom "Jenis output" + kategori bebas, carry-over otomatis ke besok untuk yang belum selesai.
- Periode KPI otomatis (Selasa–Senin, 20 hari kerja), arsip periode lama, seed periode sesuai tabel di bagian 4.
- Target KPI: CRUD `kpi_indicators` per orang per periode, salin otomatis dari periode sebelumnya; leader/Bayu bisa edit.
- Seed 10 orang × indikator dari bagian 5.
- Laporan Harian: to-do hari itu tersusun otomatis, tambah catatan + problem, tombol kirim → simpan report + buka WhatsApp (`wa.me`) dengan teks siap kirim ke grup report. Batas 16.30.
- Pengingat 16.00 bagi yang belum lapor: notifikasi dalam dashboard (banner + lonceng). Email tidak dipakai.
- Dashboard Saya (member) versi awal.

**Selesai ketika:** tim memakai to-do dan daily report setiap hari. Phase ini bisa langsung dipakai sambil phase berikutnya dibangun.

**Keputusan (20 Nov 2026):** pengingat hanya lewat notifikasi dashboard; tanpa layanan email.

**Yang dibangun:**
- Migrasi `0002_kerja_harian.sql` (periods, kpi_indicators, output_types, todos, daily_reports, notifications) dan `0003_jadwal_otomatis.sql` (pg_cron: 00.01 WIB carry-over + periode baru; 16.00 WIB Sen–Jum pengingat).
- Carry-over juga berjalan saat halaman To-do, Laporan, atau Dashboard dibuka, jadi tidak bergantung penuh pada cron.
- To-do berjenis output yang perlu ACC (semua jenis output Marketing) otomatis berstatus "Menunggu ACC" saat dicentang; leader menyetujui/menolak di halaman To-do dan mendapat notifikasi. Leader tidak bisa menyetujui to-do miliknya sendiri.
- Laporan Harian menyimpan snapshot to-do dan status tepat waktu (≤ 16.30 WIB). Laporan hanya bisa dikirim untuk hari ini. `wa.me` tidak bisa langsung membuka grup tertentu, jadi pengguna memilih grup report di WhatsApp.
- Checklist "Referensi desain ke leader" muncul di Laporan Harian untuk Desain Grafis tim Marketing (KPI Alin).
- Seed target KPI: `supabase/seed/kpi_indicators.sql` (87 indikator, total bobot tiap orang 100), dijalankan setelah akun dibuat.
- Dashboard Saya (member) dan Dashboard Tim versi awal (leader & Bayu): status laporan hari ini, to-do, dan disiplin laporan periode.

### Phase 3 — Target Mingguan ✅ KODE SELESAI (20 Nov 2026, tunggu migrasi Notion)
**Isi:** board Not started / In progress / Done, progress manual, halaman editor blok ala Notion (`/`), countdown deadline, jenis project (Campaign / lainnya), member boleh membuat project sendiri, tidak reset otomatis. Migrasi project non-KPI dari Notion.

**Selesai ketika:** project non-KPI sudah pindah dari Notion.

**Catatan:** komponen editor blok di sini dipakai ulang di Phase 4. Bangun sebagai komponen bersama.

**Yang dibangun:** migrasi `0007_target_mingguan.sql` (tabel `projects`, RLS, audit, notifikasi). Board 3 kolom dengan seret-lepas (di HP: menu "Pindah ke…"), filter anggota dan jenis, kartu dengan hitung mundur deadline, progress, target/realisasi, status ACC. Halaman project ala Notion: ikon, judul, properti (status, progress, jenis, deadline, target/realisasi, pemilik, persetujuan) dan editor blok `src/components/block-editor.tsx` (BlockNote, ketik `/`, menu berbahasa Indonesia, gambar dikompres ≤ 2 MB, simpan otomatis). Jenis: Campaign, Ide (keduanya perlu ACC leader; Bayu untuk project leader), Iklan, Lainnya. Status ⇔ progress ⇔ waktu selesai dijaga trigger (dipakai KPI kedisiplinan project di Phase 6). 57 uji RLS lulus.
**Sisa:** migrasi project non-KPI dari Notion (butuh export Notion atau koneksi Notion). Kolom `projects.source = 'notion'` disiapkan untuk menandai hasil migrasi.

**Tampilan (20 Nov 2026):** dominan putih + biru laut (#0b6bcb); hijau/kuning/merah hanya untuk status. Mode gelap berlatar hitam. Huruf Plus Jakarta Sans.

### Phase 4 — Kalender konten ✅ KODE SELESAI (20 Nov 2026, tunggu migrasi 74 konten Notion)
**Isi:** kalender per platform (IG, TikTok, IG Story, YouTube), struktur kolom baru (bagian 6), template Instagram/TikTok/YouTube/Instastory/Photo Post, migrasi 74 konten Oktober 2026, **Naskah ACC → otomatis membuat to-do** untuk PIC Eksekutor, link postingan wajib saat Published. Akses: tim Sosmed + Bayu; Dewi mengelola.

**Selesai ketika:** tim Sosmed berhenti memakai kalender Notion.

**Bergantung pada:** Phase 2 (to-do) dan Phase 3 (editor blok).

**Yang dibangun:** migrasi `0009_kalender_konten.sql`: tabel `content_items` dengan kolom bagian 6 (platform, format, PIC Eksekutor, pillar, status naskah/produksi/thumbnail/konten, jumlah revisi, ide baru, publish, link, talent, referensi, aset, thumbnail, isi halaman), constraint link wajib saat Published, FK `todos.content_item_id`, RLS (Sosmed + Bayu baca/tulis, hapus hanya Dewi & Bayu), trigger **Naskah ACC → to-do produksi** untuk PIC (jenis output Grafis/Video/Story sesuai format, deadline = tanggal publish, notifikasi ke PIC), fungsi `sosmed_people()` untuk pilihan PIC. Halaman `/kalender`: tab per platform, tampilan kalender bulanan (di HP jadi daftar agenda) dan tabel, chip berwarna per tahap, daftar "Belum dijadwalkan". Konten baru dari template Instagram / TikTok / YouTube / Instastory / Photo Post. Halaman konten ala Notion dengan semua properti + editor blok bersama; memilih Published tanpa link memunculkan isian link wajib. 67 uji RLS lulus.
**Sisa:** migrasi 74 konten Oktober 2026 dari Notion (butuh export). Daftar Pillar saat ini diketik bebas dengan saran dari yang sudah dipakai; rapikan setelah migrasi.

### Phase 5 — Performa konten
**Isi:** tabel `content_metrics` dan `follower_metrics` (migrasi 0012), input manual sebagai cadangan, deteksi otomatis konten viral (IG >30K, TikTok >100K views), kalkulasi ER, follower growth.

**Sumber otomatis (keputusan Owner 25 Nov 2026, opsi B2):** Metricool. Scheduled task Claude menarik data lewat Metricool MCP (gratis di semua paket) setiap pagi, mundur 7 hari, lalu menyimpannya lewat fungsi database `ingest_metricool(jsonb)` (migrasi 0015) memakai konektor Supabase. Data yang ditarik: postingan feed, reels, dan video TikTok (views, reach, likes, komentar, share, save), follower harian, dan jumlah story per hari. Story tersimpan di Metricool, jadi tidak hilang setelah 24 jam. Postingan disimpan di `social_posts` dan otomatis tersambung ke kalender konten bila link-nya sama dengan `post_url`. Mulai migrasi 0018 (dipasang setelah Owner SETUJU, prompt tugas di `docs/jadwal-metricool-0018.md`) tugas juga menarik baris pertama caption (judul), thumbnail, lama tonton dan skip rate Reels, angka akun harian (`social_daily`), serta umur/gender, negara, dan hashtag (`social_audience`). Link thumbnail dari Instagram/TikTok kedaluwarsa dalam beberapa hari (TikTok sekitar sehari); belum disimpan permanen. `follower_metrics` (dasar KPI) aturannya tidak berubah.

**Selesai ketika:** angka performa IG dan TikTok masuk tanpa diketik.

**Risiko:** scheduled task gagal satu hari, jadi data telat sehari (tertutup oleh penarikan mundur 7 hari). Konektor Supabase di scheduled task punya akses admin, jadi prompt tugas hanya boleh memanggil `ingest_metricool`. Kalau butuh lebih andal, pindah ke API Metricool (paket Advanced) memakai fungsi yang sama.

**Diputuskan Owner 25 Nov 2026:**
- ER = interaksi / reach × 100 (cara Instagram/Metricool). Kalau reach kosong (TikTok, input manual), memakai views.
- Kalender Konten adalah sumber utama (judul, PIC). Postingan Metricool yang belum ada di kalender tetap tampil di Performa & KPI sebagai baris "API".
- Konten **Published** wajib memakai link postingan asli: Instagram `/p/` `/reel/` `/tv/`, TikTok `/video/<angka>`, IG Story link instagram.com (migrasi 0016, dijaga di aplikasi dan database).

### Phase 6 — KPI core
**Isi:** mesin skor (bagian 4), resolver sumber per indikator (otomatis / semi-otomatis / manual) memakai data Phase 2–5, input manual + bukti (link/catatan), catatan dan edit angka oleh leader, validasi akhir Bayu (termasuk KPI Bayu), Validasi KPI, KPI Scorecard (status + kalender disiplin laporan), Leaderboard gabungan (nilai penuh untuk semua), Panduan KPI, ekspor PDF rapor (dengan grade A/B/C), `audit_log` untuk setiap perubahan angka.

**Selesai ketika:** rapor periode **10 Nov – 7 Des 2026** keluar dari dashboard, dihitung paralel dengan sheet sebagai pembanding.

**Uji wajib:** regresi terhadap rapor Cindy 15 Sep–12 Okt (total harus 114,1) dan kasus Reni (target 90%, realisasi 100% → skor 111).

**Catatan jadwal:** periode 10 Nov – 7 Des sudah berjalan (per 20 Nov 2026 tersisa ±11 hari kerja). Target realistis: mesin skor + scorecard minimal siap sebelum penutupan periode, lalu perluas.

### Phase 7 — Insight & polish
**Isi:** Insight AI lewat **scheduled task Claude** (bukan API): Claude membaca data dashboard lalu menulis insight ke kolom Insight. Karena dijalankan dari luar, siapkan endpoint ingest yang diamankan (token rahasia / service role terbatas) dan tabel/kolom `insights`. Jadwal usulan: Senin malam sebelum periode baru, atau tiap pagi. Plus: arsip periode, log perubahan (UI untuk `audit_log`), perapian UI, optimasi performa, dokumentasi.

**Selesai ketika:** — (fase penyempurnaan, tanpa kriteria tunggal).

**Opsional lanjutan:** tarik data iklan Meta otomatis untuk KPI Ilham/Marketing (saat ini manual); TikTok otomatis bila API disetujui.

---

## 9. Daftar risiko dan keputusan yang masih terbuka

| # | Hal | Status |
|---|---|---|
| 1 | Layanan email untuk pengingat 16.00 (Phase 2) | Diputuskan 20 Nov 2026: notifikasi dashboard saja, tanpa email |
| 2 | Akses Instagram Graph API / Meta app review | Mulai diurus sekarang |
| 3 | Limit Supabase free tier (DB + storage) vs data jangka panjang | Pantau; siapkan rencana upgrade |
| 4 | Backup tidak mencakup file gambar | 21 Nov 2026: workflow backup kini menyalin bucket `uploads` & `konten` ke Drive, aktif setelah secret S3 diisi (SETUP.md bagian 6) |
| 5 | Akurasi revisi dikosongkan (bobot tetap, kontribusi 0) | Disengaja; aktifkan saat kolom revisi dipakai |
| 6 | Sonia & Febriansyah tidak aktif | Final, tidak masuk dashboard |
| 7 | Tab periode 10 hari (talent) | Tidak masuk dashboard |
| 8 | Belum ada staging (project Supabase kedua): migrasi & uji langsung berisiko ke produksi | Owner membuat `creative-dashboard-staging` sendiri (SETUP.md bagian 5) |

---

## 10. Prompt pembuka untuk Antigravity (salin-tempel)

```
Baca BLUEPRINT.md, SETUP.md, semua file di supabase/migrations dan supabase/tests, lalu ringkas
kondisi repo saat ini. Setelah itu kerjakan Phase <N> dari BLUEPRINT.md saja. Patuhi aturan di
bagian 0: RLS di database untuk setiap tabel baru, migrasi baru bersifat additive, tambahkan uji
RLS, pastikan next build lulus, dan hentikan setelah kriteria "Selesai ketika" Phase <N> terpenuhi.
Tanyakan dulu jika ada keputusan bertanda [TERBUKA] yang menghalangi.
```
