# Permanent Visual Acceptance Baseline — SPV V3

> **BASELINE COMMITTED AT:** `691412861c1349bdac2fbc55275ebb3f879303c6`  
> **BRANCH:** `desain/spv-v3-refinements`  
> **ROUTE:** `/preview-dashboard/spv-v3`  
> **APPROVAL:** Owner Final Visual Approval (Phase 04A / Phase 05)

Dokumen ini mencatat paket visual baseline resmi yang menjadi acuan absolut (Visual Authority) bagi seluruh komponen dan tampilan antarmuka Creative Marketing Dashboard. Setiap perubahan visual di masa depan tidak boleh menyimpang dari karakteristik visual di bawah ini.

---

## Daftar Tangkapan Layar Baseline (14 Visual Reference)

| File | Resolusi & Tema | Deskripsi Visual |
|---|---|---|
| `01-desktop-1440-light.png` | 1440px · Mode Terang | Tampilan penuh dashboard desktop dengan 5 kartu metrik sejajar, grafik area monotone, radar output, dan feed aktivitas. |
| `02-desktop-1440-dark.png` | 1440px · Mode Gelap | Tampilan dashboard mode gelap dengan kontras WCAG AAA dan latar gelap `--s3-canvas: #121416`. |
| `03-desktop-1280.png` | 1280px · Mode Terang | Layout responsif desktop medium (laptop standar) tanpa pemotongan teks atau overflow horizontal. |
| `04-mobile-360.png` | 360px · Mode Terang | Viewport mobile terkecil: grid metrik 2×2, Menunggu ACC full-width, kartu anggota vertikal rapat. |
| `05-mobile-390-light.png` | 390px · Mode Terang | Viewport iPhone standar: proporsi padding seimbang, chart responsif, bottom nav mengambang. |
| `06-mobile-390-dark.png` | 390px · Mode Gelap | Viewport iPhone dark mode: permukaan elevated `--s3-card: #1d2024` dengan teks tajam `#f4f4f5`. |
| `07-mobile-430.png` | 430px · Mode Terang | Viewport mobile lebar (iPhone Pro Max / Android plus) dengan pemanfaatan ruang layar optimal. |
| `08-corrected-metric-cards.png` | Zoom Kartu Metrik | Bukti perataan vertikal (`items-center`) pada kelima kartu metrik utama. |
| `09-insight-reporting-timeline.png` | Desktop Modal · Terang | Visualisasi **ReportingTimeline** menggantikan stacked bar chart dengan matriks 15 hari kerja. |
| `10-insight-modal-dark.png` | Desktop Modal · Gelap | Modal analitis dalam mode gelap dengan kontras sumbu dan sel heatmap yang jelas. |
| `11-timeline-hover-tooltip.png` | Interaksi Hover | Popover tooltip interaktif saat kursor berada di atas sel tanggal (menampilkan jam dan status). |
| `12-historical-report-from-timeline.png` | Navigasi Bertingkat | Pembukaan dokumen laporan harian asli langsung dari klik sel tanggal di timeline (stacked dialog). |
| `13-mobile-insight-modal.png` | 390px Mobile Modal | Tampilan modal analitis di layar ponsel dengan scroll internal vertikal dan tabel scroll horizontal. |
| `14-floating-bottom-nav.png` | Mobile Bottom Nav | Bilah navigasi bawah sticky mengambang 5 item dengan active state Turkish Blue dan safe-area bottom. |

---

## Ketentuan Verifikasi Baseline

1. **Pixel Integrity**: Tidak ada elemen terpotong (*clipped*) atau teks meluap (*overflow*) pada viewport 360px hingga 1440px.
2. **Color Contrast**: Rasio kontras teks utama terhadap background minimal 4.5:1 (WCAG AA) dan teks penting melebihi 7:1 (WCAG AAA).
3. **Motion**: Animasi transisi dialog dan hover kartu mengikuti kurva `[0.16, 1, 0.3, 1]` dengan durasi 160ms–240ms (`src/components/spv3/motion.ts`).
