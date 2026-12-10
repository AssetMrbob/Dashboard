-- Kembalikan ke tiga nada sintetis. Pengguna yang memilih "tim" kembali ke "lembut".
update public.notification_preferences set tone = 'lembut' where tone = 'tim';
alter table public.notification_preferences drop constraint if exists notification_preferences_tone_check;
alter table public.notification_preferences
  add constraint notification_preferences_tone_check check (tone in ('lembut', 'tetes', 'denting'));
alter table public.notification_preferences alter column tone set default 'lembut';
