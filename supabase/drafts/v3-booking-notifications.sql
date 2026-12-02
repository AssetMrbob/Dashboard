-- Candidate migration, NOT applied to production. Generate final migration with
-- supabase migration new after isolated SQL QA; copy this reviewed SQL into it.
-- Shared booking schedule exposes only work scheduling metadata to active accounts.
create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions, pg_catalog;
create schema booking_private;
revoke all on schema booking_private from public, anon, authenticated;
grant usage on schema booking_private to authenticated;

create table public.take_bookings (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id) on delete set null,
  team_id uuid references public.teams(id) on delete set null,
  location text not null check(length(btrim(location)) between 1 and 120),
  purpose text not null check(length(btrim(purpose)) between 1 and 160),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  resource_units text[] not null default '{}',
  person_ids uuid[] not null default '{}',
  status text not null default 'booked' check(status in ('booked','done','cancelled')),
  updated_at timestamptz not null default now(),
  check(ends_at>starts_at),
  check((starts_at at time zone 'Asia/Jakarta')::date=(ends_at at time zone 'Asia/Jakarta')::date)
);
create index take_bookings_start_idx on public.take_bookings(starts_at);
alter table public.take_bookings enable row level security;
revoke all on public.take_bookings from public, anon, authenticated;
grant select on public.take_bookings to authenticated;
create policy take_bookings_active_read on public.take_bookings for select to authenticated
using (public.my_role() is not null);

-- Only this function's owner can write slots. A GiST exclusion constraint enforces
-- resource AND person collision globally, including simultaneous transactions.
create table booking_private.slots (
  booking_id uuid not null references public.take_bookings(id) on delete cascade,
  slot_key text not null,
  slot tstzrange not null,
  primary key(booking_id,slot_key),
  exclude using gist(slot_key with =, slot with &&)
);
alter table booking_private.slots enable row level security;
revoke all on booking_private.slots from public, anon, authenticated;

create function booking_private.people() returns table(id uuid,nickname text)
language sql stable security definer set search_path=pg_catalog as $$
  select p.id,p.nickname from public.profiles p
  where p.active and public.my_role() is not null order by p.nickname
$$;
revoke all on function booking_private.people() from public,anon,authenticated;
grant execute on function booking_private.people() to authenticated;
create function public.booking_people() returns table(id uuid,nickname text)
language sql stable security invoker set search_path=pg_catalog as $$
  select * from booking_private.people()
$$;
revoke all on function public.booking_people() from public,anon,authenticated;
grant execute on function public.booking_people() to authenticated;

create function booking_private.save_booking(
 p_id uuid,p_expected timestamptz,p_location text,p_purpose text,p_start timestamptz,p_end timestamptz,
 p_units text[],p_people uuid[],p_status text
) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare
  actor uuid:=auth.uid();
  actor_role public.app_role:=public.my_role();
  actor_team uuid:=public.my_team_id();
  current_row public.take_bookings%rowtype;
  saved uuid;
  event_title text;
  schedule_changed boolean;
  allowed text[]:=array['sony','canon','saramonic-1','saramonic-2','hollyland','iphone-15','iphone-13-pro'];
