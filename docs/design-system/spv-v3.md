# Design system SPV v3 (Creative Marketing Dashboard)

Status: prototipe dengan DATA CONTOH di `/preview-dashboard/spv-v3` (mode gelap: `?tema=gelap`).
Belum dipakai halaman asli. Database, login, hak akses, dan rumus KPI tidak diubah.

## 01. Fondasi Teknis & Import Paths

| Bagian | Pilihan | Lokasi / Import Path |
|---|---|---|
| Komponen dasar | shadcn/ui (ditulis manual di atas Radix UI, tanpa default preset) | `@/components/ui/` (`dialog`, `card`, `button`, `tabs`, `select`, dll.) |
| Grafik analitis | shadcn Chart + Recharts 3 | `@/components/ui/chart`, `@/components/spv3/charts` |
| Animasi | Motion (`motion/react`) + Recharts transitions | `@/components/spv3/motion` |
| Token tema | Variabel CSS `--s3-*` pada `[data-spv3]` | `@/components/spv3/theme.css` |
| Penggabung kelas | `cn()` (clsx + tailwind-merge) | `@/lib/utils` |
| Data & kalkulasi | Fixture deterministik + statistik SPV | `@/components/spv3/fixtures`, `@/components/spv3/stats` |
| Host detail analitis | Satu modal analitis terpadu (`useDetail`) | `@/components/spv3/detail-host`, `@/components/spv3/detail-context` |

## 02. Token Tema & Identitas Visual (Turkish Blue)

Tema diaktifkan pada atribut `<html data-spv3="light|dark">` oleh `Spv3Dashboard` agar seluruh portal (Dialog, Select, Popover, Tooltip) ikut bertema secara konsisten. Semua permukaan kartu bersifat solid (tanpa transparansi berlebih).

| Token | Terang (Light) | Gelap (Dark) | Peruntukan |
|---|---|---|---|
| `--s3-canvas` | `#F3F5F6` | `#121416` | Latar belakang halaman |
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

## 03. Varian Kartu (Card Variants)

1. **`MetricCard` (`@/components/spv3/cards`)**:
   - Menampilkan label ringkas, angka tebal (`CountUp`), pembagi total opsional, dan indikator visual (CircularProgress, Sparkline, atau Status Pill).
   - Seluruh kartu berfungsi sebagai tombol interaktif menuju modal analitis terkait.
   - **Responsive Grid**:
     - Desktop / Tablet (`xl:grid-cols-5`, `sm:grid-cols-3`): 5 kolom sejajar rata.
     - Mobile (`< sm`): 4 kartu pertama tersusun dalam grid seimbang 2×2. Kartu ke-5 ("Menunggu ACC") otomatis menjadi kartu kompak lebar penuh (`max-sm:col-span-2 max-sm:min-h-[64px]`) di bawahnya, menghilangkan ruang kosong tanpa mengubah tata letak desktop.
2. **`MemberCard`**:
   - Menampilkan avatar inisial, nama, tim, status laporan (sudah lapor, telat, belum lapor), capaian to-do harian, skor disiplin, dan progres bar.
3. **`TeamCard`**:
   - Menampilkan nama tim, rata-rata disiplin, rasio pengiriman laporan hari ini, dan to-do tim hari ini.
4. **`InsightPanel`**:
   - Panel ringkasan maksimal 3 insight penting dengan penanda keparahan warna (bad, warn, info). Klik kartu membuka modal analitis insight lengkap.

## 04. Grafik Analitis & Animasi

- **`SmoothAreaChart`**: Kurva monotone halus tanpa distorsi puncak palsu, arsiran gradien tipis, sumbu Y berawal dari 0, crosshair vertikal, tooltip kustom terformat tanggal & nilai WIB, dan interaksi klik titik untuk rincian tanggal.
- **`SimpleBarChart`**: Diagram batang vertikal bertumpuk (stacked) dengan palet status (Tepat, Terlambat, Kosong).
- **`DonutChart`**: Diagram donat interaktif status persetujuan karya (Di-ACC, Menunggu ACC, Ditolak, Tanpa ACC), dengan pusat angka total dan seleksi segmen.
- **`CircularProgress` & `Sparkline`**: Komponen visual SVG ringan untuk progres instan tanpa membebani render DOM.
- **Motion Presets (`@/components/spv3/motion`)**:
  - `DUR.chart` (900ms): Masuk grafik sekali saat inisialisasi.
  - `DUR.modal` (200ms): Masuk modal memudar + scale 0.97 → 1.
  - `stagger` + `fadeUp`: Masuk elemen bertahap (50ms offset).
  - Mendukung preferensi aksesibilitas `prefers-reduced-motion` untuk menonaktifkan animasi.

## 05. Modal Analitis Besar (`@/components/ui/dialog`)

