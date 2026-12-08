-- SUDAH DIPASANG DI PRODUKSI (4 Des 2026, nama riwayat: public_booking_code_access, versi 20261204042637).
-- Disalin apa adanya dari folder kerja lama agar repo sama dengan database. Jangan dijalankan ulang.
-- Public booking with a shared access code. No profile IDs or private participants
-- are returned to anonymous visitors. Slots use the same exclusion constraint as
-- authenticated bookings, so concurrent reservations cannot overlap.
grant usage on schema booking_private to anon;

create function booking_private.public_booking_list(p_code text, p_from date, p_to date)
returns table(id uuid, location text, purpose text, starts_at timestamptz,
              ends_at timestamptz, resource_units text[], status text)
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  if p_code is distinct from '0808' then raise exception 'Kode tidak valid' using errcode='42501'; end if;
  if p_from is null or p_to is null or p_to<p_from or p_to>p_from+45 then
    raise exception 'Rentang tanggal tidak valid' using errcode='22023';
  end if;
  return query select b.id,b.location,b.purpose,b.starts_at,b.ends_at,b.resource_units,b.status
    from public.take_bookings b
    where (b.starts_at at time zone 'Asia/Jakarta')::date between p_from and p_to
      and b.status<>'cancelled'
    order by b.starts_at limit 500;
end $$;
revoke all on function booking_private.public_booking_list(text,date,date) from public,anon,authenticated;
grant execute on function booking_private.public_booking_list(text,date,date) to anon,authenticated;

create function public.list_public_take_bookings(p_code text, p_from date, p_to date)
returns table(id uuid, location text, purpose text, starts_at timestamptz,
              ends_at timestamptz, resource_units text[], status text)
language sql stable security invoker set search_path=pg_catalog as $$
  select * from booking_private.public_booking_list(p_code,p_from,p_to)
$$;
revoke all on function public.list_public_take_bookings(text,date,date) from public,anon,authenticated;
grant execute on function public.list_public_take_bookings(text,date,date) to anon,authenticated;

create function booking_private.public_booking_create(
  p_code text,p_name text,p_location text,p_purpose text,
  p_start timestamptz,p_end timestamptz,p_units text[]
) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare
  saved uuid;
  allowed text[]:=array['sony','canon','saramonic-1','saramonic-2','hollyland','iphone-15','iphone-13-pro'];
begin
  if p_code is distinct from '0808' then raise exception 'Kode tidak valid' using errcode='42501'; end if;
  if p_name is null or length(btrim(p_name)) not between 2 and 80
    or p_location is null or length(btrim(p_location)) not between 1 and 120
    or p_purpose is null or length(btrim(p_purpose)) not between 1 and 75
    or p_start is null or p_end is null or p_start<=now() or p_end<=p_start
    or p_end>p_start+interval '8 hours'
    or (p_start at time zone 'Asia/Jakarta')::date<>(p_end at time zone 'Asia/Jakarta')::date
    or p_units is null or cardinality(p_units) not between 1 and 7
    or cardinality(p_units)<>(select count(distinct x) from unnest(p_units) x)
    or exists(select 1 from unnest(p_units) x where x is null or not(x=any(allowed)))
  then raise exception 'Data booking tidak valid' using errcode='22023';end if;

  insert into public.take_bookings(location,purpose,starts_at,ends_at,resource_units,person_ids)
    values(btrim(p_location),btrim(p_name)||' · '||btrim(p_purpose),p_start,p_end,p_units,'{}'::uuid[])
    returning id into saved;
  insert into booking_private.slots(booking_id,slot_key,slot)
    select saved,'device:'||x,tstzrange(p_start,p_end,'[)') from unnest(p_units) x order by x;
  insert into public.notifications(user_id,kind,title,body,link)
    select p.id,'booking','Booking publik baru',btrim(p_name)||' · '||btrim(p_purpose),
      '/booking?b='||saved||'&m='||to_char(p_start at time zone 'Asia/Jakarta','YYYY-MM')
    from public.profiles p where p.active and p.role='super_admin';
  return saved;
end $$;
revoke all on function booking_private.public_booking_create(text,text,text,text,timestamptz,timestamptz,text[]) from public,anon,authenticated;
grant execute on function booking_private.public_booking_create(text,text,text,text,timestamptz,timestamptz,text[]) to anon,authenticated;

create function public.create_public_take_booking(
  p_code text,p_name text,p_location text,p_purpose text,
  p_start timestamptz,p_end timestamptz,p_units text[]
) returns uuid language sql security invoker set search_path=pg_catalog as $$
  select booking_private.public_booking_create(p_code,p_name,p_location,p_purpose,p_start,p_end,p_units)
$$;
revoke all on function public.create_public_take_booking(text,text,text,text,timestamptz,timestamptz,text[]) from public,anon,authenticated;
grant execute on function public.create_public_take_booking(text,text,text,text,timestamptz,timestamptz,text[]) to anon,authenticated;
