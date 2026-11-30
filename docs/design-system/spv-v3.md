# Design System SPV v3 (Creative Marketing Dashboard)

Status: Prototipe dengan DATA CONTOH di `/preview-dashboard/spv-v3` (mode gelap: `?tema=gelap`).
Belum dipakai halaman produksi. Skema database, login, hak akses, dan rumus KPI tidak diubah.

---

## 01. Fondasi Teknis & Import Paths

| Bagian | Pilihan | Lokasi / Import Path |
|---|---|---|
| Komponen dasar | shadcn/ui (ditulis manual di atas Radix UI, tanpa default preset) | `@/components/ui/` (`dialog`, `card`, `button`, `tabs`, `select`, `tooltip`, dll.) |
| Grafik analitis | shadcn Chart + Recharts 3 | `@/components/ui/chart`, `@/components/spv3/charts` |
| Timeline kepatuhan | Reporting Pattern Timeline / Heatmap | `@/components/spv3/reporting-timeline` |
| Perbandingan horizontal | Discipline vs Team Benchmark Bars | `@/components/spv3/discipline-comparison` |
| Animasi | Motion (`motion/react`) + Recharts transitions | `@/components/spv3/motion` |
| Token tema | Variabel CSS `--s3-*` pada `[data-spv3]` | `@/components/spv3/theme.css` |
| Penggabung kelas | `cn()` (clsx + tailwind-merge) | `@/lib/utils` |
| Data & kalkulasi | Fixture deterministik + model statistik SPV | `@/components/spv3/fixtures`, `@/components/spv3/stats` |
| Model insight & registri | Model terstruktur & visualisasi registri | `@/components/spv3/insights` |
| Host detail analitis | Satu modal analitis terpadu (`useDetail`) | `@/components/spv3/detail-host`, `@/components/spv3/detail-context` |

---

## 02. Token Tema & Identitas Visual (Turkish Blue)

Tema diaktifkan pada atribut `<html data-spv3="light|dark">` oleh `Spv3Dashboard` agar seluruh elemen dan portal (Dialog, Select, Popover, Tooltip) ikut bertema secara serentak. Semua permukaan kartu bersifat solid.

| Token | Terang (Light) | Gelap (Dark) | Peruntukan |
|---|---|---|---|
| `--s3-canvas` | `#F3F5F6` | `#121416` | Latar belakang kanvas halaman |
| `--s3-card` | `#FFFFFF` | `#1D2024` | Kartu utama, dialog modal, menu mengambang |
| `--s3-nested` | `#F5F7F8` | `#25292E` | Kontainer kotak sekunder dalam kartu |
| `--s3-border` | `#E8ECEF` | `#2C3035` | Garis tepi / border |
| `--s3-text` | `#18181B` | `#F4F4F5` | Tipografi teks primer |
| `--s3-muted` | `#71717A` | `#A6AAB4` | Tipografi teks sekunder / deskripsi |
| `--s3-action` | `#08778D` | `#67D6E8` | Aksen aksi utama, tab/nav aktif, tautan |
| `--s3-brand` | `#08AFCB` | `#08AFCB` | Turkish Blue identitas, cincin progres, garis grafik |
| `--s3-brand-2..4` | Turunan cyan/biru | Turunan cyan/biru | Multi-kategori segmen grafik donut |
| `--s3-warn` / `-fill` | Amber (`#B45309`) | Amber terang (`#F5B754`) | Status terlambat, to-do menunggu ACC |
| `--s3-bad` / `-soft` | Merah tenang (`#B42318`) | Merah lembut (`#F08A7E`) | Belum lapor, ditolak QC |

### Kelas Utilitas Bersama:
- `.s3-surface`: Latar `--s3-card`, border `--s3-border`, radius `--s3-radius` (20px), bayangan halus.
- `.s3-nested`: Latar `--s3-nested`, border `--s3-border`, radius `--s3-radius-sm` (14px).
- `.s3-focus`: Reset outline pada pointer click, cincin fokus keyboard terstandarisasi (`:focus-visible` 2px solid `--s3-brand`, offset 2px).
- `.s3-tnum`: Tipografi tabular (`font-variant-numeric: tabular-nums`).

---

## 03. Varian Kartu Metrik & Penyelarasan Vertikal (Phase 04A)

