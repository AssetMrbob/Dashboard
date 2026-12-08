-- Gambar di dokumen project/naskah terlihat oleh semua yang boleh membuka dokumen itu, siapa pun pengunggahnya.
-- Sebelumnya akses gambar hanya mengikuti tim pengunggah, jadi gambar yang ditempel SPV (tanpa tim) atau anggota
-- divisi lain tidak tampil bagi pemilik project. SECURITY INVOKER: RLS projects/content_items/ad_scripts milik
-- pembaca yang menentukan, jadi file yang tidak dipakai di dokumen yang boleh dibaca tetap tertutup.
create or replace function public.storage_konten_referenced(p_name text) returns boolean
language sql stable security invoker set search_path = public as $$
  select p_name is not null and length(p_name) > 40 and (
    exists (select 1 from public.projects where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.content_items where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.ad_scripts where strpos(content::text, p_name) > 0))
$$;
revoke all on function public.storage_konten_referenced(text) from public, anon;
grant execute on function public.storage_konten_referenced(text) to authenticated;

drop policy if exists konten_read on storage.objects;
create policy konten_read on storage.objects for select to authenticated
  using (bucket_id = 'konten' and (public.storage_konten_can_read(name) or public.storage_konten_referenced(name)));
