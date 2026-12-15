-- Disable only dashboard synchronization; preserve all business data and RLS.
begin;
do $fn$
declare r record;
begin
  for r in select n.nspname,c.relname from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where not t.tgisinternal and t.tgname='dashboard_invalidate' and n.nspname='public' loop
    execute format('drop trigger dashboard_invalidate on %I.%I',r.nspname,r.relname);
  end loop;
end;
$fn$;
drop policy if exists dashboard_receive_invalidation on realtime.messages;
drop function if exists dashboard_sync_internal.invalidate();
drop function if exists dashboard_sync_internal.invalidate_user();
drop schema if exists dashboard_sync_internal;
commit;
