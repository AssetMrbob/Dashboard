-- Recovery permintaan 8 Des 2026 (W8). SUDAH DIPASANG DI PRODUKSI (8 Des 2026, persetujuan Owner).
-- Keputusan Owner 8 Des: halaman /booking-publik tanpa login boleh menghapus booking mana pun.
-- Booking tidak dihapus permanen: status menjadi 'cancelled', slot alat dibebaskan,
-- dan riwayatnya disimpan supaya tim (dashboard, login) bisa memulihkannya.
-- Kode akses sama dengan fungsi publik yang sudah ada (public_booking_code_access).

create table if not exists public.take_booking_deletions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.take_bookings(id) on delete cascade,
  deleted_name text not null check (length(btrim(deleted_name)) between 2 and 80),
  deleted_at timestamptz not null default now(),
  restored_at timestamptz,
  restored_by uuid references public.profiles(id) on delete set null
);
create index if not exists take_booking_deletions_booking_idx on public.take_booking_deletions(booking_id, deleted_at desc);
create unique index if not exists take_booking_deletions_open_idx on public.take_booking_deletions(booking_id) where restored_at is null;
alter table public.take_booking_deletions enable row level security;
revoke all on public.take_booking_deletions from public, anon, authenticated;
grant select on public.take_booking_deletions to authenticated;
drop policy if exists take_booking_deletions_read on public.take_booking_deletions;
create policy take_booking_deletions_read on public.take_booking_deletions for select to authenticated
  using (public.my_role() is not null);

-- Hapus dari halaman publik.
create or replace function booking_private.public_booking_delete(p_code text, p_id uuid, p_name text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare b public.take_bookings%rowtype;
begin
  if p_code is distinct from '0808' then raise exception 'Kode tidak valid' using errcode = '42501'; end if;
  if p_id is null or p_name is null or length(btrim(p_name)) not between 2 and 80 then
    raise exception 'Data tidak valid' using errcode = '22023';
  end if;
  select * into b from public.take_bookings where id = p_id for update;
  if not found or b.status <> 'booked' then raise exception 'Booking tidak ditemukan atau sudah ditutup' using errcode = '22023'; end if;
  update public.take_bookings set status = 'cancelled', updated_at = clock_timestamp() where id = p_id;
  delete from booking_private.slots where booking_id = p_id;
  insert into public.take_booking_deletions(booking_id, deleted_name) values (p_id, btrim(p_name));
  insert into public.notifications(user_id, kind, title, body, link)
    select distinct p.id, 'booking', 'Booking dihapus dari halaman publik',
      left(btrim(p_name) || ' menghapus: ' || b.purpose || ' · ' || b.location, 300),
      '/booking?b=' || p_id || '&m=' || to_char(b.starts_at at time zone 'Asia/Jakarta', 'YYYY-MM')
    from public.profiles p
    where p.active and (p.role = 'super_admin' or p.id = b.created_by or p.id = any(b.person_ids));
end $$;
revoke all on function booking_private.public_booking_delete(text, uuid, text) from public, anon, authenticated;
grant execute on function booking_private.public_booking_delete(text, uuid, text) to anon, authenticated;

create or replace function public.delete_public_take_booking(p_code text, p_id uuid, p_name text)
returns void language sql security invoker set search_path = pg_catalog as $$
  select booking_private.public_booking_delete(p_code, p_id, p_name)
$$;
revoke all on function public.delete_public_take_booking(text, uuid, text) from public, anon, authenticated;
grant execute on function public.delete_public_take_booking(text, uuid, text) to anon, authenticated;

-- Pulihkan dari dashboard tim. Boleh: SPV, Leader, pembuat booking, atau orang yang terlibat.
-- Slot alat/orang dipasang ulang; bila jadwalnya sudah dipakai booking lain, ditolak (23P01).
create or replace function booking_private.restore_booking(p_id uuid)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare b public.take_bookings%rowtype; actor uuid := auth.uid(); actor_role public.app_role := public.my_role();
begin
  if actor is null or actor_role is null then raise exception 'Akses ditolak' using errcode = '42501'; end if;
  select * into b from public.take_bookings where id = p_id for update;
  if not found or b.status <> 'cancelled'
     or not exists (select 1 from public.take_booking_deletions d where d.booking_id = p_id and d.restored_at is null) then
    raise exception 'Booking ini tidak bisa dipulihkan' using errcode = '22023';
  end if;
  if not coalesce(actor_role in ('super_admin', 'leader') or actor = b.created_by or actor = any(b.person_ids), false) then
    raise exception 'Akses ditolak' using errcode = '42501';
  end if;
  if b.ends_at <= now() then raise exception 'Jadwal sudah lewat' using errcode = '22023'; end if;
  insert into booking_private.slots(booking_id, slot_key, slot)
    select p_id, k, tstzrange(b.starts_at, b.ends_at, '[)') from (
      select 'device:' || x as k from unnest(b.resource_units) x
      union all select 'person:' || x::text from unnest(b.person_ids) x
    ) keys order by k;
  update public.take_bookings set status = 'booked', updated_at = clock_timestamp() where id = p_id;
  update public.take_booking_deletions set restored_at = now(), restored_by = actor
    where booking_id = p_id and restored_at is null;
end $$;
revoke all on function booking_private.restore_booking(uuid) from public, anon, authenticated;
grant execute on function booking_private.restore_booking(uuid) to authenticated;

create or replace function public.restore_take_booking(p_id uuid)
returns void language sql security invoker set search_path = pg_catalog as $$
  select booking_private.restore_booking(p_id)
$$;
revoke all on function public.restore_take_booking(uuid) from public, anon, authenticated;
grant execute on function public.restore_take_booking(uuid) to authenticated;
