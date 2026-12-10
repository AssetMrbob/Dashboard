-- Nada "Suara tim": rekaman suara yang berbeda per jenis notifikasi (pengajuan QC, konten revisi, konten di-ACC, umum).
-- Menjadi pilihan nada dan default baru di aplikasi. Preferensi yang sudah tersimpan tidak berubah.
alter table public.notification_preferences drop constraint if exists notification_preferences_tone_check;
alter table public.notification_preferences
  add constraint notification_preferences_tone_check check (tone in ('tim', 'lembut', 'tetes', 'denting'));
alter table public.notification_preferences alter column tone set default 'tim';