### Akar Masalah & Koreksi Penyelarasan (Vertical Centering)
- **Akar Masalah**: Komponen `MetricCard` sebelumnya menggunakan kelas flex `items-end`, sehingga teks label dan angka terdorong ke tepi bawah kartu dan menyisakan ruang kosong berlebih di bagian atas.
- **Koreksi Terapan**:
  - Wadah kartu diubah menjadi `flex min-h-[112px] items-center justify-between gap-3 p-4`.
  - Konten teks (label dan angka) dibungkus dalam `flex flex-col justify-center` dengan margin terkontrol (`mt-1.5`).
  - Indikator kanan (CircularProgress, Sparkline, Badge status, Dot status) diposisikan di tengah vertikal (`flex items-center justify-center`).
  - Padding atas dan bawah seimbang tanpa margin arbitrer.

### Tata Letak Responsif:
- **Desktop / Tablet (`xl:grid-cols-5`, `sm:grid-cols-3`)**: 5 kartu berderet horizontal dengan tinggi konsisten dan perataan baseline angka sejajar.
- **Mobile (`< sm`)**:
  - 4 kartu pertama (`To-do hari ini`, `To-do periode`, `Disiplin laporan`, `Output selesai`) tersusun dalam grid seimbang 2×2.
  - Kartu ke-5 (`Menunggu ACC`) mengadopsi varian `compactOnMobile` (`max-sm:col-span-2 max-sm:min-h-[64px] max-sm:items-center max-sm:py-3.5 max-sm:px-4 max-sm:flex max-sm:items-baseline max-sm:gap-3`), mengisi lebar penuh di bawah grid 2×2 secara kompak dan proporsional.

---

## 04. Reporting Pattern Timeline / Heatmap (`@/components/spv3/reporting-timeline`)

Menggantikan diagram batang bertumpuk sebelumnya yang tidak informatif untuk insight kepatuhan laporan.

### Karakteristik & Aturan Tampilan:
1. **Baris**: Menampilkan anggota tim yang terdampak (misal: Anggota H dan Anggota D). Kolom nama bersifat `sticky` di sebelah kiri saat tabel digeser horizontal.
2. **Kolom**: 15 hari kerja berjalan dalam periode analisis (`ELAPSED`). Tanggal hari ini ditandai dengan sorotan khusus.
3. **Sel Data**:
   - Menampilkan jam pengiriman aktual berformat `HH:mm` WIB (`hhmm(report.submitted_at)`).
   - Laporan kosong ditampilkan dengan tanda strip tegas (`—`), bukan jam palsu.
   - Hari ini yang belum lapor diberi garis tepi putus-putus (`border-dashed border-[var(--s3-bad)]`).
4. **Warna Status (Rendah Kejenuhan)**:
   - *Tepat Waktu*: Permukaan biru lembut (`bg-[var(--s3-soft)] text-[var(--s3-action)] font-semibold`).
   - *Terlambat*: Permukaan amber lembut (`bg-[var(--s3-warn-soft)] text-[var(--s3-warn)] font-bold`).
   - *Kosong*: Permukaan merah lembut (`bg-[var(--s3-bad-soft)] text-[var(--s3-bad)] font-bold`).
5. **Interaksi & Aksesibilitas**:
   - **Hover / Fokus Keyboard**: Menampilkan tooltip lengkap berisi nama anggota, hari dan tanggal lengkap, status kepatuhan, durasi keterlambatan, dan petunjuk klik.
   - **Klik Sel**: Membuka dokumen laporan harian historis terkait (`open({ kind: "report", userId, date })`) dalam sistem modal analitis terpadu.
   - **Klik Judul Tanggal**: Membuka tinjauan laporan seluruh tim untuk tanggal tersebut (`open({ kind: "day", date })`).

---

## 05. Standar Pemilihan Visualisasi Data Berbasis Konteks (Context-Aware Standards)

Setiap insight performa harus memilih visualisasi yang paling efektif menjawab pertanyaan analitis:

| Pertanyaan Analitis | Tipe Visualisasi yang Disetujui | Komponen / Implementasi |
|---|---|---|
| Kepatuhan laporan & pola berulang | Timeline / Matriks Kalender Heatmap | `ReportingTimeline` (`@/components/spv3/reporting-timeline`) |
| Perbandingan performa individu vs tim | Batang perbandingan horizontal | `DisciplineComparison` (`@/components/spv3/discipline-comparison`) |
| Tren produktivitas & volume to-do | Kurva garis halus kontinu (Area/Line) | `SmoothAreaChart` (`@/components/spv3/charts`) |
| Bottleneck alur persetujuan & QC | Diagram donat / visualisasi tahapan | `DonutChart` (`@/components/spv3/charts`) |
| Pencapaian KPI mingguan/bulanan | Bar progres atau bullet chart | `Meter`, `PercentMeter`, `CircularProgress` |
| Performa konten sosial media | Garis deret waktu & tabel peringkat | Recharts Line / Table |

