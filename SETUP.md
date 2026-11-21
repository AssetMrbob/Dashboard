# SETUP — memasang & merawat Creative Dashboard

Dokumen ini untuk Bayu (Owner). Ikuti **berurutan**, satu langkah selesai baru lanjut.
Setiap bagian punya **Tanda berhasil** — kalau tandanya tidak muncul, berhenti dan tanyakan dulu.

Daftar isi:
1. Supabase (database produksi)
2. Setelan keamanan Supabase
3. Akun (10 orang)
4. Vercel + domain
5. Staging (tempat uji sebelum produksi)
6. Backup mingguan
7. Pemulihan (Restore) & Rollback
8. Perlindungan branch `main` di GitHub
9. Cek akhir
10. Pengembangan lokal
11. Login cepat (mode uji)

Istilah singkat:
- **Produksi** = website yang dipakai tim setiap hari (project Supabase `creative-dashboard`).
- **Staging** = salinan untuk uji coba (project Supabase `creative-dashboard-staging`). Boleh rusak.
- **Migrasi** = file SQL di folder `supabase/migrations/` yang membentuk tabel & aturan akses.
- **Secret** = password/kunci yang disimpan di GitHub/Vercel, **tidak pernah** ditulis di kode.

---

## 1. Supabase (database produksi)

> Project produksi sudah ada: `creative-dashboard` (ref `swujoziqhsiwckbytxso`, region Singapore),
> dan per 21 Nov 2026 sudah menjalankan migrasi **0001 sampai 0009**. Bagian ini dipakai bila
> memasang dari nol, atau untuk menjalankan migrasi baru.

1. (Hanya bila dari nol) Buat project di <https://supabase.com> → **New project**, region
   **Southeast Asia (Singapore)**. Simpan password database di password manager.
2. Jalankan **SEMUA** file di `supabase/migrations/` **berurutan**, dari `0001_...sql` sampai
   file dengan nomor **terbesar** (yang terbaru). Jangan lompat nomor. Ada dua cara:
   - **Cara A — CLI (disarankan).** Di terminal, di folder repo:
     1. `npx supabase login` → browser terbuka → klik **Authorize**.
     2. `npx supabase link --project-ref <ref-project>` → masukkan password database.
     3. `npx supabase migration list` → muncul tabel kolom **Local** dan **Remote**.
        Baris yang kolom *Remote*-nya kosong = migrasi yang **belum** dijalankan.
     4. `npx supabase db push` → ketik `Y` untuk konfirmasi.
     5. Ulangi `npx supabase migration list`.
        **Tanda berhasil:** setiap baris punya nomor yang sama di kolom Local dan Remote.
   - **Cara B — SQL Editor.** Supabase → **SQL Editor** → **New query** → salin isi satu file
     → **Run** → tunggu "Success" → lanjut file berikutnya. Cara ini **tidak** mencatat riwayat
     migrasi, jadi `migration list` nanti terlihat tertinggal. Pakai Cara A bila bisa.
3. **Untuk produksi:** jalankan migrasi baru di **staging dulu** (bagian 5), cek website
   staging, baru jalankan di produksi **setelah Bayu setuju**.
4. **Project Settings → API**: catat `Project URL` dan `anon` key (dipakai di Vercel).
   Service role key **tidak** dipasang di aplikasi; akun dikelola lewat fungsi database
   `admin_*` (hanya bisa dipanggil Bayu).
5. Cek **Integrations → Cron**: harus ada `harian-0001-wib` dan `pengingat-laporan-1600-wib`.

> Perhatian: `npx supabase link` mengingat **satu** project. Sebelum `db push`, pastikan Anda
> sedang terhubung ke project yang benar (staging atau produksi) dengan menjalankan
> `npx supabase link --project-ref <ref-yang-dimaksud>` lagi.

---

## 2. Setelan keamanan Supabase

Lakukan di **produksi** dan **staging**. Letak menu di dashboard Supabase bisa sedikit
berbeda dari tulisan di sini karena tampilannya sering diperbarui.

