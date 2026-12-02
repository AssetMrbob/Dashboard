# Phase 09E — Integrasi komentar naskah (usulan, belum diterapkan)

## Status saat ini

- Preview `/preview-dashboard/calendar-v3`, `/preview-dashboard/scripts-v3`, dan editor dokumen memakai data konten aktual lewat SELECT dengan sesi resmi dan RLS yang sudah ada. Preview tidak memanggil INSERT, UPDATE, DELETE, UPSERT, atau upload.
- Dokumen lama tetap disimpan dalam format JSON BlockNote `content_items.content`; handler autosave produksi (`useVersionedSave`) tidak diganti. Preview menyimpan perubahan blok dan judul ke `localStorage` per pengguna dan dokumen, hanya untuk percobaan di browser tersebut.
- Komentar editor produksi sebelumnya adalah dua contoh hardcoded dan state lokal. Contoh tersebut dihapus. Preview menyediakan seleksi teks/blok, komentar berjangkar pada ID blok, balasan, waktu, dan resolve, tetapi semuanya hanya `localStorage`. **Komentar tidak terkirim dan tidak terlihat oleh anggota tim lain.** Komentar produksi lama juga belum persisten.

## Integrasi yang diperlukan sebelum fitur komentar tim dinyatakan selesai

1. Tambahkan tabel `content_comments` terikat `content_items.id`: `id`, `content_item_id`, `block_id`, `quoted_text`, `body`, `author_id`, `parent_id` (nullable untuk balasan), `resolved_at`, `resolved_by`, `created_at`, `updated_at`. Pertahankan ID blok BlockNote pada JSON; jangan ubah bentuk `content_items.content`.
2. Atur RLS SELECT sesuai izin membaca konten yang sudah berlaku. INSERT hanya untuk pengguna yang dapat membaca item; `author_id` harus sama dengan `auth.uid()`. Balasan harus menunjuk komentar induk pada konten yang sama. UPDATE isi/hapus hanya penulis atau pengelola berwenang; resolve/reopen oleh pembuat, PIC, Leader dalam tim, atau Super Admin sesuai kebijakan yang disetujui. Validasi `block_id` terhadap konten dan tentukan perilaku ketika blok dihapus.
3. Buat loader berpagination dan handler server untuk tambah komentar, balasan, resolve/reopen, dan hapus. Seluruh handler wajib memverifikasi sesi, scope item, panjang teks, serta hubungan parent dan item di server. Tambahkan audit perubahan/resolution jika tim memerlukan riwayat.
4. Setelah migrasi/RLS dan handler diuji dengan role Member, Leader, dan Super Admin, sambungkan editor ke penyimpanan permanen dan bedakan status berhasil/gagal secara eksplisit. Baru setelah itu UI boleh menyatakan komentar terkirim ke tim.

**Blokir integrasi:** perubahan skema, RLS, dan write path production belum diotorisasi pada fase preview ini. Jangan menerapkan usulan ini sebagai migration tanpa persetujuan terpisah.
