# Recovery permintaan 8 Des 2026

Sumber: snapshot share percakapan asli (dibaca 8 Des). Snapshot menyembunyikan lampiran,
isi perintah/file, dan data konektor (SQL), jadi kode harus ditulis ulang.
Tanda [?] = rincian tidak bisa diverifikasi dari transkrip.

## Fondasi
- [x] Branch recovery/permintaan-8des = main 51fc72c + PR #52 (8c4bb7c)
- [x] typecheck, 525 test, next build lulus (env placeholder)
- [x] lint: 0 error
- [x] test:rls lulus (428); test:e2e butuh akun uji, belum dijalankan

## Website (dilaporkan selesai di sesi lama, tidak pernah di-push)
- [x] W1 Logo baru, versi terang dan gelap (gelap: huruf hitam jadi putih)
- [x] W2 Foto profil tampil di semua tempat, untuk semua anggota
- [x] W3 Modal To-do hari ini: yang belum mengisi di atas, dikelompokkan per anggota
- [x] W4 Kalender disiplin: foto di kiri, nama tidak terpotong, semua tempat sejenis,
      pakai tanggal periode asli (bukan data contoh November)
- [x] W5 Hapus benchmark dan timeline; ganti ringkasan IG + TikTok dan ringkasan iklan [?] isi metrik
- [x] W6 Project: tombol Hapus selain Arsipkan; tampilan peek ala Notion dengan progres,
      tulisan bebas, gambar, video, link (konsep naskah) [?] gambar acuan 5-6 tersembunyi
- [x] W7 form-request: masuk cukup dengan email, email terisi otomatis, tracking per email
- [x] W8 booking-publik: siapa pun bisa menghapus; riwayat tersimpan, tim bisa memulihkan
- [x] W9 Tombol Bagikan semua naskah (konten dan iklan): hanya lihat atau bisa edit
- [x] W10 Notifikasi saat ditambahkan ke project atau jadi PIC tugas, dengan deadline

## Enam migrasi (SQL tersembunyi, belum ada di production)
Sesi lama menguji lima dalam transaksi rollback, lalu menambah satu (W10).
- [x] M1 request/tracking lewat email (W7)
- [x] M2 hapus/pulihkan booking publik (W8)
- [x] M3 share naskah (W9)
- [x] M4 notifikasi anggota/tugas project (W10)
- [x] M5 [?] kemungkinan dokumen/hapus project (W6)
- [x] M6 [?] belum diketahui; cek struktur database saat mengerjakan W2-W8

## Desktop 1.2.0
- [x] D1 Ikon logo baru
- [x] D2 Pengaturan notifikasi dan buka otomatis aktif sendiri dan terkunci;
      layar awal berupa daftar "sudah aktif" tanpa tombol
- [x] D3 [?] Perbaikan tampilan saat dibuka dari notifikasi (Mac); screenshot tersembunyi
- [ ] D4 Build Windows, Mac Apple, Mac Intel (dibuat di komputer Owner)
Catatan: izin sistem operasi tidak dilewati tanpa persetujuan pengguna.

## Rilis (butuh persetujuan Owner)
- [ ] Unggah installer ke GitHub Release (sesi lama ditolak GitHub)
- [ ] Merge, migrasi production, deploy
- [ ] File migrasi public_booking_code_access: sudah terpasang, belum di-commit

## Sudah ada, jangan diulang
- Semua migrasi di main; public_booking_code_access (20261204042637) di production
- Desktop 1.1.0 dan tombol Download (PR #52)