1. **Matikan pendaftaran bebas:** **Authentication → Sign In / Providers** → bagian
   *User Signups* / **Email** → matikan **Allow new users to sign up** → **Save**.
   Matikan juga **Confirm email** (akun dibuat Bayu, tanpa email konfirmasi).
   **Tanda berhasil:** sakelar *Allow new users to sign up* berwarna abu-abu (off).
2. **Panjang password minimal 8:** **Authentication → Sign In / Providers → Email** →
   isi **Minimum password length** = `8` (atau lebih) → **Save**.
3. **Leaked password protection** (menolak password yang pernah bocor di internet):
   **Authentication → Sign In / Providers → Email** (atau bagian *Attack Protection* /
   *Password security*) → aktifkan **Prevent use of leaked passwords** → **Save**.
   Catatan: fitur ini hanya ada di **paket Pro** ke atas. Kalau sakelarnya terkunci atau ada
   tulisan "Pro", lewati dulu dan catat sebagai "menunggu upgrade".

---

## 3. Akun (10 orang)

1. Akun pertama (Bayu) dibuat dari SQL Editor:
   `select public.admin_create_user('email', 'password', 'Nama Lengkap', 'Bayu', 'SPV Creative Marketing', 'super_admin', null, false);`
2. Akun lain: login sebagai Bayu → **Anggota → Tambah akun** (password awal tampil sekali), atau
   dengan skrip `npm run create-accounts` (butuh service role key di terminal lokal saja).
3. SQL Editor → jalankan `supabase/seed/kpi_indicators.sql` (target KPI 10 orang, semua periode).

---

## 4. Vercel + domain

1. Import repo ini di Vercel. Environment variables untuk **Production**:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (dari project produksi).
2. Deploy. Tambahkan domain di Vercel → Domains, arahkan DNS sesuai petunjuk Vercel.
3. Supabase → Authentication → URL Configuration: isi *Site URL* dengan domain tersebut.

---

## 5. Staging (tempat uji sebelum produksi)

Tujuan: setiap Pull Request (PR) otomatis punya website *Preview* di Vercel yang memakai
database **staging**, sehingga uji coba tidak pernah menyentuh data tim.
Paket gratis Supabase mengizinkan **2 project aktif**, jadi staging tetap gratis.

### 5a. Buat project staging
1. Buka <https://supabase.com/dashboard> → **New project**.
2. Organization: sama dengan project produksi.
   Name: `creative-dashboard-staging`.
   Database Password: klik **Generate a password** → salin ke password manager
   (beri nama "Supabase STAGING").
   Region: **Southeast Asia (Singapore)**. Plan: **Free**.
3. Klik **Create new project**, tunggu ±2 menit.
   **Tanda berhasil:** halaman project terbuka, judul `creative-dashboard-staging`.
4. Catat **ref** staging: bagian URL setelah `/project/` (contoh `abcdefghijklmnop`).

### 5b. Jalankan migrasi di staging
1. Ikuti bagian 1 langkah 2 **Cara A** dengan `--project-ref <ref-staging>`.
2. **Tanda berhasil:** `npx supabase migration list` menunjukkan Local = Remote untuk semua
   nomor (0001 sampai terbaru).
3. Lakukan bagian 2 (setelan keamanan) di project staging.

### 5c. Buat akun uji (data palsu, bukan email tim)
1. Staging → **SQL Editor** → jalankan (ganti password dengan yang Anda buat):
   `select public.admin_create_user('admin.uji@example.com', 'PasswordUji-123', 'Admin Uji', 'Admin', 'SPV (uji)', 'super_admin', null, false);`
2. Buka website Preview (langkah 5d) → login `admin.uji@example.com` → **Anggota → Tambah akun**:
   buat 1 leader uji dan 1 member uji per tim (email `@example.com`).
3. Simpan email + password akun uji di password manager ("Akun uji staging").
4. (Opsional) jalankan `supabase/seed/kpi_indicators.sql` di staging bila butuh data KPI.

