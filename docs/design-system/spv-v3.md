# Design System SPV v3 (Creative Marketing Dashboard)

> **STATUS: PERMANENT DESIGN SYSTEM LOCK (PHASE 08C — OWNER APPROVED, portable v1.1.0)**<br />
> Tanggal Penguncian: 30 November 2026<br />
> Otoritas Visual: **Creative Marketing SPV Dashboard v3** (`/preview-dashboard/spv-v3`)<br />
> Katalog Komponen: `/dev/design-system` (khusus lingkungan pengembangan)<br />
> Visual Baseline: `docs/design-system/baseline/` (Commit Hash: `691412861c1349bdac2fbc55275ebb3f879303c6`)

> **Final Lock Phase 08C (disetujui owner):** Commit Dashboard `ec78887` menetapkan brand kanonikal `#13C4E9`, rail tinggi penuh, layout fluid, dan palet komposisi monokromatik. Implementasi portabel disinkronkan ke `@mrbob/design-system` v1.1.0 serta `mrbob-web-starter` v1.1.0.

---

## 01. Hierarki Otoritas Desain (Design Authority Hierarchy)

1. **Implementasi Terkini SPV V3** (`src/components/spv3/*`, `src/components/ui/*`, `src/app/preview-dashboard/spv-v3/*`).
2. **Token Desain & Reusable Components** (`src/components/spv3/theme.css`, `globals.css`).
3. **Dokumentasi Desain Sistem Resmi** (Dokumen ini: `docs/design-system/spv-v3.md`).
4. **Baseline Visual Acceptance Screenshot** (`docs/design-system/baseline/*`).
5. *Referensi Figma / Desain Lama*: Untuk acuan historis saja, tidak boleh menimpa implementasi yang telah disetujui.

> [!IMPORTANT]
> Tahap eksplorasi visual telah selesai secara resmi. Desain SPV V3 berbasis **shadcn/ui** dengan identitas Turkish Blue adalah acuan tunggal (*Single Source of Truth*) untuk seluruh aplikasi Creative Marketing Dashboard. Tidak boleh membuat konsep alternatif baru.

---

## 02. Fondasi Teknis & Import Paths

| Bagian | Pilihan Teknologi | Lokasi / Import Path |
|---|---|---|
| Komponen UI dasar | shadcn/ui kustom di atas Radix UI | `@/components/ui/` (`dialog`, `card`, `button`, `tabs`, `select`, `tooltip`, `avatar`, `input`, dll.) |
| Grafik analitis | shadcn Chart + Recharts 3 | `@/components/ui/chart`, `@/components/spv3/charts` |
| Timeline kepatuhan | Reporting Pattern Timeline / Heatmap | `@/components/spv3/reporting-timeline` |
| Perbandingan horizontal | Discipline vs Team Benchmark Bars | `@/components/spv3/discipline-comparison` |
| Navigasi bawah mobile | Floating Sticky Bottom Navigation | `@/components/spv3/mobile-bottom-nav` |
| Animasi & transisi | Motion (`motion/react`) | `@/components/spv3/motion` |
| Token tema | Variabel CSS `--s3-*` pada `[data-spv3]` | `@/components/spv3/theme.css` |
| Penggabung kelas | `cn()` (clsx + tailwind-merge) | `@/lib/utils` |
| Data & kalkulasi | Fixture deterministik + model statistik SPV | `@/components/spv3/fixtures`, `@/components/spv3/stats` |
| Model insight & registri | Model terstruktur & visualisasi registri | `@/components/spv3/insights` |
| Host detail analitis | Satu modal analitis terpadu (`useDetail`) | `@/components/spv3/detail-host`, `@/components/spv3/detail-context` |

---

## 03. Token Tema & Identitas Visual (Turkish Blue)

Tema diaktifkan pada atribut `<html data-spv3="light|dark">` agar seluruh elemen dan portal (Dialog, Select, Popover, Tooltip) ikut bertema secara serentak. Semua permukaan kartu bersifat solid.