### Aturan Integritas Data:
- Visualisasi dibuat untuk pengambilan keputusan, bukan hiasan.
- Dilarang membuat kurva palsu, puncak buatan, atau tren tanpa data.
- Nilai numerik pada visualisasi harus 100% konsisten dengan kartu metrik dan fixture data.

---

## 06. Registri Visualisasi Bukti untuk Masa Depan (Gemini Ready)

Model Insight (`@/components/spv3/insights`) dirancang dengan registri tipe visualisasi terkontrol (`InsightEvidenceVisualization`):

```typescript
export type InsightVisualizationKind =
  | "reporting_timeline"
  | "line_trend"
  | "horizontal_comparison"
  | "target_progress"
  | "workflow_bottleneck"
  | "ranked_content"
  | "evidence_table"
  | "metric_summary"
  | "none";
```

Pada integrasi masa depan:
- AI Gemini hanya bertugas merekomendasikan tipe visualisasi yang relevan dari registri ini berdasarkan telemetri terverifikasi.
- Rendering grafik dieksekusi oleh komponen deterministik aplikasi, menjaga kepastian kalkulasi KPI dan mencegah eksekusi kode berbahaya.

---

## 07. Arsitektur Informasi Modal Analitis Insight

Struktur hierarki modal detail insight:
1. **Header Informasi**: Judul insight, kategori analisis, periode tanggal analisis, dan penafian status data contoh.
2. **Ringkasan Analisis**: Penjelasan padat mengenai temuan dan urgensi dampaknya bagi operasional tim.
3. **Metrik Pendukung**: Kartu metrik kompak (nilai besar tegas, deskripsi sekunder ringkas).
4. **Pola Laporan (Bukti Visual Utama)**: `ReportingTimeline` interaktif.
5. **Perbandingan Performa**: `DisciplineComparison` horizontal progress bars dengan garis benchmark rata-rata tim.
6. **Temuan Utama**: Poin-poin pola terbukti dari data.
7. **Analisis Penyebab**: Membedakan fakta terkonfirmasi dari hipotesis estimasi.
8. **Rekomendasi Tindakan**: Langkah tindakan terukur dan bernomor urut.
9. **Metadata Footer**: Sumber analisis, cakupan anggota, stempel waktu WIB, dan penafian prototipe data contoh.

---

## 08. Navigasi Bawah Mobile (Floating Sticky Bottom Navigation)

- **Posisi**: Mengambang di bagian bawah layar ponsel (`fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 z-30 md:hidden`).
- **Tampilan**:
  - Permukaan putih solid pada mode terang (`#FFFFFF`), gelap solid pada mode gelap (`#1D2024`).
  - Sudut membulat modern (`rounded-[22px]`) dan elevasi bayangan halus tanpa scrollbar horizontal.
  - Safe-area aware dengan padding aman halaman bawah (`pb-[calc(5.5rem+env(safe-area-inset-bottom))]`).
- **5 Menu Utama**:
  1. **Beranda** (ikon `House`): Status aktif Turkish Blue (`text-[var(--s3-action)] font-semibold`).
  2. **To-do** (ikon `ListTodo`).
  3. **Laporan** (ikon `Send`).
  4. **Kalender** (ikon `CalendarDays`).
  5. **Lainnya** (ikon `Ellipsis`): Membuka dialog shadcn/ui berisi semua rute terotorisasi dan sakelar tema.
- **Pelapisan**: Berada di lapisan `z-30`, otomatis berada di bawah modal analitis layar penuh (`z-50`).

---

## 09. Persyaratan Aksesibilitas (Accessibility)

1. **Focus Outlines**: Elemen interaktif menggunakan `.s3-focus` (menghapus outline pada klik mouse/pointer, menampilkan outline 2px solid `--s3-brand` pada navigasi keyboard `:focus-visible`).
2. **Target Sentuh**: Minimal 48×48px untuk tombol kontrol mobile.
3. **ARIA & Semantik**: Seluruh tabel, tombol, dan tooltip memiliki label deskriptif atau `aria-hidden` untuk ikon dekoratif.
4. **Reduced Motion**: Animasi Motion dan transisi Recharts otomatis dinonaktifkan jika pengguna mengaktifkan `prefers-reduced-motion`.