### 5d. Hubungkan Vercel Preview ke staging
1. Staging → **Project Settings → API** → catat **Project URL** dan **anon / public** key.
2. Vercel → project dashboard → **Settings → Environment Variables**.
3. Untuk variabel `NEXT_PUBLIC_SUPABASE_URL` yang sudah ada: klik **⋯ → Edit** → pastikan
   yang dicentang **hanya Production** (hapus centang *Preview* dan *Development*) → **Save**.
   Lakukan hal sama untuk `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Klik **Add New** (atau **Add Environment Variable**):
   Key `NEXT_PUBLIC_SUPABASE_URL`, Value = Project URL **staging**,
   Environments: centang **hanya Preview** → **Save**.
5. Ulangi untuk Key `NEXT_PUBLIC_SUPABASE_ANON_KEY`, Value = anon key **staging**, hanya **Preview**.
6. Perubahan variabel hanya berlaku untuk deploy baru: buka **Deployments** → pilih deploy
   Preview terakhir → **⋯ → Redeploy**, atau buat PR baru.
7. **Tanda berhasil:** buka link Preview (ada di PR GitHub, komentar dari Vercel) → login dengan
   akun uji **berhasil**, dan login dengan akun asli tim **gagal**. Website produksi tetap bisa
   login dengan akun asli.

Catatan: project gratis Supabase otomatis **di-pause** bila tidak dipakai ±1 minggu. Kalau
Preview tidak bisa login, buka project staging di Supabase → klik **Restore project**.

---

## 6. Backup mingguan (GitHub Actions → Google Drive)

Isi backup (file `.github/workflows/backup.yml`):
- **Database** (data + akun) → file `backup-YYYY-MM-DD.dump.gpg` (**terenkripsi**). Sebelum
  dienkripsi, isinya dicek dulu (tabel `profiles`, `todos`, `daily_reports` harus ada).
- **File gambar** bucket `uploads` (avatar) dan `konten` → folder Drive `storage/uploads` dan
  `storage/konten`. Gambar **tidak** dienkripsi (supaya mudah dipulihkan), jadi folder Drive
  backup **wajib privat**: hanya di-share ke service account dan Bayu. Jangan pernah memakai
  "Anyone with the link".
- Jadwal: **Minggu 23.00 WIB**. Backup database > 12 minggu (84 hari) dihapus otomatis.
  Gambar tidak dihapus otomatis (gambar yang dihapus di aplikasi tetap aman di Drive).
- Kalau gagal: GitHub otomatis membuat **Issue** berjudul "Backup gagal <tanggal>".
  Supaya dapat email, klik **Watch → All Activity** di halaman repo.

### 6a. Siapkan Google Drive
1. Google Cloud Console → buat *service account*, buat key **JSON** → unduh. Aktifkan
   **Google Drive API** untuk project tersebut.
2. Buat folder di Google Drive (misal "Backup Creative Dashboard"), **Share** ke email service
   account sebagai **Editor**. Catat ID folder (bagian akhir URL folder, setelah `/folders/`).
3. Pastikan folder **tidak** dibagikan ke publik (Share → General access = *Restricted*).

### 6b. Buat passphrase backup
1. Di password manager (Bitwarden / 1Password / Google Password Manager), buat item baru
   "BACKUP_PASSPHRASE Creative Dashboard" → klik **Generate** → panjang **minimal 32 karakter**.
2. Simpan. Tulis juga di kertas dan simpan di tempat aman (misal map dokumen penting kantor).
3. **PENTING:** tanpa passphrase ini, **semua backup tidak bisa dibuka**. Jangan hilang, jangan
   kirim lewat WhatsApp/email. Kalau passphrase diganti, catat tanggalnya: backup lama tetap
   memakai passphrase lama.

### 6c. Ambil kunci S3 Supabase (untuk backup gambar)
1. Supabase produksi → **Project Settings → Storage → S3 Connection** (di beberapa versi:
   **Storage → Settings** / **S3 Configuration**; letaknya bisa sedikit berbeda).
2. Pastikan **Enable connection via S3 protocol** aktif.
3. Salin **Endpoint** (bentuknya `https://<ref>.storage.supabase.co/storage/v1/s3`).
   Region: `ap-southeast-1`.
