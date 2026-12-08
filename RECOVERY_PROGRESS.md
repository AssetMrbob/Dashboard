# Recovery permintaan 8 Des 2026

Branch: `recovery/permintaan-8des` (fondasi: `main` 51fc72c + PR #52 8c4bb7c).
Salinan kerja: `/Users/bayuaji/Dashboard-work` (semua commit ada di sini).
Sumber kebutuhan: transkrip share sesi asli + `docs/recovery/CHECKLIST-8DES.md`.
Kode sesi asli tidak bisa dipulihkan (isi file dan SQL disembunyikan di tampilan share),
jadi semua fitur di bawah DITULIS ULANG dari kebutuhan, mengikuti desain dan hak akses yang sudah ada.

Tidak ada merge, deploy, atau migrasi produksi. Semua menunggu persetujuan Owner.

## Status

| # | Permintaan | Status |
|---|---|---|
| W1 | Logo baru website + aplikasi desktop | Selesai |
| W2 | Foto profil di semua tempat (Ajib dkk.) | Selesai |
| W3 | To-do hari ini dikelompokkan per anggota, yang belum mengisi di atas | Selesai |
| W4 | Kalender disiplin: foto + nama utuh, pakai periode asli (bukan data contoh November) | Selesai |
| W5 | Benchmark & timeline diganti ringkasan sosmed (IG+TikTok) dan iklan | Selesai |
| W6 | Project: tombol Hapus + tampilan peek ala Notion dengan dokumen bebas | Selesai (gambar acuan 5-6 tidak tersedia; mengikuti desain project yang ada) |
| W7 | Form request & tracking cukup dengan email | Selesai |
| W8 | Booking publik: hapus + pulihkan di dashboard tim | Selesai |
| W9 | Bagikan naskah (lihat / edit) | Selesai |
| W10 | Notifikasi anggota/PIC project dengan deadline | Selesai (tautan membuka project langsung) |
| D | Desktop v1.2.0: logo, pengaturan dikunci, klik notifikasi di Mac | Kode selesai; installer belum di-build (lihat bawah) |

## Migrasi baru (SUDAH dipasang di produksi 8 Des, persetujuan Owner)

| File | Isi |
|---|---|
| `20261204042637_public_booking_code_access.sql` | SUDAH di produksi (4 Des). Disalin agar repo = database. Jangan dijalankan ulang. |
| `20261208052404_project_assign_notify.sql` | Notifikasi PIC utama, anggota, PIC tugas, perubahan deadline |
| `20261208052431_request_tracking_email.sql` | `requests_for_email` untuk tracking cukup email |
| `20261208052444_public_booking_delete_restore.sql` | Hapus booking publik (riwayat tersimpan) + pulihkan |
| `20261208052513_script_shares.sql` | Tabel + fungsi tautan bagikan naskah |
| `20261208052517_script_share_public_access.sql` | Baca/simpan lewat tautan; pengecualian sempit di `ad_guard` |

Rollback: `supabase/rollback/2026120805*.rollback.sql` (diuji: rollback lalu pasang ulang 2x berhasil).

## Pengujian

- `npm run test:rls` (Postgres lokal sementara, bukan produksi): 428 uji lulus, 44 di antaranya uji recovery.
  Uji menemukan 2 bug logika NULL di fungsi baru (pemulihan booking, cabut tautan); sudah diperbaiki.
- Uji RLS lama di main sempat gagal karena stub `supabase_realtime` belum ada; stub ditambahkan.
- Akhir: typecheck lulus, lint 0 error (2 error lama ikut diperbaiki), vitest 59 file / 530 uji lulus, next build lulus,
  uji RLS 428 lulus. Tampilan dicek dengan screenshot (kalender, modal To-do, ringkasan, peek project, form email).

## Keputusan yang diambil

- Tracking cukup email (keputusan Owner): siapa pun yang mengetik email orang lain bisa melihat request email itu.
  Dibatasi pembatas laju di server dan tidak menampilkan nomor WhatsApp.
- Hapus booking publik (keputusan Owner: siapa pun di halaman publik). Hapus = dibatalkan + riwayat, bukan hapus permanen.
- Tautan edit naskah hanya bisa mengubah isi naskah, tidak judul/status/PIC/tim.
- Ringkasan iklan hanya untuk SPV dan tim Marketing (sama dengan halaman Creative Iklan).

## Belum bisa diverifikasi di sini

- Desktop: installer tidak bisa di-build di sesi ini (unduhan Electron diblokir) dan efeknya belum dicoba di Mac/Windows asli.
  Build di Mac: `cd desktop && npm ci && npx electron-builder --mac zip --arm64 --x64`; Windows lihat desktop/README.md.
- Perbaikan "menu bar Mac" dari sesi lama tidak terbaca rinciannya di transkrip; yang dikerjakan: klik notifikasi membawa jendela ke depan.
- Ringkasan iklan butuh variabel API Google/TikTok Ads di Vercel (sama dengan halaman Creative Iklan).
- Uji dengan akun asli (Supabase non-produksi/branch) setelah migrasi dipasang.

## Push manual (akses GitHub dari sesi ini diblokir)

```
cd ~/Dashboard-work
git push -u origin recovery/permintaan-8des
```
