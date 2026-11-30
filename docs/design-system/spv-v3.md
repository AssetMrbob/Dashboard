# Design system SPV v3 (Creative Marketing Dashboard)

Status: prototipe dengan DATA CONTOH di `/preview-dashboard/spv-v3` (mode gelap: `?tema=gelap`).
Belum dipakai halaman asli. Database, login, hak akses, dan rumus KPI tidak diubah.

## Fondasi

| Bagian | Pilihan | Lokasi |
|---|---|---|
| Komponen dasar | shadcn/ui (ditulis manual, tidak memakai `npx shadcn`), di atas Radix UI | `src/components/ui/` |
| Grafik | shadcn Chart + Recharts 3 | `src/components/ui/chart.tsx`, `src/components/spv3/charts.tsx` |
| Animasi | Motion (`motion/react`) + animasi bawaan Recharts | `src/components/spv3/motion.ts` |
| Token tema | Variabel CSS `--s3-*` pada `[data-spv3]` | `src/components/spv3/theme.css` |
| Gabung kelas | `cn()` (clsx + tailwind-merge) | `src/lib/utils.ts` |

Grafik lama (`src/components/charts.tsx`, `src/components/dashboard/*`) masih SVG manual dan tidak disentuh.

## Token tema

Tema dipasang di `<html data-spv3="light|dark">` (oleh `Spv3Dashboard`) supaya isi portal
(Dialog, Select, Popover, Tooltip) ikut bertema. Semua permukaan kartu solid, tidak transparan.

| Token | Terang | Gelap | Pakai untuk |
|---|---|---|---|
| `--s3-canvas` | #F3F5F6 | #121416 | Latar halaman |
| `--s3-card` | #FFFFFF | #1D2024 | Kartu, modal, menu |
| `--s3-nested` | #F5F7F8 | #25292E | Kotak di dalam kartu |
| `--s3-border` | #E8ECEF | #2C3035 | Garis tepi |
| `--s3-text` | #18181B | #F4F4F5 | Teks utama |
| `--s3-muted` | #71717A | #A6AAB4 | Teks kedua |
| `--s3-action` | #08778D | #67D6E8 | Tombol utama, tautan, tab aktif |
| `--s3-brand` | #08AFCB | #08AFCB | Grafik, cincin, bar |
| `--s3-brand-2..4` | turunan biru | turunan biru | Segmen grafik tambahan |
| `--s3-warn` / `-soft` / `-fill` | amber | amber | Terlambat, menunggu |
| `--s3-bad` / `-soft` | merah tenang | merah tenang | Kosong, belum lapor, ditolak |

Kelas bersama: `.s3-surface` (kartu), `.s3-nested` (kotak dalam), `.s3-focus` (cincin fokus), `.s3-tnum` (angka sejajar).
Mode terang memakai bayangan halus, mode gelap memakai permukaan solid dan garis tipis.

## Animasi (`motion.ts`)

| Preset | Nilai |
|---|---|
| Masuk grafik | 900 ms (`DUR.chart`), sekali saat muncul |
| Masuk bagian halaman | 500 ms naik + memudar, berurutan 50 ms |
| Interaksi kecil (hover, fokus) | 150–200 ms (`DUR.micro`) |
| Modal | 200 ms memudar + skala 0.97 → 1 |
| Angka | naik dari 0 sekali (`CountUp`), tidak diulang saat scroll |

Semua animasi mati bila pengguna memilih "kurangi gerak" (`prefers-reduced-motion`).

## Komponen

### `src/components/ui` (shadcn/ui kustom)

Card, Button (`primary`, `secondary`, `ghost`, `link`, `danger`; ukuran `sm`, `md`, `pill`, `icon`),
Dialog (modal analitis), Select, Popover, Tooltip (+ `Hint`), Tabs, Progress, Table, Calendar,
Avatar, Skeleton, ScrollArea, Command, Chart (`ChartContainer`, `ChartTooltipContent`, `ChartLegendContent`).

