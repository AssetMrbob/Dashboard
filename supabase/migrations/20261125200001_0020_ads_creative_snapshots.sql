-- Ekspor tab Creative Marketing Suite: satu snapshot utuh per rentang tanggal.
-- Tidak ada ad ID di CSV, sehingga baris tidak boleh dideduplikasi dari link/nama iklan.
create table if not exists public.ads_creative_snapshots (
  id bigint generated always as identity primary key,
  period_start date not null,
  period_end date not null,
  row_count integer not null check (row_count between 1 and 10000),
  rows jsonb not null check (jsonb_typeof(rows) = 'array'),
  imported_by uuid references public.profiles(id) on delete set null,
  imported_at timestamptz not null default now(),
  check (period_end >= period_start and period_end - period_start <= 366)
);
create index if not exists ads_creative_latest_idx on public.ads_creative_snapshots (period_end desc, imported_at desc);
alter table public.ads_creative_snapshots enable row level security;

-- Tim Marketing dan super admin dapat membaca. Hanya leader Marketing/super admin mengimpor.
drop policy if exists ads_creative_read on public.ads_creative_snapshots;
create policy ads_creative_read on public.ads_creative_snapshots for select to authenticated
  using (
    public.is_super_admin() or
    (public.my_role() is not null and public.my_team_id() = (select id from public.teams where slug = 'marketing'))
  );
revoke insert, update, delete, truncate on public.ads_creative_snapshots from anon, authenticated;

create or replace function public.ingest_ads_creative(
  p_start date, p_end date, p_rows jsonb
) returns integer language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_count integer;
begin
  select id into v_team from public.teams where slug = 'marketing';
  if v_team is null or not (
    public.can_manage_team(v_team)
    or auth.role() = 'service_role'
    or session_user = 'postgres'
  ) then
    raise exception 'Hanya leader Marketing, super admin, atau job database yang dapat mengimpor Creative';
  end if;
  if p_start is null or p_end is null or p_end < p_start or p_end - p_start > 366 then
    raise exception 'Periode Creative tidak valid';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Baris Creative harus berupa array'; end if;
  if octet_length(p_rows::text) > 5000000 then raise exception 'Payload Creative terlalu besar'; end if;
  v_count := jsonb_array_length(p_rows);
  if v_count < 1 or v_count > 10000 then raise exception 'Jumlah iklan harus 1–10000'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_rows) r
    where jsonb_typeof(r) <> 'object'
      or r->>'PERIODE MULAI' is distinct from p_start::text
      or r->>'PERIODE AKHIR' is distinct from p_end::text
      or (
        coalesce(upper(trim(r->>'PRODUK')), '') not in ('HOLIDAY', 'REGULER', '3 BULAN', '2 BULAN', '1 BULAN', '2 MINGGU', 'ROMBONGAN')
        and coalesce(upper(trim(r->>'ADVERTISER')), '') <> 'RYANT'
      )
  ) then raise exception 'Periode atau format baris Creative tidak cocok'; end if;

  -- Setiap pengambilan dicatat; data lama tidak hilang saat Meta merevisi hasil.
  insert into public.ads_creative_snapshots(period_start, period_end, row_count, rows, imported_by)
  values (p_start, p_end, v_count, p_rows, auth.uid());

  insert into public.audit_log(actor_id, table_name, row_id, action, new_data)
  values (auth.uid(), 'ads_creative_snapshots', p_start || ':' || p_end, 'INSERT',
    jsonb_build_object('row_count', v_count, 'period_start', p_start, 'period_end', p_end));
  return v_count;
end $$;

revoke all on function public.ingest_ads_creative(date,date,jsonb) from public, anon;
grant execute on function public.ingest_ads_creative(date,date,jsonb) to authenticated;
grant execute on function public.ingest_ads_creative(date,date,jsonb) to service_role;