4. Bagian **S3 Access Keys** → **New access key** → beri nama "backup-github" → salin
   **Access key ID** dan **Secret access key** (secret hanya tampil sekali).

### 6d. Isi secret di GitHub
GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**.
Nama harus **persis** seperti di tabel:

| Nama secret | Wajib? | Isi / diambil dari |
|---|---|---|
| `SUPABASE_DB_URL` | Wajib | Supabase produksi → **Connect** → *Session pooler* → salin URI, ganti `[YOUR-PASSWORD]` dengan password database |
| `GDRIVE_SA_JSON` | Wajib* | Seluruh isi file JSON service account (langkah 6a.1) |
| `GDRIVE_FOLDER_ID` | Wajib | ID folder Drive (langkah 6a.2) |
| `BACKUP_PASSPHRASE` | Wajib | Passphrase dari langkah 6b (minimal 16 karakter; disarankan 32) |
| `SUPABASE_S3_ENDPOINT` | Opsional | Endpoint dari langkah 6c.3 |
| `SUPABASE_S3_ACCESS_KEY_ID` | Opsional | Access key ID dari langkah 6c.4 |
| `SUPABASE_S3_SECRET_ACCESS_KEY` | Opsional | Secret access key dari langkah 6c.4 |
| `GDRIVE_RCLONE_TOKEN` | Cadangan* | Hanya bila upload service account ditolak (lihat 6f) |

\* Isi salah satu: `GDRIVE_SA_JSON` **atau** `GDRIVE_RCLONE_TOKEN`.
Bila ketiga secret S3 belum diisi, backup database tetap jalan dan backup gambar dilewati
dengan peringatan kuning.

### 6e. Uji sekali
1. GitHub → **Actions → Backup mingguan → Run workflow → Run workflow**.
2. Tunggu sampai lingkaran berubah jadi centang hijau (±5 menit).
3. **Tanda berhasil:** di folder Drive muncul `backup-<tanggal hari ini>.dump.gpg`, dan (bila S3
   diisi) folder `storage/uploads` dan `storage/konten`.
4. File `backup-*.dump` lama (tanpa `.gpg`, belum terenkripsi) akan terhapus sendiri setelah
   84 hari; boleh juga dihapus manual dari Drive sekarang.

### 6f. Kalau gagal dengan pesan `storageQuotaExceeded`
Google kadang menolak service account menyimpan file di Drive pribadi
("Service Accounts do not have storage quota"). Pilihan:
1. Pakai **Shared Drive** (butuh Google Workspace): buat Shared Drive, tambahkan service
   account sebagai *Content manager*, pakai ID folder di Shared Drive itu; atau
2. Pakai token akun Google Bayu: pasang rclone di laptop, jalankan `rclone authorize "drive"`,
   login Google, salin teks JSON yang muncul (`{"access_token":...}`) ke secret
   `GDRIVE_RCLONE_TOKEN`. Minta bantuan Pakdhe Karjo (DevOps) untuk langkah ini.

### 6g. Jadwal yang mati sendiri
GitHub mematikan jadwal otomatis bila repo **publik** tidak ada aktivitas 60 hari. Repo ini
privat dan Dependabot membuat aktivitas tiap minggu, jadi risikonya kecil. Tetap cek saat
latihan restore bulanan (bagian 7d): **Actions → Backup mingguan** harus punya run hari Minggu
terakhir. Kalau ada tulisan *This scheduled workflow is disabled*, klik **Enable workflow**.

---

## 7. Pemulihan (Restore) & Rollback

Aturan emas: **pulihkan ke STAGING dulu**, cek, baru ke produksi **dengan persetujuan Bayu**.

### 7a. Website rusak setelah deploy (rollback website)
Data tidak berubah; hanya kode website dikembalikan ke versi sebelumnya.
1. Vercel → project dashboard → **Deployments**.
2. Cari deployment **Production** sebelumnya yang masih normal (status *Ready*).
3. Klik **⋯** di baris itu → **Instant Rollback** (atau di halaman Overview: kartu
   *Production Deployment* → **Instant Rollback**) → **Continue** → **Confirm Rollback**.
   Paket Hobby hanya bisa kembali ke deployment **tepat sebelumnya**.
