-- Rollback 20261208154000_konten_read_referenced: akses gambar kembali hanya mengikuti tim pengunggah.
drop policy if exists konten_read on storage.objects;
create policy konten_read on storage.objects for select
  using (bucket_id = 'konten' and public.storage_konten_can_read(name));
drop function if exists public.storage_konten_referenced(text);
