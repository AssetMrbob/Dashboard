-- Phase 6 langkah 2: realisasi KPI per indikator (nilai, bukti, validasi).
-- Hanya MENAMBAH tabel baru; tabel dan data yang sudah ada tidak diubah.

create type public.kpi_status as enum ('draft', 'diajukan', 'valid', 'ditolak');

create table public.kpi_realisasi (
  id             uuid primary key default gen_random_uuid(),
  indicator_id   uuid not null unique references public.kpi_indicators(id) on delete cascade,
  user_id        uuid not null references public.profiles(id) on delete cascade,
  team_id        uuid references public.teams(id),
  nilai          numeric(14,2) not null check (nilai >= 0),
  bukti_url      text check (bukti_url is null or (length(bukti_url) <= 1000 and bukti_url ~* '^https?://[^[:space:]]+$')),
  catatan        text not null default '' check (length(catatan) <= 2000),
  status         public.kpi_status not null default 'draft',
  catatan_validasi text not null default '' check (length(catatan_validasi) <= 2000),
  divalidasi_oleh uuid references public.profiles(id),
  divalidasi_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index kpi_realisasi_user_idx on public.kpi_realisasi(user_id);
create index kpi_realisasi_status_idx on public.kpi_realisasi(team_id, status) where status = 'diajukan';

create trigger kpi_realisasi_touch before update on public.kpi_realisasi
  for each row execute function public.touch_updated_at();
create trigger kpi_realisasi_audit after insert or update or delete on public.kpi_realisasi
  for each row execute function public.audit_trigger();

-- Penjaga: isi user/tim dari indikator; anggota hanya boleh draft/diajukan;
-- validasi hanya oleh leader tim / Bayu dan tidak untuk data sendiri (kecuali Bayu).
create or replace function public.kpi_realisasi_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ind public.kpi_indicators;
  manager boolean;
begin
  select * into ind from public.kpi_indicators where id = new.indicator_id;
  if not found then raise exception 'Indikator tidak ditemukan'; end if;
  new.user_id := ind.user_id;
  new.team_id := ind.team_id;
  if tg_op = 'UPDATE' then
    new.indicator_id := old.indicator_id;
    new.created_at := old.created_at;
  end if;
  if public.is_system_context() then return new; end if;

  manager := public.is_super_admin()
             or (ind.team_id is not null and public.can_manage_team(ind.team_id));

  if tg_op = 'UPDATE' and old.status = 'valid' and not manager then
    raise exception 'Realisasi yang sudah valid tidak bisa diubah';
  end if;

  if new.status in ('valid', 'ditolak') then
    if not manager then raise exception 'Hanya leader tim atau Bayu yang bisa memvalidasi'; end if;
    if ind.user_id = auth.uid() and not public.is_super_admin() then
      raise exception 'Tidak bisa memvalidasi realisasi sendiri';
    end if;
    if tg_op = 'INSERT' or new.status is distinct from old.status then
      new.divalidasi_oleh := auth.uid();
      new.divalidasi_at := now();
    end if;
  else
    if tg_op = 'INSERT' or new.status is distinct from old.status or new.nilai is distinct from old.nilai then
      new.divalidasi_oleh := null;
      new.divalidasi_at := null;
      new.catatan_validasi := '';
    end if;
  end if;
  return new;
end $$;

create trigger a00_guard before insert or update on public.kpi_realisasi
  for each row execute function public.kpi_realisasi_guard();

alter table public.kpi_realisasi enable row level security;
create policy kpi_real_read on public.kpi_realisasi
  for select to authenticated using (public.my_role() is not null and public.can_access(user_id, team_id));
create policy kpi_real_insert on public.kpi_realisasi
  for insert to authenticated
  with check (public.my_role() is not null and exists (
    select 1 from public.kpi_indicators i
     where i.id = indicator_id
       and (i.user_id = auth.uid() or public.is_super_admin()
            or (i.team_id is not null and public.can_manage_team(i.team_id)))));
create policy kpi_real_update on public.kpi_realisasi
  for update to authenticated
  using (public.my_role() is not null and (user_id = auth.uid() or public.is_super_admin()
         or (team_id is not null and public.can_manage_team(team_id))))
  with check (public.my_role() is not null);
create policy kpi_real_delete on public.kpi_realisasi
  for delete to authenticated
  using (public.my_role() is not null and status <> 'valid'
         and (user_id = auth.uid() or public.is_super_admin()
              or (team_id is not null and public.can_manage_team(team_id))));

revoke execute on function public.kpi_realisasi_guard() from public, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function public.kpi_realisasi_guard() from anon';
  end if;
end $$;