begin
  if actor is null or actor_role is null then raise exception 'Akses booking ditolak' using errcode='42501'; end if;
  if p_status is null or p_status not in ('booked','done','cancelled') then raise exception 'Status tidak valid' using errcode='22023'; end if;
  if p_location is null or p_purpose is null or length(btrim(p_location)) not between 1 and 120 or length(btrim(p_purpose)) not between 1 and 160
    or p_start is null or p_end is null or p_end<=p_start or (p_start at time zone 'Asia/Jakarta')::date<>(p_end at time zone 'Asia/Jakarta')::date
    or p_units is null or p_people is null or cardinality(p_units)>7 or cardinality(p_people) not between 1 and 30
    or exists(select 1 from unnest(p_units) x where x is null or not(x=any(allowed)))
    or exists(select 1 from unnest(p_people) x where x is null)
    or cardinality(p_units)<>(select count(distinct x) from unnest(p_units) x)
    or cardinality(p_people)<>(select count(distinct x) from unnest(p_people) x)
  then raise exception 'Data booking tidak valid' using errcode='22023';end if;
  if p_id is null then
    if p_status<>'booked' or p_start<now() then raise exception 'Jadwal baru harus di masa depan' using errcode='22023';end if;
    if exists(select 1 from unnest(p_people) x where not exists(select 1 from public.profiles p where p.id=x and p.active)) then
      raise exception 'Peserta tidak aktif' using errcode='22023';end if;
    insert into public.take_bookings(created_by,team_id,location,purpose,starts_at,ends_at,resource_units,person_ids)
      values(actor,actor_team,btrim(p_location),btrim(p_purpose),p_start,p_end,p_units,p_people) returning id into saved;
    event_title:='Jadwal take baru';
  else
    select * into current_row from public.take_bookings where id=p_id for update;
    if not found or not public.can_access(current_row.created_by,current_row.team_id) then raise exception 'Akses booking ditolak' using errcode='42501';end if;
    if current_row.updated_at is distinct from p_expected then raise exception 'Jadwal berubah. Muat ulang.' using errcode='40001';end if;
    if current_row.status<>'booked' then raise exception 'Jadwal sudah ditutup' using errcode='22023';end if;
    schedule_changed:=row(current_row.location,current_row.purpose,current_row.starts_at,current_row.ends_at,current_row.resource_units,current_row.person_ids)
      is distinct from row(btrim(p_location),btrim(p_purpose),p_start,p_end,p_units,p_people);
    if schedule_changed and (current_row.starts_at<=now() or p_start<=now() or p_status<>'booked') then
      raise exception 'Jadwal yang dimulai hanya dapat diselesaikan atau dibatalkan' using errcode='22023';end if;
    if p_status='done' and current_row.starts_at>now() then raise exception 'Jadwal belum dimulai' using errcode='22023';end if;
    if schedule_changed and exists(select 1 from unnest(p_people) x where not exists(select 1 from public.profiles p where p.id=x and p.active)) then
      raise exception 'Peserta tidak aktif' using errcode='22023';end if;
    if not schedule_changed and p_status='booked' then return current_row.id;end if;
    update public.take_bookings set location=btrim(p_location),purpose=btrim(p_purpose),starts_at=p_start,ends_at=p_end,
      resource_units=p_units,person_ids=p_people,status=p_status,updated_at=clock_timestamp()
      where id=p_id returning id into saved;
    event_title:=case p_status when 'cancelled' then 'Jadwal take dibatalkan' when 'done' then 'Jadwal take selesai' else 'Jadwal take diperbarui' end;
    delete from booking_private.slots where booking_id=saved;
  end if;
  if p_status<>'cancelled' then
    insert into booking_private.slots(booking_id,slot_key,slot)
      select saved,k,tstzrange(p_start,p_end,'[)') from (
        select 'device:'||x as k from unnest(p_units) x
        union all select 'person:'||x::text from unnest(p_people) x
      ) keys order by k;
  end if;
  -- Atomically notify involved people, old participants on change, relevant leader and SPV.
  insert into public.notifications(user_id,kind,title,body,link)
    select distinct p.id,'booking',event_title,btrim(p_purpose)||' · '||btrim(p_location),'/booking?b='||saved||'&m='||to_char(p_start at time zone 'Asia/Jakarta','YYYY-MM')
    from public.profiles p where p.active and p.id<>actor and (
      p.id=any(p_people) or p.id=any(coalesce(current_row.person_ids,'{}'::uuid[]))
      or p.id=current_row.created_by or p.role='super_admin'
      or (p.role='leader' and p.team_id=coalesce(current_row.team_id,actor_team))
    );
  return saved;
end $$;
revoke all on function booking_private.save_booking(uuid,timestamptz,text,text,timestamptz,timestamptz,text[],uuid[],text) from public,anon,authenticated;
grant execute on function booking_private.save_booking(uuid,timestamptz,text,text,timestamptz,timestamptz,text[],uuid[],text) to authenticated;
create function public.save_take_booking(
 p_id uuid,p_expected timestamptz,p_location text,p_purpose text,p_start timestamptz,p_end timestamptz,
 p_units text[],p_people uuid[],p_status text
) returns uuid language sql security invoker set search_path=pg_catalog as $$
  select booking_private.save_booking(p_id,p_expected,p_location,p_purpose,p_start,p_end,p_units,p_people,p_status)
$$;
revoke all on function public.save_take_booking(uuid,timestamptz,text,text,timestamptz,timestamptz,text[],uuid[],text) from public,anon,authenticated;
grant execute on function public.save_take_booking(uuid,timestamptz,text,text,timestamptz,timestamptz,text[],uuid[],text) to authenticated;

