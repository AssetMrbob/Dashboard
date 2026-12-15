-- Additive candidate. Apply through reviewed migration only after isolated RLS tests.
-- A group is one SQL transaction: a stale/inaccessible row rolls back every change.
create or replace function public.move_content_calendar_group(p_moves jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  wanted integer;
  changed integer;
begin
  if auth.uid() is null or public.my_role() is null or public.is_qa_only() then
    raise exception 'Akses kalender ditolak' using errcode='42501';
  end if;
  if jsonb_typeof(p_moves) is distinct from 'array' then
    raise exception 'Pilihan konten tidak valid' using errcode='22023';
  end if;
  wanted := jsonb_array_length(p_moves);
  if wanted < 1 or wanted > 500 then
    raise exception 'Jumlah konten tidak valid' using errcode='22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_moves) as m(id uuid,before_at timestamptz,after_at timestamptz)
    where m.id is null or m.before_at is null or m.after_at is null
       or not isfinite(m.before_at) or not isfinite(m.after_at)
       or m.before_at = m.after_at
  ) or (select count(distinct m.id) from jsonb_to_recordset(p_moves) as m(id uuid)) <> wanted then
    raise exception 'Data perpindahan tidak valid' using errcode='22023';
  end if;
  update public.content_items as c
    set publish_at = m.after_at
    from jsonb_to_recordset(p_moves) as m(id uuid,before_at timestamptz,after_at timestamptz)
    where c.id=m.id and c.publish_at=m.before_at
      and public.can_access_content(c.platform::text);
  get diagnostics changed = row_count;
  if changed <> wanted then
    raise exception 'Jadwal berubah atau akses tidak tersedia. Muat ulang kalender.' using errcode='40001';
  end if;
  return changed;
end;
$fn$;
revoke all on function public.move_content_calendar_group(jsonb) from public, anon;
grant execute on function public.move_content_calendar_group(jsonb) to authenticated;
