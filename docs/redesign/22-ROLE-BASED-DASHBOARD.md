# DOKUMENTASI TEKNIS: DASHBOARD BERBASIS PERAN — LEADER & STAFF (PHASE 08)

> **STATUS: SELESAI & TERUJI (PHASE 08)**  
> Tanggal: 30 November 2026  
> Branch: `desain/spv-v3-refinements`  
> Jalur Pratinjau Terisolasi:  
> - Leader Dashboard: `/preview-dashboard/leader-v3`  
> - Staff Dashboard: `/preview-dashboard/staff-v3`  
> Standar Desain: Mr.BOB UI (`mrbob-ui`) & Sistem Desain SPV V3 Terkunci (`AGENTS.md`)  
> Prinsip Kunci: *Different roles require different information architecture, not different visual identities.*

---

## 1. RINGKASAN EKSEKUTIF (EXECUTIVE SUMMARY)

Fase 08 telah berhasil diselesaikan dengan merancang dan mengimplementasikan antarmuka dashboard operasional berbasis peran (*Role-Based Dashboards*) untuk dua tingkatan peran utama:
1. **Leader Dashboard (`/preview-dashboard/leader-v3`)**: Antarmuka monitoring operasional tingkat tim (*team-level monitoring*) yang disederhanakan dari SPV Dashboard v3, terisolasi ketat pada tim yang dipimpin oleh Leader (mendukung Tim Sosmed dan Tim Marketing menggunakan komponen reusable yang sama), tanpa menampilkan perbandingan lintas-tim yang tidak sah.
2. **Staff Dashboard (`/preview-dashboard/staff-v3`)**: Ruang kerja produktivitas personal (*personal productivity workspace*) yang berfokus pada tindakan berikutnya (*what to do next*), progres target KPI individual dinamis, pengingat tenggat, status persetujuan karya, dan disiplin pelaporan, tanpa memaksakan grafik gelombang (*wave chart*) atau komposisi manajerial SPV.

Seluruh implementasi menggunakan fondasi visual, token warna Turkish Blue (`#08AFCB`), tipografi, dan komponen `@/components/spv3/*` yang telah disetujui tanpa pengulangan eksplorasi visual.

---

## 2. INVENTARIS FITUR & HAK AKSES EKSISTING (EXISTING ROLE AUDIT)

Berdasarkan audit komprehensif terhadap file fondasi autentikasi (`src/lib/auth.ts`), navigasi (`src/lib/nav.ts`), mesin KPI (`src/lib/skor.ts`, `src/lib/kpi-otomatis.ts`), dan loader dashboard eksisting (`src/app/(app)/page.tsx`), berikut adalah matriks kapabilitas dan batasan resmi masing-masing peran:

| Dimensi | Super Admin / SPV (`super_admin`) | Leader Tim (`leader`) | Member / Staff (`member`) |
|---|---|---|---|
| **Fokus Antarmuka** | Pengawasan strategis lintas-divisi & konsolidasi performa | Monitoring operasional dan koordinasi tim mandiri | Ruang kerja produktivitas mandiri & pemenuhan KPI |
| **Lingkup Data** | Seluruh tim (Sosmed, Marketing, dsb.) & seluruh anggota | **Hanya tim yang dipimpin** (`m.team_id === profile.team_id`) | **Hanya data pribadi** (`user_id === profile.id`) |
| **Perbandingan Tim** | Ya (Sosmed vs Marketing) | **Tidak diizinkan** (dibatasi pada tim sendiri) | **Tidak diizinkan** |
| **Kueri Data Harian** | `dash_daily`, `daily_reports`, `todos` semua anggota | `dash_daily`, `daily_reports`, `todos` anggota tim | `todos`, `daily_reports`, `kpi_indicators` sendiri |
| **Hak Edit KPI** | Semua anggota di semua tim (`can_edit_kpi`) | Anggota ber-role member di timnya saja | Tidak ada hak edit (hanya mengajukan realisasi) |
| **Validasi / ACC** | Menyetujui/menolak output & validasi bukti KPI semua tim | Menyetujui/menolak output & validasi timnya | Hanya melihat status ACC / catatan revisi |
| **Menu Terbuka** | Seluruh menu (Anggota, Validasi, QC, Konten, Iklan) | Dashboard Tim, To-do, Laporan, Anggota, Validasi, QC | Dashboard Saya, To-do, Laporan Harian, Target KPI, Scorecard |
| **Menu Tertutup** | — | Pengaturan sistem global, data tim lain | Menu Anggota (`/anggota`), Validasi KPI (`/validasi`) |
| **Operasi Berbahaya** | Dilarang memicu mutasi di preview | Dilarang memicu mutasi di preview | Dilarang memicu `carry_over_todos` di preview |

---

## 3. ARSITEKTUR INFORMASI: LEADER DASHBOARD

