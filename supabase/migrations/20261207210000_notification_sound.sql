-- Suara notifikasi realtime.
-- 1) Preferensi suara per pengguna (persisten lintas perangkat). RLS: hanya baris milik sendiri.
create table if not exists public.notification_preferences (
  user_id        uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  sound_enabled  boolean not null default true,
  volume         numeric(3,2) not null default 0.60 check (volume between 0 and 1),
  tone           text not null default 'lembut' check (tone in ('lembut', 'tetes', 'denting')),
  important_only boolean not null default false,
  updated_at     timestamptz not null default now()
);
alter table public.notification_preferences enable row level security;
create policy notification_preferences_own_select on public.notification_preferences
  for select to authenticated using (user_id = auth.uid());
create policy notification_preferences_own_insert on public.notification_preferences
  for insert to authenticated with check (user_id = auth.uid() and public.my_role() is not null);
create policy notification_preferences_own_update on public.notification_preferences
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.notification_preferences from anon;
grant select, insert, update on public.notification_preferences to authenticated;
create trigger notification_preferences_touch before update on public.notification_preferences
  for each row execute function public.touch_updated_at();

-- 2) Realtime INSERT notifikasi. Supabase Realtime menegakkan RLS notifications_own_read,
--    jadi setiap pengguna hanya menerima notifikasi miliknya sendiri. Tidak mengubah isi/alur notifikasi.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- Rollback:
--   alter publication supabase_realtime drop table public.notifications;
--   drop table if exists public.notification_preferences;
