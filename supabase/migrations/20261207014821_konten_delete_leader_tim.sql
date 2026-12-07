-- Leader boleh menghapus berkas bucket "konten" milik anggota timnya (mis. thumbnail yang diunggah staff
-- saat Leader menghapus konten). Pemilik tetap boleh menghapus berkasnya sendiri; super_admin tetap boleh semuanya.
create or replace function public.storage_konten_can_manage(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  owner_txt text := split_part(coalesce(p_name, ''), '/', 1);
  owner_team uuid;
begin
  if auth.uid() is null or public.my_role() is null then
    return false;
  end if;
  if owner_txt !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  select team_id into owner_team from public.profiles where id = owner_txt::uuid;
  if owner_team is null then
    return false;
  end if;
  return public.can_manage_team(owner_team);
end
$function$;

revoke execute on function public.storage_konten_can_manage(text) from public, anon;
grant execute on function public.storage_konten_can_manage(text) to authenticated;

drop policy if exists konten_delete on storage.objects;
create policy konten_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'konten'
    and public.my_role() is not null
    and (
      name like (auth.uid()::text || '/%')
      or public.is_super_admin()
      or public.storage_konten_can_manage(name)
    )
  );