### 3.1 Tujuan & Filosofi
Leader bertanggung jawab menjaga ritme kerja tim, memastikan tidak ada to-do yang tertahan, dan menjamin laporan harian terkirim tepat waktu sebelum pukul 16:30 WIB. Antarmuka Leader mengadopsi fondasi visual SPV V3 tetapi menyederhanakan hierarki informasi.

```
┌────────────────────────────────────────────────────────────────────────┐
│ AppShell (Desktop Rail / Mobile Bottom Nav terintegrasi)               │
├────────────────────────────────────────────────────────────────────────┤
│ 1. Header Ringkasan Tim (Nama Tim, Periode, Jam WIB, Mode Fixture)    │
│ 2. Hero Card: Pelaporan Hari Ini (CircularProgress, Tepat/Telat/Belum) │
│ 3. 5 Kartu Metrik Tim: To-do Hari Ini, Periode, Disiplin, Output, ACC  │
│ 4. Wawasan Operasional Tim (Deterministik: Kepatuhan, Antrean ACC, dll)│
│ 5. Ritme Produktivitas Tim (SmoothAreaChart) & Komposisi Output (Donut)│
│ 6. Grid Kinerja Anggota Tim (MemberCard dengan Filter Status)          │
│ 7. Timeline Kedisiplinan Pelaporan Tim (ReportingTimeline Matriks)     │
│ 8. Feed Aktivitas Terkini Tim                                          │
│ 9. Host Modal Analitis Terpusat (DetailHost via SpvDataProvider)       │
└────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Karakteristik Utama Leader Dashboard
1. **Dukungan Reusable untuk Sosmed & Marketing**: Komponen `LeaderDashboard` menerima props data terisolasi. Menggunakan tombol switcher pada mode contoh (`?tim=sosmed` atau `?tim=marketing`), antarmuka langsung menyajikan data Tim Sosmed (Content Creator, Video Editor, Desainer) atau Tim Marketing (Marketing Specialist, Ads Specialist, Content Planner) secara mulus.
2. **Pencegahan Perbandingan Lintas-Tim**: Tidak ada komponen `TeamCard` atau perbandingan horizontal antar divisi pada dashboard Leader.
3. **Wawasan Operasional Deterministik (`generateLeaderInsights`)**:
   - Anggota dengan kepatuhan laporan $< 80\%$ pada periode berjalan.
   - Status keterlambatan laporan sore ini (memperingatkan jika melewati pukul 16:30 WIB).
   - Antrean to-do output yang selesai dan membutuhkan tinjauan/ACC Leader.
   - Deteksi anggota dengan to-do terjadwal yang masih 0% selesai.

---

## 4. ARSITEKTUR INFORMASI: STAFF DASHBOARD

### 4.1 Tujuan & Filosofi
Staff membutuhkan kejelasan mengenai apa yang harus dikerjakan hari ini (*what to do next*), progres pencapaian KPI yang dibebankan, dan status persetujuan karyanya. Staff Dashboard sengaja **tidak meniru komposisi SPV**: tidak ada grafik area harian atau diagram donat yang tidak menambah nilai bagi staf.

```
┌────────────────────────────────────────────────────────────────────────┐
│ AppShell (Desktop Rail / Mobile Bottom Nav terintegrasi)               │
├────────────────────────────────────────────────────────────────────────┤
│ 1. Header Profil Personal (Nama, Jabatan, Tim, Tanggal Hari Kerja)     │
│ 2. Hero Card: Status Laporan Saya & Peringatan Tenggat (16:30 WIB)     │
│ 3. 4 Kartu Metrik Personal: To-do Hari Ini, Periode, Disiplin, Skor KPI│
│ 4. Wawasan Personal Deterministik (Sisa Target, Revisi, Tenggat Dekat) │
│ 5. Fokus Tugas Hari Ini (To-do List dengan Status, Kategori & Progres) │
│ 6. Progres Target KPI Pribadi (Dinamis sesuai SKOR.TS + Sisa Target)   │
│ 7. Status Output & Persetujuan (Menunggu ACC / Perlu Revisi)           │
│ 8. Tenggat Waktu Mendekat (Upcoming Deadlines)                         │
│ 9. Riwayat Kedisiplinan Pelaporan Saya (Kalender Strip 15 Hari Kerja)  │
└────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Perhitungan KPI Dinamis Sesuai Beban Anggota
Sesuai arahan ketat: **Target KPI tidak di-hardcode ke Desainer Grafis**.
Fungsi `calculateKpiProgress()` mengeksekusi rumus resmi aplikasi (`src/lib/skor.ts`):
- Indikator Max:
  $$\text{Skor Indikator} = \frac{\text{Realisasi}}{\text{Target}} \times 100$$
  $$\text{Sisa Target} = \max(0, \text{Target} - \text{Realisasi})$$
