-- Sudah diterapkan ke production sebagai versi 20261221021917 (notif_hidden_categories) pada 21 Des 2026 09.19 WIB atas ACC owner. Jangan dijalankan ulang.
-- Pilihan kategori notifikasi yang ditampilkan, per akun (21 Des 2026).
-- Kategori yang dimatikan: tidak muncul di lonceng/halaman notifikasi, tidak berbunyi,
-- tidak muncul di samping layar, dan tidak dikirim lewat Web Push ke HP.
-- Notifikasinya tetap tersimpan, jadi muncul lagi bila kategorinya dinyalakan kembali.
alter table public.notification_preferences
  add column if not exists hidden_categories text[] not null default '{}'::text[];
alter table public.notification_preferences drop constraint if exists notification_preferences_hidden_categories_check;
alter table public.notification_preferences add constraint notification_preferences_hidden_categories_check
  check (hidden_categories <@ array['QC','Booking','To-do','Laporan','Request','KPI','Konten','Lainnya']::text[]);

create or replace function creative_push_private.enqueue() returns trigger
language plpgsql security definer set search_path='' as $$
declare cat text; actor_name text;
begin
 cat:=creative_push_private.category(new.kind,coalesce(new.link,''));
 -- Kategori yang dimatikan pemilik akun tidak dikirim ke HP.
 if exists(select 1 from public.notification_preferences np where np.user_id=new.user_id and cat=any(np.hidden_categories)) then return new; end if;
 if new.kind like 'qc_%' then select nickname into actor_name from public.profiles where id=auth.uid() and active; end if;
 insert into public.creative_push_jobs(device_id,notification_id,category,actor)
 select d.id,new.id,cat,actor_name from public.creative_push_devices d
 join public.profiles p on p.id=d.user_id and p.active
 join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id and (s.not_after is null or s.not_after>now())
 where d.user_id=new.user_id and cat=any(d.categories)
 on conflict(device_id,notification_id) do nothing;
 return new;
end $$;
revoke all on function creative_push_private.enqueue() from public,anon,authenticated;
