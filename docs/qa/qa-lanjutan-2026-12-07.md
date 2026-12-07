# QA Lanjutan Preview V3 — 6–7 Desember 2026

Branch: `codex/spv-rebrand-preview` (tidak di-merge, tidak di-deploy ke `main`).
Melanjutkan bagian "Belum diuji" dari `preview-handover-2026-12-04.md`.
Pengujian dilakukan di preview Vercel branch ini, dengan DB utama, memakai lima akun QA
(`@qa.mrbob.test`: SPV, Leader Marketing, Leader Sosmed, Staff Marketing, Staff Sosmed).
Semua akun dan data QA sudah dihapus setelah selesai.

## Ringkasan

| Area | Hasil |
|---|---|
| 1. QC lapis SPV (rute lama dan V3) | Lulus setelah 3 perbaikan |
| 2. Request (publik, rute lama, V3) | Lulus |
| 3. Booking V3 | Lulus |
| 4. To-do dan Project | Lulus |
| 5. Naskah dan Kalender | Lulus setelah perbaikan B012/B013 |
| 6. KPI | Lulus (ada pertanyaan bisnis) |
| 7. Akun, profil, notifikasi, metrik sosial, Trend Radar, ekspor, validasi | Lulus setelah 1 perbaikan; sebagian tidak bisa diverifikasi |
| 8. Visual QC | Bukan cakupan (milik Owner) |

## Perbaikan yang dikirim

| Commit | Isi |
|---|---|
| `986f2f1` | Dokumen handover Codex (sebelumnya belum ter-push) |
| `c2ce94a` | CSP `media-src` agar video QC langsung (.mp4/.webm) bisa diputar; label "0x (Langsung ACC)" hanya untuk item ACC; B011 field "Anggota tambahan" disembunyikan untuk staff; B012 penyimpanan extras naskah lewat antrean versi induk (tidak lagi bentrok "versi berubah"); B013 thumbnail lama dan thumbnail konten yang dihapus ikut dihapus dari storage |
| `48134ae` | QC V3: reviewer default mengikuti tim pengaju, bukan leader pertama di daftar |
| `3aa0d8b` | Rapor KPI (`/scorecard/rapor` tanpa `?p=`) memakai periode berjalan, bukan periode "akan datang" yang tabelnya kosong |

B009 (tema gelap tersimpan) terverifikasi di browser. B010 sudah lulus dari Codex. B007 tidak dikerjakan (masih investigasi).
Tes: `tsc` lolos, vitest 51 file / 485 tes lolos.

## Detail per area

**QC.** Revisi, tolak, kirim ulang, ACC leader, teruskan ke SPV, revisi/tolak/ACC SPV, riwayat multi putaran, notifikasi. Setelah perbaikan CSP, video .webm diputar, anotasi detik dan pin bekerja (klik catatan melompat ke detiknya).

**Request.** Validasi form publik, tracking tidak membocorkan email/WA, perlu info, setujui, tolak, jadwal + PIC (membuat project), status dikerjakan/revisi/selesai, ganti jadwal.

**Booking V3.** Buat, deteksi bentrok kamera/orang (UI dan constraint DB), edit, batal (slot dilepas), tampilan hari/minggu/bulan.

**To-do/Project.** Tambah, jam, selesai, hapus, approval tolak → ajukan ulang → setujui. Project lintas tim, anggota, tugas, status tugas, arsip/pulih, staff lintas tim bisa melihat.

**KPI.** Target Max/angka dan Min/%, validasi bobot 100%, pengajuan, tolak dengan alasan, bukti link, ajukan ulang, validasi, hapus indikator (terkunci bila sudah ada realisasi), periode lalu baca-saja, rapor (skor rapor = hanya realisasi valid; skor sementara di dashboard ikut menghitung yang diajukan, konsisten).

**Naskah.** Rich editor, komentar + mention (notifikasi terkirim), thumbnail, jadwal publish, produksi, hapus konten, naskah iklan + ganti platform.

**Area 7.**
- Foto profil: file non-gambar ditolak dengan pesan jelas; PNG valid tersimpan.
- Akun: SPV edit jabatan, nonaktifkan (sesi staff langsung keluar), aktifkan kembali.
- Notifikasi: tandai dibaca, arsip, hapus.
- Performa Instagram/TikTok: semua tab tampil dengan data asli; empty state jelas ("Belum ada konten yang punya PIC", "Belum ada pesan masuk yang tersinkron"). Kelola metrik: validasi follower (kosong, huruf, pertumbuhan desimal) bekerja; staff Marketing tidak bisa membuka halaman ini.
- Trend Radar: hanya menampilkan "Menunggu koneksi TikTok".
- Ekspor rapor: tombol "Cetak / Simpan PDF" memakai `window.print()`.

## Tidak bisa diverifikasi

- Video QC dari Google Drive asli (tidak ada file Drive uji).
- Tambah akun dan reset password lewat UI (butuh mengetik/menampilkan password); hapus akun lewat UI (memakai `window.prompt`). Akun QA dihapus lewat RPC.
- Simpan metrik follower/konten (akan menimpa data asli per tanggal; hanya validasi yang diuji).
- Trend Radar dengan data (koneksi TikTok belum aktif).
- Dialog cetak browser (tidak dibuka agar sesi otomasi tidak terkunci).
- Subtugas project.

## Pertanyaan untuk Owner (keputusan bisnis, tidak diubah)

1. Form request publik menerima deadline yang sudah lewat. Perlu dibatasi?
2. Karya yang pernah ditolak lalu di-ACC tetap tercatat "tanpa revisi" (skor 100). Skor juga hanya memakai jenis keputusan leader, bukan SPV. Sudah sesuai?
3. Rumus KPI arah Min = realisasi ÷ target (4/5 = 80%, 6/5 = 120%). Untuk indikator "makin kecil makin baik", biasanya dibalik. Mohon konfirmasi.
4. Setelah ada realisasi, bobot terkunci sehingga indikator berbobot baru tidak bisa ditambah di periode berjalan. Sengaja?
5. Jika Leader menghapus konten berisi thumbnail unggahan staff, file tetap tertinggal di storage (RLS hanya mengizinkan pengunggah/super_admin). Policy perlu diubah?
6. Dengan OS mode gelap dan belum memilih tema, kelas `dark` aktif tetapi shell tetap terang.
7. Kategori/jenis output to-do kosong untuk tim Sosmed (data `output_types` baru ada untuk Marketing).

## Bersih-bersih

- Dihapus: 5 akun QA, foto profil QA, semua QC/request/project/booking/to-do/KPI/naskah iklan berawalan "QA", notifikasi akun QA, dan 27 notifikasi bertanda QA milik pengguna asli. Pemeriksaan akhir: 0 sisa.
- Tidak dihapus: catatan `audit_log` (riwayat audit sengaja dibiarkan).
- Perlu tindakan Owner: hapus 3 alias Vercel `cm-qa-spv-mrbob`, `cm-qa-leadmkt-mrbob`, `cm-qa-staffmkt-mrbob`; tutup tab preview yang masih terbuka di Chrome.