4. **Tanda berhasil:** website kembali normal dalam hitungan detik.
5. Setelah rollback, push baru ke `main` **tidak** otomatis tayang. Setelah perbaikan siap:
   Overview → kartu Production → **Manage** (atau **⋯ → Promote** pada deployment baru)
   → **Confirm**. Deploy otomatis aktif lagi.

### 7b. Pulihkan database dari backup
Butuh di laptop: **GPG** (Windows: *Gpg4win*; Mac: `brew install gnupg`) dan **PostgreSQL 17
client** (`pg_restore`; Windows: installer PostgreSQL 17, pilih *Command Line Tools* saja;
Mac: `brew install libpq`).

1. Google Drive → folder backup → unduh `backup-YYYY-MM-DD.dump.gpg` yang diinginkan.
2. Buka terminal di folder unduhan, buka kunci:
   `gpg --decrypt --output backup.dump backup-YYYY-MM-DD.dump.gpg`
   → masukkan `BACKUP_PASSPHRASE`. **Tanda berhasil:** muncul file `backup.dump`.
3. Cek isi: `pg_restore --list backup.dump` → harus ada baris `TABLE DATA public profiles`,
   `todos`, `daily_reports`.
4. Ambil URL database **staging**: Supabase staging → **Connect** → *Session pooler*
   (ganti `[YOUR-PASSWORD]`).
5. Pulihkan ke **staging** (project yang sudah menjalankan semua migrasi):
   `pg_restore --clean --if-exists --no-owner --no-privileges -d "<URL-STAGING>" backup.dump`
   Peringatan kecil (`WARNING`) boleh diabaikan. Kalau ada `ERROR`, simpan seluruh pesannya
   dan kirim ke Pakdhe Karjo (DevOps). **Jangan lanjut ke produksi.**
6. Cek di website Preview/staging: login akun dari backup, data to-do dan laporan muncul.
7. Hanya bila Bayu **setuju tertulis**: ulangi langkah 5 dengan URL **produksi** dan tambahan
   `--single-transaction` (kalau ada satu error, semua dibatalkan sehingga produksi tidak
   setengah jadi).
8. Hapus `backup.dump` dari laptop setelah selesai (berisi data pribadi tim, tidak terenkripsi).

Gambar: unduh folder `storage/konten` / `storage/uploads` dari Drive, lalu unggah kembali
lewat Supabase → **Storage** → bucket yang sama (struktur folder harus sama).

### 7c. Migrasi baru bermasalah
1. **Jangan** mengedit atau menghapus file migrasi lama yang sudah jalan di produksi.
2. Tulis migrasi **baru** (nomor berikutnya) yang membalik perubahan, misal
   `0011_batalkan_xxx.sql` (menghapus kolom/aturan yang salah, mengembalikan policy lama).
3. Uji: `npm run test:rls` lulus → jalankan di staging → cek → produksi dengan persetujuan Bayu.
4. Bila data ikut rusak, pakai 7b.

### 7d. Latihan restore — 1x per bulan (minggu pertama)
1. Jalankan 7b langkah 1–6 ke **staging** memakai backup terbaru.
2. Cek **Actions → Backup mingguan**: run Minggu terakhir hijau, jadwal tidak *disabled*.
3. Catat di Issue GitHub baru "Latihan restore <bulan>": tanggal, file backup, berhasil/gagal.
4. **Tanda berhasil:** data staging sama dengan produksi per tanggal backup.

---

## 8. Perlindungan branch `main` di GitHub

Tujuan: kode hanya masuk ke `main` lewat Pull Request yang lolos CI, dan riwayat tidak bisa
ditimpa paksa.

> Syarat: untuk repo **privat**, fitur ini butuh **GitHub Pro / Team / Enterprise**. Di paket
> gratis, aturan bisa dibuat tapi tidak ditegakkan. Cek paket akun/organisasi pemilik repo.

1. Jalankan CI minimal sekali dulu (buat PR apa saja), supaya nama job muncul di pilihan.
2. GitHub repo → **Settings** → menu kiri **Rules → Rulesets** → **New ruleset →
   New branch ruleset**.
