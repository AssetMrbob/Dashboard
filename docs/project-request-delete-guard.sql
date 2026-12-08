-- DRAFT: create a new Supabase migration using the CLI before applying.
-- Do not apply on production until tested. Keeps the original marketing request.
create or replace function public.guard_delete_request_project() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.request_id is not null then
    if auth.uid() is null or not public.can_manage_marketing_requests() then
      raise exception 'Hanya SPV atau Leader Marketing dapat menghapus project request';
    end if;
    if not public.is_super_admin() and old.team_id is distinct from public.my_team_id() then
      raise exception 'Leader Marketing hanya dapat menghapus project request timnya';
    end if;
    if old.status::text <> 'selesai' or not exists (
      select 1 from public.marketing_requests r
      where r.id = old.request_id and r.status = 'selesai'
    ) then
      raise exception 'Project dan request asal harus berstatus Selesai sebelum dihapus';
    end if;
  end if;
  return old;
end $$;
revoke execute on function public.guard_delete_request_project() from public, anon, authenticated;
