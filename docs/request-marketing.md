# Request Marketing

## Alur

1. Divisi lain membuka `/form-request` tanpa login. Brief, output, tujuan, prioritas, deadline, dan referensi wajib/jelas sebelum dikirim.
2. Request masuk ke antrean `/request` di dashboard. Semua anggota Marketing bisa membaca brief; hanya leader Marketing atau super admin yang bisa crosscheck, menjadwalkan, menunjuk PIC, dan mengubah status.
3. Request yang lolos crosscheck dapat ditarik ke kalender, kemudian dipilih PIC. Penyimpanan ini membuat satu project terkait di Target Mingguan milik PIC. Deadline project mengikuti deadline yang diminta.
4. Perubahan status project dan status request tersinkronisasi. Status revisi tetap terlihat sampai project diselesaikan.
5. `/tracking-request` dapat dibuka tanpa login. Halaman ini menampilkan status, jumlah per divisi, dan kalender, tanpa kontak pemohon atau brief lengkap.

## Pindah dari form dan sheet lama

- Form baru langsung menulis ke Supabase. URL WordPress `https://formrbob.my.id/request/` tetap berdiri sendiri sampai pemilik situs mengarahkan tautannya ke `/form-request` pada domain dashboard.
- Leader bisa menekan **Sinkronkan sheet lama** di dashboard. Aksi ini membaca tab `LIST REQ 2026` dan mengambil seluruh riwayat sekali per nomor baris. `DONE` menjadi Selesai, `RUNNING` dan `PROSES ACC` menjadi Sedang dikerjakan, sedangkan status kosong menjadi Antrean. Status asli tetap dicatat di brief internal.
- Sinkronisasi berikutnya hanya memperbarui item impor yang belum diulas atau dijadwalkan leader. Tanggal sumber dan nama PIC lama dipertahankan; kalender tetap kosong untuk item lama karena sheet tidak menyimpan tanggal jadwal yang dapat dipercaya.
- Jalankan migrasi `0022_marketing_requests.sql` dan `20261126234057_legacy_request_history.sql` sebelum membuka halaman request atau membagikan link form/tracking.

## Akses dan data

- Form publik hanya mendapat izin INSERT; halaman tracking publik membaca view yang berisi kolom status dan jadwal saja.
- Brief, email, telepon, dan catatan review dari form publik hanya bisa dibaca oleh tim Marketing atau super admin. Jika request dibuat oleh akun dashboard, pemilik akun juga bisa membacanya.
- Endpoint form membatasi ukuran dan frekuensi kirim per IP. Pembatas memori ini berlaku per instance server.