3. **Ruleset Name:** `Lindungi main`. **Enforcement status:** `Active`.
4. **Target branches → Add target → Include default branch** (atau *Include by pattern* →
   `main`).
5. Centang di bagian **Rules**:
   - **Restrict deletions** (biasanya sudah tercentang).
   - **Require a pull request before merging** → *Required approvals* = `0` (Bayu bekerja
     sendiri; GitHub tidak mengizinkan menyetujui PR sendiri).
   - **Require status checks to pass** → **Add checks** → ketik dan pilih `Cek kode`,
     `Keamanan`, `Semgrep`.
   - **Block force pushes** (biasanya sudah tercentang).
6. Klik **Create**.
7. **Tanda berhasil:** di daftar Rulesets muncul `Lindungi main` berstatus *Active*; di PR,
   tombol **Merge** baru bisa diklik setelah ketiga cek hijau; `git push` langsung ke `main`
   ditolak.

---

## 9. Cek akhir (kriteria selesai Phase 1–2)
- [ ] Ke-10 akun bisa login; member hanya melihat datanya, leader melihat timnya, Bayu melihat semua.
- [ ] Member Sosmed melihat menu Konten; tim Marketing tidak.
- [ ] To-do: tambah, centang, progress, deadline; to-do kemarin yang belum selesai muncul di hari ini.
- [ ] Laporan Harian: kirim → WhatsApp terbuka dengan teks siap kirim → pilih grup report.
- [ ] Setelah 16.00, yang belum lapor melihat banner + notifikasi lonceng.
- [ ] Target KPI: angka sama dengan sheet; leader bisa ubah target timnya, member tidak.
- [ ] To-do Marketing berjenis output → "Menunggu ACC" → leader menyetujui di halaman To-do.
- [ ] Backup mingguan hijau dan file `.dump.gpg` ada di Drive (bagian 6e).
- [ ] Ruleset `Lindungi main` aktif (bagian 8).

---

## 10. Pengembangan lokal
```bash
npm ci                         # pasang dependensi persis sesuai package-lock.json
cp .env.example .env.local     # isi dengan project Supabase STAGING (bukan produksi)
npm run dev                    # buka http://localhost:3000
npm run test:rls               # butuh Postgres 15+ (initdb) terpasang
```
Atau Supabase lokal penuh: `npx supabase start` (butuh Docker), lalu jalankan bagian 3.

---

## 11. Login cepat (mode uji)

Fitur sementara untuk memudahkan uji: di halaman login muncul kartu nama (Bayu, Dewi, dst.);
sekali klik langsung masuk **tanpa email dan password**. Di dalam aplikasi ada tombol
**Ganti pengguna** untuk pindah akun dengan satu klik.

> **Jujur soal risikonya:** fitur ini memakai **database yang sama** dan **10 akun asli**
> (tidak ada akun contoh). Selama menyala, **siapa pun yang bisa membuka alamat website itu bisa
> masuk sebagai siapa pun, termasuk Bayu (super admin)**. Pakai hanya selama masih
> pengembangan, dan matikan sebelum dipakai tim sungguhan.

Agar tidak menyala tanpa sengaja, semua syarat ini harus terpenuhi (kode: `src/lib/quick-login.ts`):
`ENABLE_QUICK_LOGIN=true`, `QUICK_LOGIN_PASSWORD` minimal 16 karakter, `QUICK_LOGIN_ACCOUNTS`
berisi JSON yang benar, dan website **bukan** Production Vercel (kecuali
`QUICK_LOGIN_ALLOW_PRODUCTION=true` dipasang sengaja). Tanpa env, fitur mati total dan tidak
ada jejaknya di halaman.

