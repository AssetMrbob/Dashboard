# Security audit

Production metadata confirms RLS is enabled on 32 inspected `public` tables. Booking private overlap exclusion and expected RPC names exist. Local RLS runner passed. Anonymous root redirect and preview 404 were observed in browser.

These checks do not prove policy correctness for five roles, storage objects, direct object access, or privilege escalation. No real-user production mutation or adversarial access probe was performed. Security status is **partial / unverified**.

## Supabase advisor + uji fungsi (3 Des 2026, read-only/rollback)
Advisor keamanan:
- ERROR security_definer_view: `public.marketing_request_tracking` (SECURITY DEFINER view). Verifikasi apakah memang sengaja (tracking publik/terbatas) dan kolom yang dibuka; jika tidak, ubah ke `security_invoker = true`. Belum diubah (tidak ada perubahan skema selama QC).
- WARN 26 fungsi SECURITY DEFINER dapat dipanggil role authenticated (admin_create_user/delete_user/set_active/set_password/update_user, can_*, qc_*, ingest_ads_creative, dll). Diuji sebagai Staff (Alin): admin_set_active, admin_set_password, admin_delete_user -> ditolak "Hanya Bayu yang bisa mengelola akun". qc_review id palsu -> ditolak. ingest_ads_creative memiliki pengecekan can_manage_team/service_role/postgres (tes harness melewatinya karena session_user=postgres; bukan celah). Status: guard internal ada; sebaiknya tetap `REVOKE EXECUTE ... FROM authenticated` untuk fungsi admin_* yang hanya dipakai server/RPC khusus agar defense in depth (tidak mendesak).
- WARN auth_leaked_password_protection nonaktif: aktifkan di Supabase Auth (pengaturan, perlu plan yang mendukung).
- INFO RLS aktif tanpa policy: booking_private.slots, content_todo_history, creative_push_devices, creative_push_jobs. Untuk push tabel ini memang hanya diakses service role (anon tidak bisa baca, terbukti); aman, deny-by-default.
Prioritas rekomendasi: (1) cek view marketing_request_tracking, (2) leaked password protection, (3) REVOKE fungsi admin_* dari authenticated bila tidak dipakai klien langsung.

### Temuan: marketing_request_tracking terbaca publik (3 Des 2026)
Sebagai `anon` (tanpa login), view `public.marketing_request_tracking` mengembalikan seluruh 125 baris. Kolom: id, division, title, requested_deadline, scheduled_date, status, review_status, pic_name, created_at, updated_at, completed_at, received_on. Tidak ada kontak/deskripsi/brief, tetapi judul request internal dan nama PIC terbuka bagi siapa pun yang memegang anon key (key itu publik di klien). Kemungkinan sengaja untuk halaman tracking publik `/request-tracking-v3`/form-request. Keputusan owner: (a) tetap publik (terima risikonya), (b) batasi ke baris milik pemohon lewat token/ID tracking, atau (c) wajib login. Tidak diubah selama QC. Prioritas: sedang (P2).

## Storage / upload (3 Des 2026)
- Bucket `konten` (privat) dan `uploads` (PUBLIK): batas 2 MB, hanya image/jpeg|png|webp|gif.
- Policy: tulis hanya ke folder `<auth.uid()>/...`; baca `uploads` hanya milik sendiri via API (URL publik tetap bisa dibuka siapa pun yang tahu path); `konten` dibaca lewat `storage_konten_can_read`; hapus/ubah `konten` pemilik atau super admin.
- Uji RLS (rollback) sebagai Staff Alin: upload ke folder Mario (uploads dan konten) DIBLOKIR; upload ke folder sendiri diizinkan; hapus langsung dari tabel storage ditolak (harus lewat Storage API). PASS.
- Catatan: `uploads` publik sehingga avatar bisa diakses via URL; pastikan hanya avatar/gambar non-sensitif yang disimpan di sana. Tes upload lewat UI (ganti foto, thumbnail konten) tidak dijalankan di produksi agar profil dan konten asli tidak berubah.

## Update 3 Des 2026 (batch final)
- **Leaked password protection (Supabase Auth)**: org "Creative's Org" berada di plan **Free**; fitur HaveIBeenPwned hanya tersedia di plan Pro ke atas, jadi **tidak dapat diaktifkan** sekarang. Advisor `auth_leaked_password_protection` tetap WARN. Tidak ada password anggota yang diubah. Mitigasi: password dikelola SPV lewat `admin_set_password`; aktifkan fitur ini di Dashboard Auth > Policies setelah upgrade ke Pro.
- **B008**: anon tidak lagi punya akses view `marketing_request_tracking`; hanya RPC `track_marketing_request(uuid)`. Advisor baru: `anon_security_definer_function_executable` untuk RPC tsb = **disengaja** (satu baris per token UUID acak, kolom terbatas, tanpa daftar). Advisor `security_definer_view` (ERROR) untuk view yang sama tetap ada: view kini hanya untuk `authenticated` dan sengaja memberi papan tracking lintas-tim ke akun internal; mengubah ke security_invoker akan menyembunyikan request tim lain dari anggota non-Marketing.
- Advisor lain tidak berubah (INFO RLS tanpa policy untuk tabel private/service-only; WARN SECURITY DEFINER terkunci untuk authenticated adalah RPC bisnis dengan guard internal).

## Advisor check — 3 Des 2026 23:12 WIB (prod, setelah merge PR #32)
- ERROR `security_definer_view` `marketing_request_tracking`: diketahui; anon tidak punya SELECT (B008 diperbaiki), authenticated tetap bisa membaca (SPV/leader: papan penuh).
- WARN `anon_security_definer_function_executable` `track_marketing_request(uuid)`: disengaja (tracking by token; 1 baris, kolom terbatas).
- WARN `authenticated_security_definer_function_executable` (35 fungsi): sampel yang diperiksa (`admin_delete_user`, `admin_set_password`, `ingest_ads_creative`, `plan_marketing_request`, `qc_submit`) memiliki penjaga otorisasi di dalam fungsi. Tidak ada celah yang ditemukan.
- INFO `rls_enabled_no_policy` (4 tabel): deny-all klien, akses lewat service role; sesuai desain.
- WARN `auth_leaked_password_protection`: nonaktif; fitur ini butuh paket Pro. Risiko diterima owner (3 Des 2026); akun dibuat/diganti oleh admin dengan minimal 8 karakter.
