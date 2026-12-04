# Handover QA preview rebrand — 4 Desember 2026

## Lokasi dan lingkungan

- Worktree Mac: `/Users/bayuaji/.codex/worktrees/spv-rebrand-preview/Dashboard`
- Branch: `codex/spv-rebrand-preview`; commit aplikasi saat QA: `6a299cb` (`Apply recessed contrast to legacy form controls`). Tidak ada merge ke `main`.
- Preview web: `https://creative-dashboard-6igvm4iwf-creative-mrbob.vercel.app`
- Preview dilindungi Vercel Authentication. Buka dengan akun Vercel yang memiliki akses, atau buat tautan sementara melalui tool Vercel `get_access_to_vercel_url`. Jangan simpan token tautan di repository.
- Database preview: proyek Supabase utama `swujoziqhsiwckbytxso`. Tidak memakai database lokal. CRUD QA telah disetujui owner; notifikasi dapat terkirim saat submit.
- Ikuti `AGENTS.md` dan skill `premium-ui-ux` / `mrbob-ui` bila mengubah tampilan. Visual QC dilakukan owner bersama ChatGPT; tidak ada screenshot otomatis.

## Sudah diuji dan hasilnya

| Area | Bukti QA |
| --- | --- |
| Akses peran | Lima akun sementara: SPV, leader Marketing, leader Sosmed, staff Marketing, staff Sosmed; seluruhnya berhasil login dan membaca profil sesuai peran. |
| Halaman dan tema | 152 kombinasi rute/peran/tema pada desktop 1440×900 dan 152 pada tablet 820×1180: semuanya lolos HTTP, redirect, runtime error, dan overflow horizontal. Pengujian ini dilakukan pada sesi QA sebelumnya dengan deployment yang sama. |
| Header bersama | Pergantian tema, navigasi Pengaturan, menu profil, dan keberadaan tombol logout diuji pada lima peran. Search API mengembalikan HTTP 200; pencarian judul naskah QA menemukan hasil. |
| To-do dan project | CRUD dan pembatasan akses lintas tim diuji melalui akun QA. Project dibuat dari UI, tugas ditambah, diubah menjadi selesai, lalu dihapus. Hasil penulisan diverifikasi di database. |
| Laporan harian | Form bertahap staff berhasil disimpan melalui UI; baris laporan diverifikasi di database. |
| QC | Staff mengajukan QC; leader menambahkan anotasi dan meminta revisi; staff mengirim revisi; leader memberi ACC. Pada sesi sebelumnya, satu anotasi dan status revisi diverifikasi langsung di database. |
| Naskah dan kalender | Naskah dibuat dan judul diubah melalui UI; pencarian global menemukannya. Hapus oleh leader Sosmed berhasil, sedangkan staff memang tidak diberi tombol hapus. Content Calendar juga berhasil membuat konten, membuka editor, menyimpan judul, dan menghapusnya. |
| Request Marketing | Endpoint form publik membuat request (HTTP 201); leader Marketing menyetujui melalui UI, dan hasilnya terverifikasi. |
| Booking | Staff Sosmed membuat jadwal lewat UI; baris `take_bookings` diverifikasi di database. |
| Team Issue Report | Leader Marketing membuat masalah tim, mengubahnya menjadi `Solved`, dan melihatnya pada tab histori; status diverifikasi di database. |
| KPI | SPV membuat target QA; staff Marketing mengajukan realisasi; leader Marketing memvalidasi. Database menunjukkan status `valid` dan nilai yang sama dengan input. |
| Pemeriksaan teknis | `npm run typecheck` lolos. `npm test`: 51 file, 485 tes lolos. Worktree aplikasi bersih sebelum dokumen ini dibuat. |

Tidak ada bug aplikasi yang terkonfirmasi dari alur di atas. Satu alert kosong sempat membuat otomasi search memberi hasil gagal palsu; respons API dan pencarian data QA kemudian diperiksa langsung dan berhasil.

## Belum diuji; jangan klaim full QA selesai

1. QC: penerusan hasil ACC dari leader ke SPV, review lapis SPV, penolakan, riwayat multi putaran, serta playback anotasi pada file video nyata.
2. Request: pengisian form publik dari browser (uji sebelumnya memakai API), penjadwalan dan penetapan PIC, perubahan status sampai selesai, serta tracking publik.
3. Booking: edit, batal, konflik alat/person, dan pergantian hari/minggu/bulan.
4. To-do dan project: seluruh kontrol baris To-do, approval, subtugas, roster lintas tim, arsip/pemulihan project, serta dokumen project. Satu verifikasi otomasi To-do lewat teks gagal karena baris berada dalam kelompok tersembunyi; barisnya terbukti tersimpan. CRUD via API dan pembatasan peran telah lolos.
5. Naskah/kalender: perubahan isi rich editor, komentar/mention, unggah thumbnail, jadwal publish, status produksi, dan naskah iklan.
6. KPI: alur penolakan/perbaikan, penghapusan target, target otomatis, periode arsip, dan variasi indikator.
7. Manajemen akun, pengaturan/foto profil, aksi notifikasi (baca/arsip/hapus), data metrik sosial, Trend Radar, ekspor, serta seluruh validasi dan empty/error state form.
8. Visual QC detail oleh owner dan ChatGPT untuk tiap halaman di desktop/tablet dan kedua tema. Tidak ada pengujian ponsel karena owner membatasi penggunaan ke desktop/tablet.

## Status data QA dan keamanan

- Semua lima akun Auth/Profil QA, project/tugas, issue/histori, target/realisasi KPI, QC/putaran, konten, request, booking, laporan, To-do, dan notifikasi bertanda QA telah dihapus setelah pengujian. Query verifikasi terakhir menunjukkan nol sisa pada kategori bertanda. Dua notifikasi laporan QA yang tertinggal dari sesi sebelumnya juga dihapus.
- Seluruh 23 file sementara QA di `/tmp` yang mencakup kata sandi dan tautan Vercel telah dihapus. Claude perlu membuat akun QA sementara baru bila melanjutkan pengujian lima peran, lalu menghapus data dan notifikasinya lagi. Hindari mengubah data riil tanpa penanda QA.
- Notifikasi yang sudah sempat dilihat anggota asli tidak dapat ditarik kembali meski baris notifikasinya telah dibersihkan.

## Perintah awal untuk Claude di Mac

```bash
cd /Users/bayuaji/.codex/worktrees/spv-rebrand-preview/Dashboard
git status --short
npm run typecheck
```

Lanjutkan dari daftar **Belum diuji** pada preview Vercel di atas. Jangan merge ke `main` sebelum owner meninjau hasil visual dan menyetujui deployment.
