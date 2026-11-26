# Performa Creative Marketing

Sumber data: tab **Creative** di `ads.lkbimrbob.com`. Ekspor CSV berisi metrik per iklan dan rentang tanggal yang dipilih. CSV tidak memuat ID iklan; link konten, nama iklan, dan campaign dapat berulang. Karena itu setiap impor disimpan sebagai snapshot utuh beserta waktu pengambilannya. Mengimpor ulang rentang yang sama membuat versi baru sehingga perubahan angka tetap tercatat. Dashboard menampilkan rentang terbaru dan menyediakan riwayat 30 snapshot. Jangan menjumlahkan snapshot dengan rentang tanggal yang tumpang tindih.

Migrasi 0020 dan 0021 sudah dijalankan melalui SQL Editor pada project Supabase `creative-dashboard` tanggal 26 November 2026. Snapshot pertama untuk 19–25 November 2026 berisi 75 iklan; snapshot terbaru untuk 25 November 2026 berisi 173 iklan (114 Ryant dan 59 Khabib Holiday). Berkas migrasi aman dijalankan ulang jika nanti proses migrasi berbasis CLI mengejarnya.

## Mengaktifkan

1. Pada project baru, jalankan migrasi `supabase/migrations/0020_ads_creative_snapshots.sql` setelah migrasi fondasi. Di project produksi `creative-dashboard`, langkah ini sudah selesai.
2. Deploy aplikasi Dashboard.
3. Login sebagai super admin atau leader Marketing. Buka **Performa Marketing → Creative Iklan**.
4. Di Marketing Suite pilih rentang tanggal pada tab Creative, klik **Export CSV**, lalu impor CSV di halaman Dashboard.

Anggota tim Marketing dapat membaca data. Super admin dan leader Marketing dapat mengimpor. Baris CSV disimpan bila `ADVERTISER` adalah **Ryant** (semua produk) atau **Khabib** dengan `PRODUK` **HOLIDAY**. Thoha dan iklan Khabib untuk produk lain tidak ikut. Perbandingan tidak membedakan huruf besar/kecil. Produk tidak ditebak dari nama campaign. Kolom `Advertiser` dipakai untuk ringkasan per advertiser. `Creator`/`Editor` dan jumlah konten yang digabung oleh Marketing Suite bisa berbeda dari jumlah link unik dalam CSV.

## Sinkron otomatis

Alur ini baru menyediakan impor CSV; belum ada jadwal Claude atau cron harian yang aktif. Endpoint ekspor Marketing Suite mengembalikan HTTP 403 tanpa sesi login, sehingga job server tidak dapat memakai URL ekspor secara anonim. Sesi login Chrome tidak bisa dipakai oleh server terjadwal. Agar otomatis seperti Metricool, Marketing Suite perlu menyediakan endpoint ekspor atau API dengan autentikasi server-ke-server yang stabil, atau scheduled task yang mengambil CSV memakai akun layanan. Job harian sebaiknya mengambil **kemarin** (hari penuh dalam zona waktu akun iklan) dan dapat mengulang beberapa hari sebelumnya untuk menangkap atribusi Meta yang terlambat. Setiap hasil disimpan sebagai snapshot baru lewat `ingest_ads_creative(date,date,jsonb)` sehingga revisinya terlihat. Fungsi ini juga menerima koneksi database berhak `service_role` atau `postgres` untuk job terjadwal, sambil tetap memeriksa hak akses pengguna website. Hindari menyimpan cookie sesi browser sebagai kredensial job.

Scheduled task Claude baru akan berhasil jika lingkungan task itu dapat (1) mengakses ekspor Creative dengan autentikasi yang tetap berlaku saat task berjalan, (2) memfilter baris berdasarkan produk/advertiser yang disepakati, dan (3) menjalankan `ingest_ads_creative` di project Supabase **creative-dashboard** melalui koneksi admin atau service role. CSV 7 hari adalah satu snapshot 7 hari; untuk angka harian, ekspor harus dipilih satu tanggal penuh. Jadwal saja tidak memberikan akses ke sumber atau database.