- Indikator Min:
  $$\text{Realisasi} \le \text{Target} \implies 100\%; \quad \text{Sisa} = \max(0, \text{Realisasi} - \text{Target})$$
- Skor Akhir Berbobot:
  $$\text{Skor Akhir} = \frac{\text{Skor Indikator} \times \text{Bobot}}{100}$$
- Akumulasi Skor KPI:
  $$\text{Skor Total} = \sum \text{Skor Akhir} \quad \text{(dibulatkan 1 desimal)}$$

Pengujian fixture membuktikan bahwa saat berganti antara Creator (`m-a`), Editor (`m-b`), Desainer (`m-c`), atau Marketing (`m-f`), seluruh indikator, bobot, satuan, dan target berubah secara dinamis sesuai tugas aslinya.

---

## 5. SHARED APPLICATION SHELL & INTEGRASI TO-DO

### 5.1 Komponen Shell Bersama (`AppShell`, `DesktopRail`, `MobileBottomNav`)
Dibuat komponen pembungkus terpusat di `@/components/spv3/app-shell.tsx` yang mencakup:
- **Desktop Rail**: Floating sticky sidebar kiri dengan tooltip, navigasi halaman berbasis hak akses peran (`getRoleNavItems`), toggle tema terang/gelap terpusat, dan menu popover "Lainnya".
- **Mobile Bottom Nav**: Floating sticky navigasi bawah dengan elevasi tinggi, safe-area inset support, dan 5 item tab yang relevan dengan peran pengguna (Staf: Beranda, To-do, Laporan, Target, Lainnya; Leader: Beranda, To-do, Laporan, Kalender, Lainnya).
- **MoreNavDialog**: Modal popover menu lengkap yang mengelompokkan halaman ke dalam "Halaman Utama & Kinerja" serta "Perencanaan & Dokumen".

### 5.2 Catatan Integrasi Shell untuk Pratinjau To-do (`/preview-dashboard/todo-v3`)
> **CATATAN INTEGRASI GLOBAL:**
> Pratinjau To-do V3 yang telah disetujui pada Fase 07A saat ini berjalan mandiri tanpa floating sidebar terlihat.
> Telah dicatat sebagai **Kebutuhan Integrasi Shell Global (Global Shell Integration Requirement)** bahwa ketika rute resmi aplikasi disatukan pada fase berikutnya, papan To-do V3 akan dibungkus oleh `AppShell` yang sama tanpa mendesain ulang tata letak tabel Notion To-do yang telah disetujui.

---

## 6. PROTOKOL KEAMANAN & PENCEGAHAN EFEK SAMPING (READ-ONLY SAFETY)

1. **Pencegahan Mutasi RPC Stored Procedure**:
   Pada dashboard lama (`src/app/(app)/page.tsx`), pemuatan halaman memicu `supabase.rpc("carry_over_todos")` yang memindahkan tugas dan mengubah status database. Loader `loadLeaderLiveDashboard` dan `loadStaffLiveDashboard` **sama sekali tidak memanggil RPC tersebut**, menjamin pemuatan data 100% idempoten dan bebas mutasi.
2. **Pencegahan Impersonasi Tanpa Izin**:
   - Jika akun `member` mencoba membuka `/preview-dashboard/leader-v3`, sistem mendeteksi peran dan menampilkan layar blokir akses dengan penjelasan jelas.
   - Jika akun `super_admin` atau `leader` membuka `/preview-dashboard/staff-v3`, sistem mencegah pembacaan data staf secara diam-diam dan mengarahkan pengguna ke mode pratinjau fixture staf yang terisolasi.
3. **Pemisahan Lengkap Fixture & Live**:
   Sistem tidak pernah melakukan *silent fallback* dari live ke fixture. Bila terjadi kegagalan basis data di rute live, pesan diagnostik ditampilkan secara transparan beserta opsi eksplisit untuk membuka fixture.

---

## 7. BUKTI TANGKAPAN LAYAR (VISUAL ACCEPTANCE ARTIFACTS)

Seluruh tangkapan layar antarmuka aktual diambil menggunakan browser Chromium headless (Playwright) pada server lokal aktif:

### 7.1 Leader Dashboard
| Skenario | Viewport | Mode Tema | File Tangkapan Layar |
|---|---|---|---|
| Leader Sosmed (Desktop Utama) | 1440 × 1080 | Terang | `docs/redesign/previews/role-based/leader-sosmed-desktop-1440-light.png` |
| Leader Sosmed (Desktop Medium) | 1280 × 960 | Terang | `docs/redesign/previews/role-based/leader-sosmed-desktop-1280-light.png` |
| Leader Sosmed (Mode Gelap) | 1440 × 1080 | Gelap | `docs/redesign/previews/role-based/leader-sosmed-desktop-1440-dark.png` |
| Leader Marketing (Reusable Tim Lain) | 1440 × 1080 | Terang | `docs/redesign/previews/role-based/leader-marketing-desktop-1440-light.png` |
| Leader Sosmed (Mobile) | 390 × 844 | Terang | `docs/redesign/previews/role-based/leader-sosmed-mobile-390-light.png` |

