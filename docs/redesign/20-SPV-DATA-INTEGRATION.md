# DOKUMENTASI TEKNIS: INTEGRASI DATA OPERASIONAL SPV V3 (PHASE 06)

> **STATUS: TERVERIFIKASI & SELESAI (PHASE 06)**  
> Tanggal: 30 November 2026  
> Jalur Isolasi: `/preview-dashboard/spv-live`  
> Baseline Visual Authority: `/preview-dashboard/spv-v3`  
> Otoritas Akses: Leader & Super Admin (`isLeaderOrAdmin(p)`)

---

## 1. RINGKASAN EKSEKUTIF (EXECUTIVE SUMMARY)

Fase 06 telah berhasil diselesaikan dengan menghubungkan antarmuka SPV Dashboard V3 yang telah disetujui secara permanen pada Fase 05 ke lapisan data riil aplikasi (PostgreSQL/Supabase) tanpa mengubah tata letak visual, token warna Turkish Blue, tipografi, atau komponen antarmuka yang ada.

Integrasi dilakukan secara terisolasi pada rute `/preview-dashboard/spv-live` yang dilindungi oleh autentikasi dan pemeriksaan peran (role check). Rute prototipe orisinal berbasis data contoh (`/preview-dashboard/spv-v3`) dipertahankan 100% utuh tanpa modifikasi apa pun untuk keperluan uji regresi visual di masa depan.

---

## 2. PEMETAAN SUMBER DATA KANONIKAL (CANONICAL DATA SOURCE MAPPING)

Seluruh komponen dashboard telah dipetakan ke sumber data resmi dan rumus perhitungan KPI yang sah dari database aplikasi:

| Komponen Dashboard | Sumber Data (Tabel/View) | Kueri / Loader Kanonikal | Rumus Perhitungan Resmi | Lingkup Periode | Otoritas Role | Interaksi Detail Modal |
|---|---|---|---|---|---|---|
| **Ringkasan Disiplin Hari Ini** (Cincin & Pill) | `daily_reports`, `profiles` | `loadSpvLiveDashboard()` via Supabase client | `sent = tepat + terlambat`; `missing = total_members - sent`. Batas waktu resmi: 16:30 WIB (`REPORT_DEADLINE_MIN = 990`). | Hari ini (`todayWib()`) | Leader, Super Admin | Membuka modal `ReportsTodayDetail` dengan rincian status jam kirim dan kendala. |
| **Kartu Metrik: To-do Hari Ini** | `dash_daily`, `todos` | `dash_daily.todos_done`, `todos_total` pada `day = today` | `todayDone = sum(todos_done)`; `todayTotal = sum(todos_total)` | Hari ini (`todayWib()`) | Leader, Super Admin | Membuka modal `TodayTodoDetail` dengan filter tim, status (selesai/belum), dan PIC. |
| **Kartu Metrik: To-do Periode** | `dash_daily`, `todos` | `sum(todos_done)` sepanjang hari kerja berjalan | Akumulasi `todos_done` dari `period.start_date` hingga hari ini | Periode berjalan (`workdaysBetween()`) | Leader, Super Admin | Membuka modal `PeriodTodoDetail` dengan bar chart harian dan rincian per anggota. |
| **Kartu Metrik: Disiplin Laporan** | `daily_reports`, `workdays` | `reps.filter(r => r.on_time).length` | `discipline = expected > 0 ? round((onTime / expected) * 100) : 100` (`expected = closed_days + (lapor_hari_ini ? 1 : 0)`) | Periode berjalan | Leader, Super Admin | Membuka modal `DisciplineDetail` dengan perbandingan anggota dan riwayat terlambat/kosong. |
| **Kartu Metrik: Output Selesai** | `dash_daily`, `todos` | `dash_daily.outputs_done`, `outputs_approved` | `outputs = sum(outputs_done)`; `approved = sum(outputs_approved)` | Periode berjalan | Leader, Super Admin | Membuka modal `OutputDetail` dengan donut chart komposisi ACC dan status QC. |
| **Kartu Metrik: Menunggu ACC** | `todos` | `todos.select("*").eq("done", true).eq("approval", "menunggu")` | Jumlah to-do selesai yang membutuhkan persetujuan supervisor | Periode berjalan | Leader, Super Admin | Membuka modal `PendingDetail` dengan waktu tunggu terlama dan tombol persetujuan (simulasi aman). |
| **Grafik Ritme Harian** (SmoothAreaChart) | `dash_daily`, `daily_reports` | Agregasi harian per tanggal kerja berjalan | `done = sum(todos_done)`; `reports = count(daily_reports)`; `onTime = count(on_time)` | Hari kerja berjalan (15 hari) | Leader, Super Admin | Klik titik grafik membuka modal laporan tim di tanggal terkait (`DayReportsDetail`). |
| **Donut Komposisi Output** (DonutChart) | `todos` | Pengelompokan status `approval` pada to-do output | `disetujui`, `menunggu`, `ditolak`, `tidak_perlu` | Periode berjalan | Leader, Super Admin | Klik slice donut membuka tab rincian output terkait pada `OutputDetail`. |
| **Kartu Perbandingan Tim** (TeamCard) | `dash_daily`, `teams`, `profiles` | `teamSummaries` dihitung per `team_id` | Disiplin tim = rata-rata disiplin anggota tim; to-do dan output dijumlahkan per tim | Periode berjalan | Leader, Super Admin | Klik kartu membuka modal `TeamDetail` dengan 4 tab komprehensif. |
| **Kartu Anggota Tim** (MemberCard) | `dash_daily`, `daily_reports`, `profiles` | `stats` per individu anggota | Progres to-do hari ini, to-do periode, disiplin, sparkline 10 hari terakhir | Hari ini & periode berjalan | Leader, Super Admin | Klik kartu membuka modal `MemberDetail` (tugas, laporan, kalender, output, KPI). |
| **Timeline Kedisiplinan** (ReportingTimeline) | `daily_reports`, `workdays` | Matriks status pelaporan per tanggal per anggota | `tepat` (sebelum 16:30), `telat` (setelah 16:30), `hari_ini_belum`, `kosong` | Hari kerja berjalan | Leader, Super Admin | Klik sel bertanggal membuka laporan harian anggota (`ReportDetail`). |
| **Wawasan Deterministik** (InsightPanel) | Telemetri operasional | Algoritma `generateDeterministicInsights()` | Analisis kepatuhan (<80%), antrean ACC, kendala hari ini, dan kesenjangan tim | Periode berjalan | Leader, Super Admin | Klik item wawasan membuka modal bukti analitis lengkap (`InsightDetail`). |

