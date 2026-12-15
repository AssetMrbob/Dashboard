-- Candidate only; apply to test/staging and generate tracked migration before release.
-- Existing project RLS governs this column. No new table, no change to requests or KPI.
alter table public.projects add column if not exists technical_outputs jsonb;
grant select (technical_outputs), insert (technical_outputs), update (technical_outputs) on public.projects to authenticated;

create or replace function public.project_technical_outputs_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare o jsonb; old_o jsonb; i integer := 0; checked boolean;
begin
  if new.request_id is not null then
    if new.technical_outputs is not null then raise exception 'Gunakan alur Request existing'; end if;
    return new;
  end if;
  if new.technical_outputs is null then
    if tg_op = 'UPDATE' and old.technical_outputs is not null then raise exception 'Spesifikasi teknis tidak boleh dihapus seluruhnya'; end if;
    return new;
  end if;
  if jsonb_typeof(new.technical_outputs) is distinct from 'array' then raise exception 'Output tidak valid'; end if;
  if jsonb_array_length(new.technical_outputs) not between 1 and 20 then raise exception 'Jumlah output tidak valid'; end if;
  if new.deadline is null then raise exception 'Deadline wajib untuk project teknis'; end if;
  for o in select value from jsonb_array_elements(new.technical_outputs) loop
    if jsonb_typeof(o) is distinct from 'object' or coalesce(o->>'preset','') not in ('print','feed','story','square','cover','thumbnail','digital','reels','youtube','video')
       or coalesce(o->>'label','') = '' or coalesce(o->>'format','') = ''
       or jsonb_typeof(o->'width') is distinct from 'number' or jsonb_typeof(o->'height') is distinct from 'number'
       or jsonb_typeof(o->'qc') is distinct from 'array' then raise exception 'Spesifikasi output tidak valid'; end if;
    if (o->>'width')::numeric <= 0 or (o->>'height')::numeric <= 0 then raise exception 'Ukuran wajib positif'; end if;
    if (o->>'preset' = 'print' and (coalesce(o->>'unit','') not in ('mm','cm','m') or coalesce(o->>'color','') <> 'CMYK' or o->>'format' <> 'PDF Print'))
       or (o->>'preset' <> 'print' and coalesce(o->>'unit','') <> 'px') then raise exception 'Satuan atau format output tidak valid'; end if;
    if jsonb_array_length(o->'qc') <> 4 or exists(select 1 from jsonb_array_elements(o->'qc') q(v) where jsonb_typeof(q.v) <> 'boolean') then raise exception 'Checklist QC tidak valid'; end if;
    checked := not exists(select 1 from jsonb_array_elements(o->'qc') q(v) where q.v <> 'true'::jsonb);
    if (new.status::text = 'selesai' or new.approval::text = 'disetujui') and not checked then raise exception 'Selesaikan Technical QC terlebih dahulu'; end if;
    -- Changed technical specifications cannot retain previous checks.
    if tg_op = 'UPDATE' then
      old_o := old.technical_outputs->i;
      if (old_o - 'qc') is distinct from (o - 'qc') and exists(select 1 from jsonb_array_elements(o->'qc') q(v) where q.v = 'true'::jsonb) then raise exception 'Ulangi QC setelah spesifikasi berubah'; end if;
    elsif exists(select 1 from jsonb_array_elements(o->'qc') q(v) where q.v = 'true'::jsonb) then raise exception 'QC dilakukan setelah project dibuat'; end if;
    i := i + 1;
  end loop;
  return new;
end;
$$;
revoke execute on function public.project_technical_outputs_guard() from public, anon, authenticated;
drop trigger if exists z_project_technical_outputs_guard on public.projects;
create trigger z_project_technical_outputs_guard before insert or update on public.projects for each row execute function public.project_technical_outputs_guard();
