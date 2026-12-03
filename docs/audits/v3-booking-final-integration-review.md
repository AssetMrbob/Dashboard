# Final integration review — Notification Center dan Jadwal Take & Booking

Tanggal: 3 Desember 2026. Ruang lingkup: checkout lokal `Dashboard-booking-local`. Tidak ada push, deployment, migrasi production, atau mutasi data production.

## 1. Frontend, server action, RPC, migration

**PASS — review kode.** UI booking mengirim ke `saveBooking`, yang memvalidasi input dan memanggil RPC `save_take_booking`. RPC memakai identitas `auth.uid()` dan role/tim dari profil aktif, memeriksa izin, versi `updated_at`, peserta, serta slot. Notifikasi V3 memuat data melalui Supabase dan menyegarkan saat fokus/interval. SQL kandidat dipromosikan menjadi `supabase/migrations/20261203015944_v3_booking_notifications.sql`; runner diperbarui agar migration diterapkan sekali.

**PASS — uji database terisolasi.** Migration resmi diterapkan pada cluster PostgreSQL sementara oleh `scripts/test-rls.sh`; 20 assertion booking/notifikasi lulus. Uji bentrok dua transaksi lulus (satu commit, konflik SQLSTATE `23P01`). Runner juga menjalankan tes RLS existing tanpa kegagalan.

## 2. Booking, edit, pembatalan, konflik

**PASS — review kode.** Form dapat membuat dan mengedit booking yang belum mulai, menyelesaikan booking yang sudah mulai, serta membatalkan. RPC mengunci baris saat edit, menolak versi usang, dan melepas slot saat batal. Exclusion constraint GiST membatasi perangkat dan person secara global dengan rentang `[mulai, selesai)`; slot berdampingan diperbolehkan. Pengecekan di UI membantu memilih slot, sementara database menjadi otoritas akhir.

**PASS — uji database terisolasi.** Kasus create, konflik perangkat/person, perangkat Saramonic terpisah, pembatalan, penggunaan ulang, slot berdampingan, input duplikat, edit lintas tim, dan edit usang lulus. **NOT RUN — aplikasi dengan Supabase Auth lokal:** alur klik, simpan, refresh, dan pembacaan ulang melalui browser.

## 3. Notifikasi QC dan hak hapus

**PASS — review kode.** RPC QC existing mengirim notifikasi awal ke Leader tujuan; trigger migration mengirim salinan ke SPV aktif. Klien menghapus dengan `user_id` pengguna login; RLS mengizinkan DELETE hanya pada baris pemilik.

**PASS — uji database terisolasi.** Submission sintetis diterima Leader dan SPV, tidak terlihat lintas tim, akun lain gagal menghapus notifikasi pemilik, dan pemilik dapat menghapusnya. **NOT RUN — aplikasi dengan Supabase Auth lokal:** tampilan serta aksi hapus melalui browser.

## 4. Mode demo production

**PASS — review kode.** `mode=demo` memanggil `notFound()` ketika `NODE_ENV` bukan `development`. Data demo berada di penyimpanan browser dan tidak memanggil Supabase. **NOT RUN — deployment production:** URL demo belum diuji setelah rilis.

## 5. Desain

**PASS — review kode.** Tabel booking ala Notion tetap di atas kalender mingguan. Komponen dan token SPV V3 dipertahankan. **NOT RUN — visual QC:** sesuai protokol, dilakukan owner bersama ChatGPT.

## 6. Verifikasi terarah

**PASS.** Empat berkas uji Vitest terarah: 20 tes; `npm run typecheck`; `bash -n` untuk dua runner; `git diff --check`. Hasil QA sebelumnya (464 unit, 308 RLS, build 61/61, ESLint 0 error/204 warning) diberikan owner dan tidak diulang sebagai full QA.

## 7. Keputusan rilis

**NO-GO untuk eksekusi rilis saat ini.** Perubahan kode dan migration resmi siap ditinjau, dan tidak ditemukan FAIL baru pada pemeriksaan yang dijalankan. Gate yang tersisa adalah smoke test browser dengan Supabase Auth lokal, akun sintetis, dan pembacaan ulang setelah mutasi; uji tersebut **NOT RUN** karena lingkungan Supabase lengkap memerlukan Docker yang tidak tersedia. Jangan menjalankan migration production, push, atau deployment sebelum gate itu lulus dan owner menyetujui rilis.
