-- Ryant mengunggah semua iklan milik tim; Khabib hanya relevan untuk Holiday.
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
      or not (
        coalesce(upper(trim(r->>'ADVERTISER')), '') = 'RYANT'
        or (
          coalesce(upper(trim(r->>'ADVERTISER')), '') = 'KHABIB'
          and coalesce(upper(trim(r->>'PRODUK')), '') = 'HOLIDAY'
        )
      )
  ) then raise exception 'Periode atau advertiser baris Creative tidak cocok'; end if;

  insert into public.ads_creative_snapshots(period_start, period_end, row_count, rows, imported_by)
  values (p_start, p_end, v_count, p_rows, auth.uid());

  insert into public.audit_log(actor_id, table_name, row_id, action, new_data)
  values (auth.uid(), 'ads_creative_snapshots', p_start || ':' || p_end, 'INSERT',
    jsonb_build_object('row_count', v_count, 'period_start', p_start, 'period_end', p_end));
  return v_count;
end $$;