- **Dimensi**:
  - Desktop Laptop: `xl` (88vw, maks 1440px) atau `lg` (80vw, maks 1180px), tinggi maks 90dvh.
  - Tablet (≥ 768px): 94vw × 94dvh.
  - Ponsel HP: Layar penuh (`100dvh`) dengan dukungan area aman (`safe-area-inset`).
- **Latar & Tumpukan**: Overlay backdrop blur 7px (`z-50`), konten modal solid tanpa blur.
- **Tumpukan Navigasi Internal**: `DetailHost` mengelola tumpukan riwayat analitis dengan tombol "Kembali" saat mengeklik rincian anggota atau tanggal dari dalam modal.
- **Fokus Aksesibel**: Radix UI mengelola penguncian fokus, Escape key, dan pengembalian fokus otomatis saat modal ditutup (`useDetail().returnFocus`).

## 06. Standar Visual Modal Insight (Insight Metadata Styling)

Sesuai penyempurnaan Tahap 4:
1. **Tanpa Bar Interpretasi Berwarna**: Tidak lagi menggunakan bilah oranye mencolok selebar kontainer. Menggunakan kotak ringkasan netral (`Ringkasan Analisis`) dengan tipografi elegan dan terstruktur.
2. **Tanpa Badge Verifikasi Berulang**: Menghilangkan lencana "Fakta terverifikasi" dan "Interpretasi" di setiap judul seksi.
3. **Pemisahan Alami (Natural Section Headings)**:
   - *Metrik & Fakta Terverifikasi*: Menampilkan angka metrik terbukti secara tegas.
   - *Dugaan Penyebab (Hipotesis)*: Diberi keterangan natural tanpa badge berwarna mencolok.
   - *Rekomendasi Tindakan*: Urutan langkah tindakan bernomor dengan ikon netral.
4. **Hirarki Metrik Menonjol**: Angka metrik dibuat besar dan dominan (`text-[24px] font-bold`), sedangkan teks pendukung (seperti rincian hari atau penyebut) diletakkan sebagai teks sekunder (`text-[12px] text-[var(--s3-muted)]`).
5. **Metadata & Penafian Data Contoh**: Waktu analisis, sumber analisis, dan cakupan anggota ditampilkan sekali di footer modal secara padat dan netral, disertai penafian tegas bahwa data merupakan data contoh (simulasi prototipe), bukan data produksi riil.

## 07. Navigasi Bawah Mobile (Floating Sticky Bottom Navigation)

- **Posisi**: Mengambang di bagian bawah layar ponsel (`fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 z-30 md:hidden`).
- **Tampilan**:
  - Permukaan putih solid pada mode terang (`#FFFFFF`), permukaan gelap pekat pada mode gelap (`#1D2024`).
  - Sudut membulat modern (`rounded-[22px]`) dan elevasi bayangan halus.
  - Tidak ada scrollbar horizontal dan tidak ada pembatasan overflow horizontal.
  - Safe-area aware: Menghormati lekukan layar ponsel bawah.
  - Safe padding halaman: Wrapper utama memiliki `pb-[calc(5.5rem+env(safe-area-inset-bottom))]` pada mobile sehingga konten bawah halaman tidak pernah tertutup oleh bilah navigasi.
- **5 Menu Utama**:
  1. **Beranda** (ikon `House`): Status aktif Turkish Blue (`text-[var(--s3-action)] font-semibold`).
  2. **To-do** (ikon `ListTodo`).
  3. **Laporan** (ikon `Send`).
  4. **Kalender** (ikon `CalendarDays`).
  5. **Lainnya** (ikon `Ellipsis`): Membuka dialog navigasi kustom shadcn/ui.
- **Menu Dialog "Lainnya"**:
  - Menampilkan seluruh rute resmi yang diotorisasi tanpa menghapus hak akses:
    - *Halaman Utama & Operasional*: Target KPI, Quality Control, Performa Sosmed, Anggota, KPI Scorecard, Leaderboard.
    - *Perencanaan & Dokumen*: Target Mingguan, Request Marketing, Buat Naskah, Validasi KPI, Panduan KPI, Pengaturan.
    - *Tema Tampilan*: Tombol toggle mode terang / gelap.
  - Memiliki target sentuh minimal 48px dan pelapisan z-index yang tepat di bawah modal analitis layar penuh (`z-50`).

## 08. Persyaratan Aksesibilitas

1. **Focus Outlines**: Seluruh elemen interaktif menggunakan `.s3-focus` yang mereset outline pada klik tetikus/sentuhan biasa, tetapi menampilkan cincin fokus 2px Turkish Blue tajam saat dinavigasi dengan keyboard (`:focus-visible`).
2. **Ukuran Target Sentuh**: Minimal 48×48px untuk semua tombol kontrol mobile.
3. **Peran ARIA & Skema Warna**: Semua ikon dekoratif diberi `aria-hidden`, tombol memiliki `aria-label` deskriptif atau teks terbaca oleh screen reader, dan kontras warna memenuhi standar WCAG AA.