| Token | Terang (Light) | Gelap (Dark) | Peruntukan |
|---|---|---|---|
| `--s3-canvas` | `#F3F5F6` | `#121416` | Latar belakang kanvas halaman |
| `--s3-card` | `#FFFFFF` | `#1D2024` | Kartu utama, dialog modal, menu mengambang |
| `--s3-nested` | `#F5F7F8` | `#25292E` | Kontainer kotak sekunder dalam kartu |
| `--s3-border` | `#E8ECEF` | `#2C3035` | Garis tepi / border |
| `--s3-text` | `#18181B` | `#F4F4F5` | Tipografi teks primer |
| `--s3-muted` | `#71717A` | `#A6AAB4` | Tipografi teks sekunder / deskripsi |
| `--s3-action` / `--s3-brand` / `--s3-chart` | `#13C4E9` | `#13C4E9` | Brand utama, permukaan aksi aktif, cincin progres, garis dan isi grafik |
| `--s3-action-text` | `#006D82` | `#63D9F1` | Teks tautan dan aksen yang kontras terhadap permukaan |
| `--s3-on-action` | `#06313B` | `#062C36` | Teks/ikon di atas permukaan biru terang |
| `--s3-action-hover` / `--s3-action-pressed` | `#0DB0D2` / `#079ABA` | `#54D3EE` / `#0DB0D2` | Turunan interaksi dari brand utama |
| `--s3-soft` / `--s3-brand-border` | `#E5F9FD` / `#9BE8F6` | Biru transparan / `#317E9A` | Permukaan dan garis seleksi lembut |
| `--s3-brand-2..4` | Turunan biru terang | Turunan biru gelap | Aksen dan permukaan UI |
| `--s3-output-2..4` | Biru sedang hingga gelap | Biru sedang hingga gelap | Segmen komposisi output berkontras tinggi, bersama `--s3-brand` |
| `--s3-warn` / `-fill` | Amber (`#B45309`) | Amber terang (`#F5B754`) | Status terlambat, to-do menunggu ACC |
| `--s3-bad` / `-soft` | Merah tenang (`#B42318`) | Merah lembut (`#F08A7E`) | Belum lapor, ditolak QC |
| `--s3-ok` | Hijau (`#15803D`) | Hijau terang (`#5BE08C`) | Status valid, laporan tepat waktu |

### Kelas Utilitas Bersama:
- `.s3-surface`: Latar `--s3-card`, border `--s3-border`, radius `--s3-radius` (20px), bayangan halus.
- `.s3-nested`: Latar `--s3-nested`, border `--s3-border`, radius `--s3-radius-sm` (14px).
- `.s3-focus`: Reset outline pada pointer click, cincin fokus keyboard terstandarisasi (`:focus-visible` 2px solid `--s3-brand`, offset 2px).
- `.s3-tnum`: Tipografi tabular (`font-variant-numeric: tabular-nums`).
- `.s3-shell-layout` dan `.s3-desktop-rail`: Rail tetap berjarak 24px dari tepi kiri/atas/bawah, lebar 62px, dengan offset konten `24px + 62px + 24px = 110px` pada desktop dan padding kanan 24px. Konten desktop memakai lebar fluid tanpa batas maksimum; mobile tetap memakai padding shell 12px.

---

## 04. Varian Kartu Metrik & Penyelarasan Vertikal

### Aturan utama: Compact & Proportional (Owner ACC, Phase 09F)
- Minimalkan blank space yang tidak memiliki fungsi; tinggi panel mengikuti isi, elemen terkait berdekatan, dan komposisi proporsional. Jangan menambah dekorasi atau visual repetitif untuk memenuhi ruang.
- Untuk halaman operasional, gunakan satu container strip berisi angka status sejenis, tanpa donut berulang. Metrik kualitas berbeda boleh memiliki container tersendiri. Panel sejajar harus stretch sama tinggi, isi rata tengah vertikal, tanpa menambah tinggi hanya untuk visual.
- Gunakan gap 6–12px untuk pasangan label/angka/visual dan padding compact 10–16px sebagai titik awal; ukuran mengikuti kebutuhan isi, aksesibilitas, serta breakpoint. Hindari penyebaran angka dan grafik ke ujung kartu tanpa pembatas lebar. Tetap gunakan token SPV v3 dan kontrol shared; mobile tanpa overflow halaman.
- Referensi yang telah disetujui owner: QC summary dengan empat angka status dalam satu strip, divider vertikal, serta kartu nilai revisi terpisah dengan label di kiri dan satu radial ring di kanan. Dua container sama tinggi desktop. Ditolak hanya disembunyikan dari ringkasan, bukan dihapus dari workflow.
- Untuk perubahan tata letak yang memerlukan persetujuan, tampilkan prototype visual secara langsung; jangan mengganti prototype dengan uraian panjang.


### Penyelarasan Vertikal (Vertical Centering)
- Wadah kartu mengadopsi `flex min-h-[112px] items-center justify-between gap-3 p-4`.
- Teks label dan nilai numerik diatur dalam kontainer `flex flex-col justify-center` dengan margin seimbang.
- Indikator kanan (CircularProgress, Sparkline, Badge status) berada di tengah vertikal (`flex items-center justify-center`).