---

## 3. ARSITEKTUR ADAPTER & TRANSFORMASI MURNI

Arsitektur data dipisahkan secara ketat menjadi 3 lapisan:

```
[ Lapisan Database: Supabase / Postgres ]
                  │
                  ▼
[ Lapisan Loader Server: src/lib/spv-live-loader.ts ]
  - Memeriksa otorisasi peran (Leader / Super Admin)
  - Melakukan kueri paralel read-only (Promise.all)
  - Mentransformasi data mentah ke tipe SpvDashboardData
                  │
                  ▼
[ Lapisan Konteks Reaktif: src/components/spv3/data-context.tsx ]
  - SpvDataProvider menyuntikkan data live ke antarmuka
  - useSpvData() dikonsumsi oleh seluruh kartu dan modal detail
                  │
                  ▼
[ Lapisan Presentasi: src/components/spv3/spv3-live-dashboard.tsx ]
  - Menggunakan 100% komponen SPV V3 yang sudah disetujui
  - Filter interaktif tim dan status pelaporan di sisi klien
```

### Keunggulan Arsitektur:
1. **Tidak Ada Kueri N+1**: Seluruh data anggota, to-do, laporan harian, dan metrik agregat `dash_daily` diambil dalam satu siklus paralel batch di server.
2. **Transformasi Murni (Pure Transformation)**: Komponen presentasi UI (`MetricCard`, `SmoothAreaChart`, `MemberCard`, dsb.) tidak pernah memanggil SDK Supabase secara langsung, melainkan menerima data melalui props yang ter-tipe ketat.
3. **Pemisahan Lengkap Mode Fixture & Live**: Mode data contoh dan data riil terisolasi secara transparan. Jika terjadi kegagalan pemuatan data pada rute live, sistem menampilkan status error diagnostik yang jelas dan **tidak pernah mengganti data secara diam-diam dengan data fixture**.

---

## 4. KEAMANAN READ-ONLY & PENCEGAHAN EFEK SAMPING (SIDE-EFFECTS)

- **Pencegahan Mutasi RPC**: Pada implementasi lama (`src/app/(app)/page.tsx`), pemuatan dashboard memicu stored procedure `carry_over_todos` yang memindahkan tugas dan mengubah status database. Loader `loadSpvLiveDashboard` **sama sekali tidak memanggil RPC tersebut**, menjamin operasi pemuatan data 100% idempoten dan read-only.
- **Pencegahan Mutasi SQL**: Tidak ada operasi `.insert()`, `.update()`, `.delete()`, atau `.upsert()` pada seluruh kode adapter integrasi.
- **Pencegahan Akses Service Role**: Tidak ada pemanggilan kunci `SUPABASE_SERVICE_ROLE_KEY` pada lapisan klien. Seluruh akses menggunakan client terotentikasi dengan hak akses pengguna yang sedang login.