-- Existing QC RPC already alerts the assigned leader. Add the initial SPV copy,
-- excluding the actor and target leader to avoid duplicate recipient events.
create function booking_private.notify_initial_qc_spv() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if new.layer<>1 or new.status<>'menunggu' then return new;end if;
  insert into public.notifications(user_id,kind,title,body,link)
    select p.id,'qc_submission','Pengajuan QC: '||left(new.title,120),
      new.creator_name||' mengajukan karya untuk dinilai. Review awal oleh Leader.','/qc'
    from public.profiles p where p.active and p.role='super_admin'
      and p.id<>new.creator_id and p.id<>new.target_leader_id;
  return new;
end $$;
revoke all on function booking_private.notify_initial_qc_spv() from public,anon,authenticated;
create trigger qc_notify_initial_spv after insert on public.qc_items
for each row execute function booking_private.notify_initial_qc_spv();
reset search_path;

-- Meaningful state transitions only; avoid noise on autosave, routine progress and system jobs.
create function booking_private.notify_todo_events() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); msg text;
begin
  if actor is null then return new; end if;
  if tg_op='INSERT' then
    if new.user_id<>actor and new.carried_from is null and new.content_item_id is null then
      msg:='To-do baru ditugaskan';
    end if;
  elsif new.approval is distinct from old.approval and new.approval in ('disetujui','ditolak') and actor<>new.user_id then
    msg:=case new.approval when 'disetujui' then 'To-do disetujui' else 'To-do ditolak' end;
  end if;
  if msg is not null then
    insert into public.notifications(user_id,kind,title,body,link)
      select p.id,'todo',msg,left(new.title,160),'/todo' from public.profiles p where p.id=new.user_id and p.active;
  end if;
  return new;
end $$;
revoke all on function booking_private.notify_todo_events() from public,anon,authenticated;
create trigger todos_notify_v3_events after insert or update of approval on public.todos
for each row execute function booking_private.notify_todo_events();

create function booking_private.notify_daily_report() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if auth.uid() is null then return new;end if;
  insert into public.notifications(user_id,kind,title,body,link)
    select p.id,'laporan','Laporan harian masuk',
      (select q.nickname from public.profiles q where q.id=new.user_id)||' · '||new.date::text,'/laporan?scope=team'
    from public.profiles p where p.active and p.id<>new.user_id and p.id<>auth.uid()
      and (p.role='super_admin' or (p.role='leader' and p.team_id=new.team_id));
  return new;
end $$;
revoke all on function booking_private.notify_daily_report() from public,anon,authenticated;
create trigger daily_reports_notify_v3 after insert on public.daily_reports
for each row execute function booking_private.notify_daily_report();

create function booking_private.notify_kpi_status() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); msg text;
begin
  if actor is null then return new;end if;
  if tg_op='UPDATE' and new.status is not distinct from old.status then return new;end if;
  if new.status='diajukan' then
    insert into public.notifications(user_id,kind,title,body,link)
      select p.id,'kpi','KPI menunggu validasi',left(i.name,160),'/validasi'
      from public.profiles p cross join public.kpi_indicators i where i.id=new.indicator_id
        and p.active and p.id<>actor and p.id<>new.user_id
        and (p.role='super_admin' or (p.role='leader' and p.team_id=new.team_id));
  elsif new.status in ('valid','ditolak') and new.user_id<>actor then
    msg:=case new.status when 'valid' then 'KPI divalidasi' else 'KPI ditolak' end;
    insert into public.notifications(user_id,kind,title,body,link)
      select p.id,'kpi',msg,left(i.name,160),'/target-kpi'
      from public.profiles p cross join public.kpi_indicators i where p.id=new.user_id and p.active and i.id=new.indicator_id;
  end if;
  return new;
end $$;
revoke all on function booking_private.notify_kpi_status() from public,anon,authenticated;
create trigger kpi_realisasi_notify_v3 after insert or update of status on public.kpi_realisasi
for each row execute function booking_private.notify_kpi_status();

create function booking_private.notify_request_changes() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
begin
  if actor is null then return new;end if;
  if row(new.status,new.review_status,new.pic_id,new.scheduled_date)
    is not distinct from row(old.status,old.review_status,old.pic_id,old.scheduled_date) then return new;end if;
  insert into public.notifications(user_id,kind,title,body,link)
    select p.id,'request','Request diperbarui',left(new.title,160)||' · '||new.status,'/request?r='||new.id
    from public.profiles p where p.active and p.id<>actor and
      (p.id=new.requester_id or p.id=new.pic_id or p.id=old.pic_id);
  return new;
end $$;
revoke all on function booking_private.notify_request_changes() from public,anon,authenticated;
create trigger marketing_request_notify_v3_changes after update of status,review_status,pic_id,scheduled_date on public.marketing_requests
for each row execute function booking_private.notify_request_changes();
