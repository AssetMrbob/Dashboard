-- Sambungkan indikator revisi ke data QC. Jalankan SETELAH migration 0013 dan hanya dengan SETUJU Owner.
-- Usulan dihitung otomatis dari karya yang di-ACC leader; pemilik tetap mengajukan, leader memvalidasi.
-- Aman dijalankan ulang (hanya menyentuh indikator yang masih 'dikosongkan').
update public.kpi_indicators
   set source = 'semi_otomatis',
       rule   = 'Nilai revisi dari QC: No Revisi 1, Minor 0,5, Major 0'
 where source = 'dikosongkan'
   and name ~* '(akurasi revisi|penurunan major revision)';