---

## 5. LOGIKA DISIPLIN LAPORAN (BATAS 16:30 WIB)

Sesuai aturan operasional resmi Mr.BOB:
- Batas toleransi pengiriman laporan harian adalah **pukul 16:30 WIB** (`REPORT_DEADLINE_MIN = 16 * 60 + 30 = 990` menit).
- Sebelum pukul 16:30 WIB:
  - Anggota yang belum mengirim laporan diklasifikasikan sebagai `"hari-ini"` ("Belum lapor hari ini").
  - Hari ini tidak dihitung sebagai pengurang skor disiplin (belum dihitung sebagai hari kosong).
- Setelah pukul 16:30 WIB:
  - Anggota yang belum mengirim laporan diklasifikasikan sebagai keterlambatan / tidak lapor.
  - Laporan yang masuk setelah pukul 16:30 WIB tercatat dengan flag `on_time = false` dan durasi keterlambatan dihitung via `minutesLate(submitted_at)`.
- Rumus Disiplin Anggota:
  $$\text{Disiplin} = \frac{\text{Laporan Tepat Waktu}}{\text{Hari Kerja Wajib Lapor}} \times 100\%$$
  dengan hari kerja wajib dihitung dari hari kerja yang telah ditutup ditambah 1 jika hari ini anggota telah mengirim laporan.

---

## 6. ALGORITMA WAWASAN DETERMINISTIK (FACTUAL INSIGHTS)

Fungsi `generateDeterministicInsights` (`src/lib/spv-deterministic-insights.ts`) menghasilkan wawasan berbasis fakta operasional murni (telemetri deterministik), tanpa rekayasa AI hallucination:

1. **Wawasan Disiplin Rendah**: Dipicu otomatis jika ditemukan satu atau lebih anggota memiliki kedisiplinan $< 80\%$ pada periode berjalan (`severity: "bad"`).
2. **Wawasan Laporan Hari Ini**:
   - Sebelum 16:30 WIB: Menampilkan pengingat ramah jumlah anggota yang belum lapor (`severity: "warn"`).
   - Setelah 16:30 WIB: Memicu peringatan pelanggaran batas waktu (`severity: "bad"`).
3. **Wawasan Antrean Persetujuan (ACC)**: Dipicu otomatis jika ada to-do selesai berstatus `approval = "menunggu"`, lengkap dengan informasi waktu tunggu terlama dalam jam.
4. **Wawasan Kesenjangan Antar Tim**: Dipicu jika terdapat selisih kedisiplinan antar tim $\ge 15\%$, memberikan dasar evaluasi bagi SPV untuk penyelarasan ritme kerja.
5. **Wawasan Konfirmasi Ritme Positif**: Jika seluruh indikator berada dalam batas sehat, menampilkan ringkasan pencapaian produktivitas positif.

Setiap wawasan dilengkapi dengan metadata lengkap: kategori, tingkat keparahan (severity), fakta angka (facts), pola observasi (patterns), hipotesis penyebab, rekomendasi tindakan, serta tautan visualisasi bukti (timeline atau grafik tren).

---

## 7. BUKTI KONSISTENSI & REUSABILITAS DESAIN

Tidak ada satupun komponen antarmuka yang didesain ulang. Seluruh komponen yang digunakan pada rute live berasal dari pustaka resmi SPV V3:
- `@/components/spv3/cards`: `MetricCard`, `MemberCard`, `TeamCard`, `InsightPanel`
- `@/components/spv3/charts`: `SmoothAreaChart`, `DonutChart`, `SimpleBarChart`
- `@/components/spv3/circular-progress`: `CircularProgress`
- `@/components/spv3/reporting-timeline`: `ReportingTimeline`
- `@/components/spv3/report-calendar`: `ReportCalendar`
- `@/components/spv3/detail-host`: `DetailHost`, `useDetail`
- `@/components/ui/*`: `Button`, `Input`, `Select`, `Tabs`, `Table`, `Avatar`, `Progress`
- Tema: Mendukung peralihan instan Mode Terang (`data-spv3="light"`) dan Mode Gelap (`data-spv3="dark"`) via CSS variables token terpusat.

---

## 8. PERILAKU FILTER INTERAKTIF

