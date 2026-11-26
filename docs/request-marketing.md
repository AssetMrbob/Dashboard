# Request Marketing

## Alur

1. Divisi lain membuka `/form-request` tanpa login. Brief, output, tujuan, prioritas, deadline, dan referensi wajib/jelas sebelum dikirim.
2. Request masuk ke antrean `/request` di dashboard. Semua anggota Marketing bisa membaca brief; hanya leader Marketing atau super admin yang bisa crosscheck, menjadwalkan, menunjuk PIC, dan mengubah status.
3. Request yang lolos crosscheck dapat ditarik ke kalender, kemudian dipilih PIC. Penyimpanan ini membuat satu project terkait di Target Mingguan milik PIC. Deadline project mengikuti deadline yang diminta.
4. Perubahan status project dan status request tersinkronisasi. Status revisi tetap terlihat sampai project diselesaikan.
5. `/tracking-request` dapat dibuka tanpa login. Halaman ini menampilkan status, jumlah per divisi, dan kalender, tanpa kontak pemohon atau brief lengkap.

## Pindah dari form dan sheet lama

- Form baru langsung menulis ke Supabase. URL WordPress `https://formrbob.my.id/request/` tetap berdiri sendiri sampai pemilik situs mengarahkan tautannya ke `/form-request` pada domain dashboard.
- Leader bisa menekan **Ambil antrean sheet lama** di dashboard. Aksi ini membaca tab `LIST REQ 2026` dan mengambil item yang belum berstatus `DONE`, sekali per nomor baris. Item lama yang sudah pernah diimpor tidak ditimpa.
- Semua item impor mulai dari antrean dan perlu crosscheck ulang karena sheet lama tidak menyimpan tanggal penjadwalan yang dapat dipercaya. Status asal disimpan dalam catatan review. Riwayat `DONE` di sheet lama tetap berada di sheet, tidak digandakan sebagai request baru.
- Jalankan migrasi `0022_marketing_requests.sql` sebelum membuka halaman request atau membagikan link form/tracking.

## Akses dan data

- Form publik hanya mendapat izin INSERT; halaman tracking publik membaca view yang berisi kolom status dan jadwal saja.
- Brief, email, telepon, dan catatan review dari form publik hanya bisa dibaca oleh tim Marketing atau super admin. Jika request dibuat oleh akun dashboard, pemilik akun juga bisa membacanya.
- Endpoint form membatasi ukuran dan frekuensi kirim per IP. Pembatas memori ini berlaku per instance server.