### 7.2 Staff Dashboard
| Skenario | Viewport | Mode Tema | File Tangkapan Layar |
|---|---|---|---|
| Staff Content Creator (`m-a`) | 1440 × 1080 | Terang | `docs/redesign/previews/role-based/staff-creator-desktop-1440-light.png` |
| Staff Content Creator (`m-a`) | 1280 × 960 | Terang | `docs/redesign/previews/role-based/staff-creator-desktop-1280-light.png` |
| Staff Content Creator (Mode Gelap) | 1440 × 1080 | Gelap | `docs/redesign/previews/role-based/staff-creator-desktop-1440-dark.png` |
| Staff Desainer Grafis (`m-c`, Target Berbeda) | 1440 × 1080 | Terang | `docs/redesign/previews/role-based/staff-designer-desktop-1440-light.png` |
| Staff Mobile (iPhone 12/13/14) | 390 × 844 | Terang | `docs/redesign/previews/role-based/staff-creator-mobile-390-light.png` |
| Staff Mobile (iPhone Pro Max) | 430 × 932 | Terang | `docs/redesign/previews/role-based/staff-creator-mobile-430-light.png` |

---

## 8. HASIL PENGUJIAN REGRESI & VERIFIKASI KUALITAS (TEST MATRIX)

### 8.1 Unit & Regression Test Suite (`vitest`)
Suite pengujian otomatis baru ditambahkan pada `tests/role-based-dashboard.test.ts` mencakup 17 skenario ketat:
- **Leader Data Scope**: Verifikasi isolasi tim Sosmed vs Marketing, pencegahan perbandingan lintas-tim, dan relevansi wawasan deterministik.
- **Staff Personal Scope**: Verifikasi isolasi to-do mandiri, pemetaan KPI dinamis sesuai jabatan, rumus skor KPI resmi, dan sisa target.
- **Reporting Deadline**: Verifikasi batas 16:30 WIB (`REPORT_DEADLINE_MIN = 990`) sebelum vs sesudah tenggat.
- **Role Navigation Guard**: Pengujian item menu yang disembunyikan untuk Member dan ditampilkan untuk Leader.
- **Read-Only Safety**: Pengujian idempotensi pemanggilan loader dan penanganan data kosong.

**Hasil Eksekusi:**
```
Test Files  28 passed (28)
     Tests  383 passed (383)
  Duration  690ms
```

### 8.2 TypeScript Typecheck (`tsc --noEmit`)
```
> creative-dashboard@0.2.0 typecheck
> tsc --noEmit
(Exit code 0 — 0 errors)
```

### 8.3 ESLint (`eslint .`)
```
> creative-dashboard@0.2.0 lint
> eslint .
(Exit code 0 — 0 errors)
```

### 8.4 Next.js Production Build (`next build`)
```
✓ Compiled successfully in 16.4s
✓ Generating static pages (42/42)
✓ Finalizing page optimization
Route (app)
├ ƒ /preview-dashboard/leader-v3         5.12 kB         434 kB
├ ƒ /preview-dashboard/staff-v3          7.56 kB         219 kB
├ ƒ /preview-dashboard/spv-v3            6.14 kB         428 kB
├ ƒ /preview-dashboard/spv-live          6.32 kB         432 kB
└ ƒ /preview-dashboard/todo-v3           12.1 kB         417 kB
(Exit code 0)
```

### 8.5 Git Diff Validation
```
git diff --check
(Exit code 0 — Clean whitespace and no carriage return issues)
```

---

## 9. BATASAN & LANGKAH SELANJUTNYA (LIMITATIONS & NEXT STEPS)

1. **Wawasan AI Generatif (Gemini API)**:
   Sesuai batasan eksplisit Phase 08, seluruh wawasan Leader dan Staff saat ini dihasilkan secara deterministik murni. Integrasi Gemini API untuk interpretasi naratif dapat dijadwalkan pada fase tersendiri setelah persetujuan arsitektur informasi berbasis peran.
2. **Penyatuan Rute Produksi**:
   Rute resmi `/` (Dashboard utama) dan `/todo` tetap tidak diubah dan bekerja normal pada branch. Migrasi rute resmi aplikasi ke arsitektur SPV V3 dan Shell bersama menunggu instruksi rilis pemilik proyek.
3. **Penyimpanan Status Tema Antar Rute**:
   Pada rute preview, tema dikendalikan via parameter `?tema=gelap` atau state sesi komponen. Integrasi cookie tema global dapat disempurnakan saat penggabungan shell aplikasi.