### Tata Letak Responsif:
- **Desktop / Tablet (`lg:grid-cols-5`, `sm:grid-cols-3`)**: 5 kartu berderet horizontal dengan tinggi seragam dan baseline nilai sejajar.
- **Mobile (`< sm`)**:
  - 4 kartu pertama (`To-do hari ini`, `To-do periode`, `Disiplin laporan`, `Output selesai`) tersusun dalam grid seimbang 2×2.
  - Kartu ke-5 (`Menunggu ACC`) menggunakan varian `compactOnMobile` (`max-sm:col-span-2 max-sm:min-h-[64px] max-sm:items-center max-sm:py-3.5 max-sm:px-4 max-sm:flex max-sm:items-baseline max-sm:gap-3`), mengisi lebar penuh di bawah grid 2×2 secara proporsional.

---

### Standar Insight Naratif (Phase 09H)

- Gunakan `InsightList` dari `@/components/spv3/insight-list` sebagai komponen bersama untuk panel insight naratif dan detail analitis. Acuan tampilan adalah Insight Social Media Performance yang telah ACC: ikon Zap, judul Insight, ringkasan yang ringkas, tombol Detail analisis, dan dialog analitis shared.
- Isi, bukti, dan rekomendasi mengikuti data serta domain halaman masing-masing; jangan menyalin metrik sosmed ke KPI atau menambahkan target improvement tanpa persetujuan. Analisis deterministik tetap diberi penanda belum AI aktual.
- Validasi KPI dan Pengaturan Target merupakan halaman operasional: langsung tampilkan filter dan tabel, tanpa strip ringkasan atau Insight (revisi final owner Phase 09H). Jumlah pengajuan tetap di header tabel dan total bobot di footer tabel target.
- Komponen shared tetap dipakai Social Media Performance dan menjadi acuan panel insight naratif lain bila diperlukan. Jangan menambahkan Insight ke halaman operasional tanpa kebutuhan analitis. Panel dashboard interaktif dengan workflow khusus tetap dipertahankan sampai migrasi terverifikasi.
- Modal Detail analisis: setiap topik memiliki container accordion sendiri, isi vertikal satu kolom pada semua breakpoint. Deep Insight menggunakan halaman penuh dengan AppShell dan PageHeader existing. Setiap topik dapat dibuka/ditutup; angka utama dan perbandingan memiliki nested container terpisah, desktop 10:90 (minimum indikator 112px), mobile satu kolom. Rekomendasi AI di bawahnya, menggantikan rekomendasi sistem ketika hasil tersedia. Detail bukti dan batasan dapat dibuka jika diperlukan; tidak ada panggilan API saat membuka halaman.

## 05. Reporting Pattern Timeline / Heatmap (`@/components/spv3/reporting-timeline`)

Menggantikan diagram batang bertumpuk sebelumnya yang tidak informatif untuk insight kepatuhan laporan.

### Karakteristik & Aturan Tampilan:
1. **Baris**: Menampilkan anggota tim yang terdampak (misal: Anggota H dan Anggota D). Kolom nama bersifat `sticky` di sebelah kiri saat tabel digeser horizontal. Dilengkapi avatar dengan inisial otomatis.
2. **Kolom**: 15 hari kerja berjalan dalam periode analisis (`ELAPSED`). Tanggal hari ini ditandai dengan sorotan khusus.
3. **Sel Data**:
   - Menampilkan jam pengiriman aktual berformat `HH:mm` WIB.
   - Laporan kosong ditampilkan dengan tanda strip tegas (`—`), bukan jam palsu.
   - Hari ini yang belum lapor diberi garis tepi putus-putus (`border-dashed border-[var(--s3-bad)]`).
4. **Warna Status (Rendah Kejenuhan)**:
   - *Tepat Waktu (≤ 16:30 WIB)*: Permukaan biru lembut (`bg-[var(--s3-soft)] text-[var(--s3-action)] font-semibold`).
   - *Terlambat (> 16:30 WIB)*: Permukaan amber lembut (`bg-[var(--s3-warn-soft)] text-[var(--s3-warn)] font-bold`).
   - *Kosong*: Permukaan merah lembut (`bg-[var(--s3-bad-soft)] text-[var(--s3-bad)] font-bold`).
5. **Interaksi & Aksesibilitas**:
   - **Hover / Fokus Keyboard**: Tooltip interaktif berisi nama anggota, hari dan tanggal lengkap, status kepatuhan, jam/keterlambatan, dan petunjuk klik.
   - **Klik Sel**: Membuka dokumen laporan harian historis terkait (`open({ kind: "report", userId, date })`) dalam dialog analitis.
   - **Klik Judul Tanggal**: Membuka tinjauan laporan seluruh tim untuk tanggal tersebut (`open({ kind: "day", date })`).

