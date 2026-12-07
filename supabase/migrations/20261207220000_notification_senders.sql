-- Nama & foto pengirim notifikasi untuk tampilan ala WhatsApp.
-- RLS profiles_read membatasi Staff hanya membaca profil sendiri, jadi nama pengirim tidak
-- terbaca. Fungsi ini hanya mengembalikan nickname + avatar orang yang PERNAH mengirim
-- notifikasi ke pemanggil (actor_id pada notifikasi miliknya). Tidak membuka kolom lain.
create or replace function public.notification_senders(p_ids uuid[])
returns table (id uuid, nickname text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nickname, p.avatar_url
    from public.profiles p
   where p.id = any(p_ids)
     and public.my_role() is not null
     and exists (select 1 from public.notifications n where n.user_id = auth.uid() and n.actor_id = p.id)
$$;
revoke all on function public.notification_senders(uuid[]) from public, anon;
grant execute on function public.notification_senders(uuid[]) to authenticated;
-- Rollback: drop function if exists public.notification_senders(uuid[]);
