# SETUP — memasang Creative Dashboard

Ikuti berurutan. Perkiraan waktu ±45 menit. Semua langkah dilakukan Bayu.

## 1. Supabase
1. Buat project di <https://supabase.com> (region Singapore). Simpan password database.
2. **SQL Editor** → jalankan isi file berikut **berurutan**:
   `supabase/migrations/0001_fondasi.sql` sampai `0005_pengerasan.sql`.
   (Atau dengan CLI: `npx supabase link --project-ref <ref>` lalu `npx supabase db push`.)
3. **Authentication → Sign In / Providers → Email**: matikan *Allow new users to sign up* dan *Confirm email*.
   Akun hanya dibuat oleh Bayu.
4. **Project Settings → API**: catat `Project URL` dan `anon` key. Service role key **tidak** dipasang di aplikasi; kelola akun memakai fungsi database `admin_*` (hanya bisa dipanggil Bayu).
5. Cek **Integrations → Cron**: harus ada `harian-0001-wib` dan `pengingat-laporan-1600-wib`.

## 2. Akun (10 orang)
1. Akun pertama (Bayu) dibuat dari SQL Editor:
   `select public.admin_create_user('email', 'password', 'Nama Lengkap', 'Bayu', 'SPV Creative Marketing', 'super_admin', null, false);`
2. Akun lain: login sebagai Bayu → **Anggota → Tambah akun** (password awal tampil sekali), atau
   dengan skrip `npm run create-accounts` (butuh service role key di terminal lokal saja).
3. SQL Editor → jalankan `supabase/seed/kpi_indicators.sql` (target KPI 10 orang, semua periode).

## 3. Vercel + domain
1. Import repo ini di Vercel. Environment variables:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Deploy. Tambahkan domain di Vercel → Domains, arahkan DNS sesuai petunjuk Vercel.
3. Supabase → Authentication → URL Configuration: isi *Site URL* dengan domain tersebut.

## 4. Backup mingguan (GitHub Actions → Google Drive)
1. Google Cloud: buat *service account*, unduh key JSON, aktifkan Google Drive API.
2. Buat folder di Google Drive, *share* ke email service account (Editor). Catat ID folder (bagian akhir URL).
3. GitHub repo → Settings → Secrets → Actions:
   - `SUPABASE_DB_URL` — Supabase → Connect → *Session pooler* (ganti `[YOUR-PASSWORD]`)
   - `GDRIVE_SA_JSON` — isi file JSON service account
   - `GDRIVE_FOLDER_ID`
4. Actions → *Backup mingguan* → **Run workflow** sekali untuk uji. Jadwal: Minggu 23.00 WIB, backup > 12 minggu dihapus.
   Catatan: backup mencakup data + akun, **tidak** mencakup file gambar.

## 5. Cek akhir (kriteria selesai Phase 1–2)
- [ ] Ke-10 akun bisa login; member hanya melihat datanya, leader melihat timnya, Bayu melihat semua.
- [ ] Member Sosmed melihat menu Konten; tim Marketing tidak.
- [ ] To-do: tambah, centang, progress, deadline; to-do kemarin yang belum selesai muncul di hari ini.
- [ ] Laporan Harian: kirim → WhatsApp terbuka dengan teks siap kirim → pilih grup report.
- [ ] Setelah 16.00, yang belum lapor melihat banner + notifikasi lonceng.
- [ ] Target KPI: angka sama dengan sheet; leader bisa ubah target timnya, member tidak.
- [ ] To-do Marketing berjenis output → "Menunggu ACC" → leader menyetujui di halaman To-do.

## Pengembangan lokal
```bash
cp .env.example .env.local     # isi dengan project Supabase dev
npm run dev
npm run test:rls               # butuh Postgres 15+ (initdb) terpasang
```
Atau Supabase lokal penuh: `npx supabase start` (butuh Docker), lalu jalankan langkah 2.
