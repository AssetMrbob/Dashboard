-- Setiap orang yang dimasukkan oleh orang lain mendapat notifikasi (keputusan Owner 8 Des 2026).
-- Melengkapi celah: anggota jadwal take/booking, PIC konten, PIC request saat dibuat.
-- Pengirim tercatat lewat default notifications.actor_id = auth.uid(); nama pengirim juga ditulis di isi.

create schema if not exists assign_notify_private;
revoke all on schema assign_notify_private from public, anon, authenticated;

create or replace function assign_notify_private.actor_name() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select nickname from public.profiles where id = auth.uid()), 'Seseorang')
$$;

-- 1) Jadwal take / booking: orang yang baru dimasukkan ke person_ids.
create or replace function assign_notify_private.booking_people() returns trigger
language plpgsql security definer set search_path = '' as $$
declare added uuid[];
begin
  if auth.uid() is null then return new; end if;
  added := array(select unnest(new.person_ids)
                 except select unnest(case when tg_op = 'UPDATE' then old.person_ids else '{}'::uuid[] end));
  if coalesce(array_length(added, 1), 0) = 0 then return new; end if;
  insert into public.notifications(user_id, kind, title, body, link)
  select p.id, 'booking', 'Kamu dijadwalkan take',
    left(assign_notify_private.actor_name() || ' memasukkanmu: ' || new.purpose || ' · ' || new.location || ' · '
      || to_char(new.starts_at at time zone 'Asia/Jakarta', 'DD/MM HH24:MI') || '–'
      || to_char(new.ends_at at time zone 'Asia/Jakarta', 'HH24:MI') || ' WIB', 300),
    '/booking'
  from public.profiles p
  where p.id = any(added) and p.active and p.id <> auth.uid();
  return new;
end $$;
drop trigger if exists take_bookings_people_notify on public.take_bookings;
create trigger take_bookings_people_notify after insert or update of person_ids on public.take_bookings
  for each row execute function assign_notify_private.booking_people();

-- 2) PIC konten/naskah. Dilewati bila trigger ACC/pengalihan sudah membuat to-do (dan notifikasinya).
create or replace function assign_notify_private.content_pic() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or new.pic_id is null or new.pic_id = auth.uid() then return new; end if;
  if tg_op = 'UPDATE' and new.pic_id is not distinct from old.pic_id then return new; end if;
  if exists (select 1 from public.todos t where t.content_item_id = new.id and t.user_id = new.pic_id and not t.done) then return new; end if;
  insert into public.notifications(user_id, kind, title, body, link)
  select p.id, 'konten', 'Kamu jadi PIC konten',
    left(assign_notify_private.actor_name() || ' menunjukmu sebagai PIC: ' || new.title, 300),
    '/kalender/' || new.id
  from public.profiles p where p.id = new.pic_id and p.active;
  return new;
end $$;
-- Nama diawali "content_items_pic" supaya berjalan setelah content_items_acc_todo (urutan abjad).
drop trigger if exists content_items_pic_notify on public.content_items;
create trigger content_items_pic_notify after insert or update of pic_id on public.content_items
  for each row execute function assign_notify_private.content_pic();

-- 3) PIC request yang langsung diisi saat request dibuat (perubahan PIC sudah ditangani notify_request_changes).
create or replace function assign_notify_private.request_pic_on_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or new.pic_id is null or new.pic_id = auth.uid() then return new; end if;
  insert into public.notifications(user_id, kind, title, body, link)
  select p.id, 'request', 'Request ditugaskan ke kamu',
    left(assign_notify_private.actor_name() || ' menunjukmu sebagai PIC: ' || new.title, 300),
    '/request?r=' || new.id
  from public.profiles p where p.id = new.pic_id and p.active;
  return new;
end $$;
drop trigger if exists marketing_requests_pic_insert_notify on public.marketing_requests;
create trigger marketing_requests_pic_insert_notify after insert on public.marketing_requests
  for each row execute function assign_notify_private.request_pic_on_insert();