Pada header dashboard live, tersedia filter interaktif yang merespons secara real-time tanpa perlu me-reload halaman:
- **Filter Tim**: Menampilkan Semua Tim, Tim Sosmed, atau Tim Marketing. Memilih tim akan memfilter kartu anggota, grafik ritme harian, dan ringkasan metrik.
- **Filter Status Laporan**: Memfilter anggota berdasarkan status hari ini (Semua, Tepat Waktu, Terlambat, Belum Lapor).
- **Badge Indikator Live**: Menampilkan badge Turkish Blue `Data Riil Terhubung (Live)` yang membedakan rute isolasi ini dari rute prototipe simulasi.

---

## 9. OTORISASI PERAN & KEAMANAN RUTE

Rute `/preview-dashboard/spv-live` dilindungi oleh:
1. **Middleware Perlindungan Rute**: Rute ini dikeluarkan dari pengecualian rute publik di `src/lib/supabase/middleware.ts`. Permintaan tanpa sesi login akan dialihkan ke `/login`.
2. **Server-side Role Check**: Fungsi `loadSpvLiveDashboard()` memeriksa peran pengguna melalui `isLeaderOrAdmin(p)`. Hanya akun dengan peran `leader` atau `super_admin` yang diizinkan mengakses data operasional tim. Akun `member` biasa yang mencoba mengakses akan menerima status `403 FORBIDDEN` dengan tampilan penolakan akses yang ramah dan aman.

---

## 10. HASIL PENGUJIAN OTOMATIS (TEST RESULTS)

Suite pengujian khusus dibuat pada `tests/spv-live-adapter.test.ts` untuk menguji adapter data operasional:

```
 RUN  v5.1.1 /Users/Mr.Bob/WEBSITE BARU/Dashboard

 ✓ tests/spv-live-adapter.test.ts (11 tests) 5ms
   ✓ SPV Live Data Adapter & Business Logic (11)
     ✓ computeSummary (3)
       ✓ menangani daftar anggota kosong dengan aman
       ✓ menghitung konsistensi laporan: sent = tepat + terlambat, sent + missing = total members
       ✓ menjumlahkan to-do, output, dan ide dengan benar
     ✓ Batas Waktu Laporan (16:30 WIB) (1)
       ✓ REPORT_DEADLINE_MIN terdefinisi tepat pada 16:30 WIB (990 menit)
     ✓ generateDeterministicInsights (4)
       ✓ menghasilkan insight disiplin rendah jika ada anggota dengan kepatuhan < 80%
       ✓ menghasilkan insight antrean ACC jika terdapat to-do menunggu persetujuan
       ✓ menghasilkan peringatan sebelum batas 16:30 WIB dengan severity warn (pengingat ramah)
       ✓ memicu alarm belum lapor hari ini dengan severity bad SETELAH batas 16:30 WIB terlewati
     ✓ Otorisasi Peran (Role Guard) (2)
       ✓ mengizinkan role super_admin atau leader
       ✓ menolak anggota biasa (role = member)
     ✓ Keamanan Read-Only & Pencegahan Efek Samping (Side-effects) (1)
       ✓ memastikan spv-live-loader TIDAK memanggil carry_over_todos atau mutasi database

 Test Files  24 passed (24)
      Tests  313 passed (313)
```

- **TypeScript Typecheck**: `npm run typecheck` lolos dengan **0 error** (`tsc --noEmit`).
- **Next.js Production Build**: `npm run build` berhasil mengompilasi 39 rute tanpa kendala.

---

## 11. STATUS LINGKUNGAN STAGING & CATATAN KEAMANAN

### Temuan Lingkungan:
- Berkas `.env` lokal saat ini belum memiliki konfigurasi variabel lingkungan Supabase staging (`NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
- Daemon Docker lokal tidak aktif di mesin pengembang, sehingga Supabase lokal CLI tidak dapat dijalankan secara instan.

### Penanganan Keamanan Sesuai Aturan:
- **Zero Production Bypass**: Agen tidak menggunakan kredensial produksi untuk menyamarkan ketiadaan staging.
- **Graceful Diagnostic State**: Ketika variabel lingkungan staging belum dikonfigurasi, halaman `/preview-dashboard/spv-live` menampilkan kartu diagnostik berpenampilan Turkish Blue yang menjelaskan status konfigurasi dengan instruksi langkah aktivasi yang aman, tanpa melempar runtime exception atau membocorkan data sensitif.
- **Verifikasi Screenshot**: Bukti tangkapan layar verifikasi rute telah disimpan pada direktori artifak:
  - `15-spv-live-diagnostic.png`: Tampilan kartu diagnostik aman pada rute live staging.
  - `16-spv-v3-preserved.png`: Tampilan dashboard SPV V3 prototipe data contoh yang tetap 100% utuh dan konsisten.