### 11a. Menyalakan
1. Buat password acak minimal 16 karakter (dari password manager). Contoh sebutan: `PASSWORD-CEPAT`.
2. Supabase → **SQL Editor** → buka isi `supabase/uji/atur_password_login_cepat.sql`, ganti
   `GANTI_DENGAN_QUICK_LOGIN_PASSWORD` dengan `PASSWORD-CEPAT`, lalu **Run**.
   Ini mengganti password ke-10 akun menjadi satu password yang sama dan mengeluarkan sesi login yang aktif.
   **Tanda berhasil:** "Success" dan pesan `10 password diatur`. Bila muncul error merah, baca pesannya
   (password belum diganti / kurang dari 16 karakter / ada akun yang tidak ditemukan); tidak ada yang berubah.
   Setelah itu **jangan simpan** file dengan password terisi.
3. Vercel → project → **Settings → Environment Variables**. Tambahkan variabel berikut dan
   **centang hanya Preview** (jangan Production):
   - `ENABLE_QUICK_LOGIN` = `true`
   - `QUICK_LOGIN_PASSWORD` = `PASSWORD-CEPAT`
   - `QUICK_LOGIN_ACCOUNTS` = satu baris JSON nickname → email asli, misalnya
     `{"bayu":"email-bayu","dewi":"email-dewi","mario":"email-mario"}` (isi 10 orang; huruf kecil
     untuk nickname: bayu, dewi, mario, cindy, sulton, zakki, ilham, reni, amar, alin).
     Orang yang tidak ada di daftar ini tidak mendapat kartu. Email **tidak** ditulis di repo.
4. Pastikan **Settings → Deployment Protection → Vercel Authentication** menyala untuk Preview
   (supaya hanya anggota tim Vercel yang bisa membuka alamat Preview).
5. **Deployments → ⋯ → Redeploy** (variabel baru hanya berlaku di deploy baru).
6. **Hanya bila benar-benar perlu di alamat Production:** tambahkan juga
   `QUICK_LOGIN_ALLOW_PRODUCTION` = `true` (dan centang Production pada variabel di atas).
   Sadari bahwa ini membuka akses penuh tanpa password untuk siapa pun yang tahu alamatnya.

### 11b. Memakai
1. Buka alamat Preview → halaman login menampilkan strip kuning **MODE UJI** dan bagian
   **Login cepat (mode uji)** berisi kartu per kelompok (Super admin, Tim Sosmed, Tim Marketing).
2. Klik satu kartu → langsung masuk ke dashboard sebagai orang itu.
3. Mau pindah akun: di menu samping (atau menu HP) klik **Ganti pengguna** → pilih kartu lain
   (akun yang sedang dipakai ditandai dan tidak bisa diklik).
4. **Tanda berhasil:** nama di kiri bawah berganti, strip MODE UJI tampil di semua halaman.
   Form email + password biasa tetap ada di bagian "Masuk dengan email".

### 11c. Mematikan
1. Vercel → Environment Variables → **hapus `ENABLE_QUICK_LOGIN`** → **Redeploy**.
2. **Tanda berhasil:** halaman login kembali seperti biasa, tanpa kata "Login cepat" dan tanpa strip kuning.
3. Password bersama masih berlaku sampai dipulihkan (langkah 11d). Selama masih ada di Vercel
   dan fitur mati, password itu tetap tidak bisa dipakai lewat tombol, tetapi tetap bisa dipakai
   mengetik manual. Segera lanjut ke 11d.

### 11d. Memulihkan password tiap orang (mencabut total)
1. Login sebagai Bayu (email + password `PASSWORD-CEPAT`) → **Anggota** → pilih satu orang →
   **Reset password** → beri password baru yang kuat ke orang itu. Ulangi untuk ke-10 orang
   (termasuk Bayu sendiri).
2. Hapus `QUICK_LOGIN_PASSWORD`, `QUICK_LOGIN_ACCOUNTS`, dan `QUICK_LOGIN_ALLOW_PRODUCTION` dari Vercel. **Redeploy**.
3. **Tanda berhasil:** `PASSWORD-CEPAT` tidak lagi bisa dipakai login satu akun pun.
4. Bila Bayu sendiri tidak bisa login: di SQL Editor jalankan
   `select public.admin_set_password((select id from public.profiles where nickname = 'Bayu'), 'password-baru-yang-kuat');`
5. Fitur ini bisa dihapus dari kode dengan men-revert commit "Login cepat (mode uji)".
