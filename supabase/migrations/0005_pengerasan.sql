-- =====================================================================
-- Pengerasan keamanan (hasil Supabase security advisor):
--  - search_path tetap untuk fungsi non-definer
--  - role anon tidak boleh memanggil fungsi apa pun di schema public
--  - fungsi trigger tidak bisa dipanggil langsung lewat API
-- Fungsi bantu RLS (can_access, my_role, ...) tetap untuk authenticated
-- karena dipakai oleh policy.
-- =====================================================================

alter function public.today_wib() set search_path = public;
alter function public.touch_updated_at() set search_path = public;
alter function public.daily_report_deadline() set search_path = public;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.prorettype = 'trigger'::regtype as is_trigger
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
  loop
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke execute on function %s from public, anon', f.sig);
    else
      execute format('revoke execute on function %s from public', f.sig);
    end if;
    if f.is_trigger or f.sig::text in (
         'refresh_period_status()', 'ensure_periods()', 'copy_kpi_indicators(uuid,uuid)',
         'send_report_reminders()', 'daily_maintenance()') then
      execute format('revoke execute on function %s from authenticated', f.sig);
    else
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

-- Fungsi baru di public tidak otomatis bisa dipanggil anon.
alter default privileges in schema public revoke execute on functions from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    alter default privileges in schema public revoke execute on functions from anon;
  end if;
end $$;
