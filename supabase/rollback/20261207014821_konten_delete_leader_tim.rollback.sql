-- Mengembalikan konten_delete ke aturan lama: hanya pengunggah atau super_admin.
drop policy if exists konten_delete on storage.objects;
create policy konten_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'konten'
    and public.my_role() is not null
    and (name like (auth.uid()::text || '/%') or public.is_super_admin())
  );
drop function if exists public.storage_konten_can_manage(text);