### `src/components/spv3`

| Komponen | Isi | Interaksi |
|---|---|---|
| `SmoothAreaChart` | Garis halus (kurva monotone, tidak membuat puncak palsu), arsiran tipis, sumbu Y dari 0 | Crosshair, tooltip tanggal + metrik + nilai, titik aktif, klik titik = detail. Sentuh: tap 1 tooltip, tap 2 detail |
| `SimpleBarChart` | Batang vertikal / horizontal / bertumpuk | Tooltip, klik batang = detail |
| `DonutChart` | Segmen + legenda nilai dan persen | Segmen tumbuh, sorot segmen, legenda bisa diklik |
| `CircularProgress` | Cincin satu warna (SVG ringan) | Bergerak ke nilai, tooltip pembilang/penyebut/persen |
| `Sparkline` | Garis tren kecil (SVG ringan) | Garis tergambar sekali |
| `Meter`, `PercentMeter` | Bar progres dengan penyebut jelas | Bergerak ke nilai, tooltip "a dari b (x%)" |
| `MetricCard` | Label, angka besar, satu indikator | Seluruh kartu tombol, angka naik, hover naik 2px |
| `MemberCard` | Inisial, nama, tim, status lapor, to-do, disiplin, satu bar | Seluruh kartu tombol → modal anggota |
| `TeamCard` | Nama tim, disiplin, bar, lapor hari ini, to-do hari ini | Seluruh kartu tombol → modal tim |
| `InsightPanel` | Maksimal 3 insight | Klik → modal insight |
| `ReportCalendar` | Heatmap semua hari kerja periode, jam kirim WIB 24 jam, "–" bila kosong | Tooltip per sel, klik sel = laporan, klik tanggal = laporan seluruh tim, panah keyboard |
| `MemberPicker`, `DateFilter`, `OptionSelect` | Dropdown kustom (Command, Calendar, Select) | Bisa dicari, keyboard |
| `LoadingState`, `EmptyState`, `ErrorState` | Keadaan memuat, kosong, gagal | |
| `DetailHost` + `useDetail()` | Satu modal analitis untuk semua detail | Tumpukan detail dengan tombol Kembali |

### Modal analitis (`ui/dialog.tsx`)

- Laptop: `xl` 88vw (maks 1440px) atau `lg` 80vw (maks 1180px), tinggi maks 90dvh.
- Tablet (768px ke atas): 94vw × 94dvh.
- HP: layar penuh dengan safe area.
- Latar gelap transparan dengan blur 7px. Isi modal solid, tanpa blur.
- Radix mengurus fokus, Escape, kunci scroll latar. Fokus kembali ke tombol pembuka lewat `useDetail().returnFocus`.

## Aturan pakai

1. Ringkasan = cepat dipahami. Penjelasan panjang hanya di modal.
2. Warna peringatan hanya untuk pengecualian (terlambat, kosong, menunggu).
3. Bar progres hanya bila penyebutnya jelas.
4. Angka resmi dari logika deterministik (`src/lib/dashboard.ts`; prototipe menyalin rumusnya di `spv3/stats.ts`).
5. Insight memisahkan "Fakta terverifikasi" dan "Interpretasi". Model `Insight` di `spv3/insights.ts` siap diisi Gemini nanti; prototipe belum memanggil Gemini.
6. Jangan memakai dropdown bawaan browser atau laci samping.

## Catatan data contoh

`spv3/fixtures.ts` mengikuti bentuk `Profile`, `Todo`, `DailyReport`, `KpiIndicator`, `KpiRealisasi`, dan status QC.
Rencana besok tidak punya kolom sendiri; isinya ada di `notes` ("Catatan & Rencana Besok").
Laporan menampilkan `todo_summary` (salinan saat dikirim), bukan to-do terbaru.
Tes: `tests/spv3-fixtures.test.ts`.