---

## 06. Standar Visualisasi Bukti & Analisis

| Pertanyaan Analitis | Tipe Visualisasi yang Disetujui | Komponen / Implementasi |
|---|---|---|
| Kepatuhan laporan & pola berulang | Timeline / Matriks Kalender Heatmap | `ReportingTimeline` (`@/components/spv3/reporting-timeline`) |
| Perbandingan performa individu vs tim | Batang perbandingan horizontal (poin persentase) | `DisciplineComparison` (`@/components/spv3/discipline-comparison`) |
| Tren produktivitas & volume to-do | Kurva garis halus kontinu (Area/Line) | `SmoothAreaChart` (`@/components/spv3/charts`) |
| Bottleneck alur persetujuan & QC | Diagram donat dengan segmen interaktif | `DonutChart` (`@/components/spv3/charts`) |
| Pencapaian KPI mingguan/bulanan | Bar progres atau bullet chart | `CircularProgress`, `Progress` |

Seluruh grafik komposisi output SPV, Leader, dan halaman produksi menggunakan konfigurasi bersama `src/lib/output-composition-colors.ts`: primary `#13C4E9` dan tiga shade `--s3-output-2..4` yang terpisah jelas. Warna merah, kuning, dan hijau dipakai hanya untuk status semantik yang relevan, bukan untuk segmen komposisi.

---

## 07. Navigasi Bawah Mobile (Floating Sticky Bottom Navigation)

- **Posisi**: Mengambang di bagian bawah layar ponsel (`fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 z-30 md:hidden`).
- **Komponen**: `MobileBottomNav` (`@/components/spv3/mobile-bottom-nav`).
- **Tampilan**:
  - Permukaan putih solid pada mode terang (`#FFFFFF`), gelap solid pada mode gelap (`#1D2024`).
  - Sudut membulat modern (`rounded-[22px]`) dan elevasi bayangan halus tanpa scrollbar horizontal.
  - Safe-area aware dengan padding aman halaman bawah (`pb-[calc(5.5rem+env(safe-area-inset-bottom))]`).
- **5 Menu Utama**:
  1. **Beranda** (ikon `House`): Status aktif Turkish Blue (`text-[var(--s3-action)] font-semibold`).
  2. **To-do** (ikon `ListTodo`).
  3. **Laporan** (ikon `Send`).
  4. **Kalender** (ikon `CalendarDays`).
  5. **Lainnya** (ikon `Ellipsis`): Membuka dialog shadcn/ui berisi semua rute navigasi terotorisasi dan sakelar tema.

---

## 08. Panduan Migrasi Halaman Masa Depan (Future Migration Guidelines)

Ketika mengimplementasikan halaman produksi berbasis design system SPV v3:
1. **Langkah 1 (Audit Komponen)**: Pastikan semua elemen UI dipetakan ke registri komponen yang ada di `@/components/spv3/*` atau `@/components/ui/*`. Jangan menulis kartu atau styling manual baru.
2. **Langkah 2 (Aktivasi Token Tema)**: Pastikan atribut `data-spv3="light"` atau `data-spv3="dark"` terpasang pada elemen induk halaman atau `html` agar semua komponen dan portal Dialog/Select/Tooltip mewarisi token warna seragam.
3. **Langkah 3 (Koneksi Data)**: Sambungkan hook data riil (Supabase / server action) ke props komponen tanpa memodifikasi formula kalkulasi KPI atau skema data yang ada.
4. **Langkah 4 (Verifikasi)**: Ikuti protokol pada bagian 09 menurut risiko perubahan. Full QA pada milestone dan sebelum production release mencakup desktop 1920px/1440px/1280px, mobile 360px/390px/430px, dan kedua tema.

---

## 09. Protokol Implementasi, Visual QC, dan QA

- Visual QC dilakukan oleh owner bersama ChatGPT. Codex fokus pada implementasi.
- Revisi UI minor cukup `npm run typecheck`, `git diff --check`, dan satu targeted runtime smoke test. Gunakan output terminal dan laporan singkat.
- Jangan jalankan full regression, production build, full browser matrix, atau screenshot otomatis kecuali diperlukan karena risiko perubahan atau diminta owner.
- Jangan ulang audit yang sudah selesai. Baca hanya file yang relevan dengan pekerjaan.
- Jika keamanan atau business logic terdampak, pengujian pada bagian tersebut tetap wajib.
- Full QA dilakukan pada milestone dan sebelum production release.
