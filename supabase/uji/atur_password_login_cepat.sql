-- =====================================================================
-- LOGIN CEPAT (MODE UJI) — samakan password 10 akun yang SUDAH ADA.
-- TIDAK dijalankan otomatis (bukan migrasi). Owner menjalankannya sendiri di SQL Editor.
--
-- PERINGATAN: ini MENGGANTI password 10 akun asli (termasuk Bayu) menjadi satu password
-- bersama, yaitu nilai QUICK_LOGIN_PASSWORD di Vercel. Selama password ini sama dan
-- fitur menyala, siapa pun yang bisa membuka alamat website bisa masuk sebagai siapa pun.
-- Semua sesi login aktif ke-10 akun ikut dikeluarkan (wajar; lihat migrasi 0010).
--
-- Cara pakai:
--   1. Ganti 'GANTI_DENGAN_QUICK_LOGIN_PASSWORD' di bawah dengan password acak >= 16 karakter
--      (sama persis dengan QUICK_LOGIN_PASSWORD). Jangan simpan file dengan password terisi.
--   2. Jalankan seluruh isi file ini sekali. Tanda berhasil: muncul "Success" dan
--      pesan NOTICE "10 password diatur".
--
-- Cara MEMULIHKAN (setelah selesai uji): Bayu login normal -> Anggota -> pilih orang ->
-- Reset password -> beri password baru ke orang itu (ulangi untuk 10 orang), lalu hapus
-- ENABLE_QUICK_LOGIN dan QUICK_LOGIN_PASSWORD di Vercel dan Redeploy.
-- Bila Bayu sendiri tidak bisa login: jalankan di SQL Editor
--   select public.admin_set_password((select id from public.profiles where nickname = 'Bayu'), 'password-baru-yang-kuat');
-- =====================================================================
do $$
declare
  v_password constant text := 'GANTI_DENGAN_QUICK_LOGIN_PASSWORD';   -- <== GANTI DI SINI
  v_nicks    constant text[] := array['Bayu','Dewi','Mario','Cindy','Sulton','Zakki','Ilham','Reni','Amar','Alin'];
  n   text;
  pid uuid;
  jml int := 0;
begin
  if v_password = 'GANTI_DENGAN_QUICK_LOGIN_PASSWORD' then
    raise exception 'Password belum diganti. Isi v_password dengan password acak (sama dengan QUICK_LOGIN_PASSWORD).';
  end if;
  if length(v_password) < 16 then
    raise exception 'Password terlalu pendek: minimal 16 karakter.';
  end if;

  -- Periksa dulu semuanya supaya tidak berhenti di tengah jalan.
  foreach n in array v_nicks loop
    if (select count(*) from public.profiles where nickname = n and active) <> 1 then
      raise exception 'Akun aktif dengan nickname % tidak ditemukan tepat satu. Tidak ada password yang diubah.', n;
    end if;
  end loop;

  foreach n in array v_nicks loop
    select id into pid from public.profiles where nickname = n and active;
    perform public.admin_set_password(pid, v_password);
    jml := jml + 1;
  end loop;
  raise notice '% password diatur', jml;
end $$;
