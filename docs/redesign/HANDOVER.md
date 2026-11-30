# Handover Pengembangan Dashboard Creative Marketing

Tanggal: 30 November 2026 (WIB)
Branch aktif: `desain/spv-v3-refinements`
Commit terkini: `HEAD` pada branch ini; dasar Phase 08A: `ba0cda5`
Fase selesai: **08A — hotfix runtime, rail penuh, dan usulan warna Turkish Blue**
Fase berikutnya: tinjauan visual pemilik sebelum pekerjaan Phase 09.

## Keputusan desain

- SPV V3 tetap menjadi otoritas visual. Tidak ada perubahan komposisi dashboard, kartu KPI, grafik tambahan, atau tabel To-do yang disetujui.
- Usulan Phase 08A mengubah token warna terpusat: brand `#009BD6`, action terang `#007DAE`, chart `#00AEEF`, soft `#E5F6FC`, dan aksen gelap `#55CBF5`. **Masih menunggu persetujuan visual pemilik**; dokumentasi desain sistem terkunci belum diubah.
- Rail desktop memakai `DesktopRail` bersama dengan posisi tetap, margin vertikal 16px, tinggi `calc(100dvh - 32px)`, scroll navigasi internal, dan toggle tema di bawah. SPV memakai rail bersama; Leader, Staff, dan To-do memakai `AppShell`. Navigasi bawah mobile tetap memakai `MobileBottomNav` dan label menu utama dipetakan ke rute preview yang sesuai.
- Callback fixture Leader dan Staff kini berada di komponen Client. Server hanya meneruskan data serializable. Mode fixture tetap eksplisit dan terpisah dari pemuatan data live.
- Label waktu `nowTime` sudah berisi `WIB`; prefiks ganda telah dihapus.

## Rute pratinjau

| Rute | Sifat |
| --- | --- |
| `/preview-dashboard/spv-v3` | Fixture SPV publik |
| `/preview-dashboard/spv-live` | Data aktual read-only, butuh sesi berwenang |
| `/preview-dashboard/todo-v3` | To-do read-only, butuh Leader/Super Admin |
| `/preview-dashboard/leader-v3?mode=fixture&tim=sosmed` | Fixture Leader; `tim=marketing` untuk tim lain |
| `/preview-dashboard/staff-v3?mode=fixture&u=m-a` | Fixture Staff; `u=m-b`, `m-c`, `m-f` untuk anggota lain |
| `/dev/design-system` | Katalog komponen pengembangan |

Tambahkan `tema=gelap` untuk tema gelap. Host lokal: `http://localhost:3000` saat server berjalan.

## Verifikasi Phase 08A

- `npm test`: 383/383 lulus, 28 file.
- `npm run typecheck`: lulus.
- `npm run lint`: lulus tanpa error; 149 peringatan pada repositori masih ada.
- `npm run build`: lulus.
- `git diff --check`: lulus.
- `node scripts/verify-phase08a.mjs`: 30 kombinasi 1440/1280/360/390/430px × terang/gelap untuk SPV fixture, Leader fixture, Staff fixture; cek posisi rail, ruang konten, navigasi mobile, render dan error browser; pergantian fixture Staff dan Leader; rute To-do dan SPV Live tanpa sesi mengarah ke login. Screenshot tersimpan di `docs/redesign/previews/phase08a/`.

## Batasan dan pekerjaan tertunda

- Pemilik belum menyetujui usulan warna Phase 08A secara visual. Setelah persetujuan, selaraskan dokumentasi desain terkunci dan repositori desain eksternal melalui pekerjaan terpisah.
- Tidak ada sesi autentikasi yang digunakan pada pemeriksaan browser ini. Karena itu data produksi SPV/Leader/Staff dan tampilan To-do setelah login belum diklaim lolos verifikasi browser.
- `docs/redesign/11-AI-INSIGHT-ARCHITECTURE.md` tidak ditemukan di checkout ini. Integrasi Gemini/Phase 09 belum dimulai.
- Fase ini tidak mengubah rumus KPI, skema/RLS/autentikasi Supabase, data produksi, rute produksi, atau repositori desain eksternal.

## Panduan melanjutkan

Mulai dari `AGENTS.md`, `docs/design-system/spv-v3.md`, dokumen fase 20–22, lalu periksa `git status` dan commit terbaru. Jangan ulangi fase 01–08A. Minta tinjauan visual pemilik atas screenshot Phase 08A sebelum memperluas perubahan warna atau memulai Phase 09.
