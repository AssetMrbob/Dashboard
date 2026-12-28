-- Foto di komentar & balasan naskah (konten dan iklan). Hanya menambah kolom; komentar lama tidak berubah.
alter table public.script_comments add column if not exists images text[] not null default '{}';
alter table public.ad_script_comments add column if not exists images text[] not null default '{}';

-- Komentar boleh tanpa teks bila ada fotonya.
alter table public.script_comments drop constraint if exists script_comments_body_check;
alter table public.script_comments add constraint script_comments_body_check
  check (length(btrim(body)) <= 5000 and (length(btrim(body)) >= 1 or cardinality(images) >= 1));
alter table public.ad_script_comments drop constraint if exists ad_script_comments_body_check;
alter table public.ad_script_comments add constraint ad_script_comments_body_check
  check (length(btrim(body)) <= 5000 and (length(btrim(body)) >= 1 or cardinality(images) >= 1));

grant insert(images) on public.script_comments, public.ad_script_comments to authenticated;

-- Maksimal 4 foto, dan hanya dari folder unggahan penulis komentar sendiri. Tanpa batas ini orang bisa
-- menempelkan alamat file milik orang lain lalu membacanya lewat storage_konten_referenced.
-- Nama trigger "zz_comment_images" berjalan setelah guard yang mengisi author_id.
create or replace function creative_collaboration_private.comment_images_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.images is null then new.images := '{}'; end if;
  if cardinality(new.images) > 4 then raise exception 'Maksimal 4 foto per komentar'; end if;
  if exists (select 1 from unnest(new.images) i
    where i is null or i !~ ('^storage://konten/' || new.author_id::text || '/[0-9a-f-]{36}\.(jpg|png|webp|gif)$')) then
    raise exception 'Foto komentar tidak valid' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function creative_collaboration_private.comment_images_guard() from public, anon, authenticated;
drop trigger if exists zz_comment_images on public.script_comments;
create trigger zz_comment_images before insert or update of images on public.script_comments
  for each row execute function creative_collaboration_private.comment_images_guard();
drop trigger if exists zz_comment_images on public.ad_script_comments;
create trigger zz_comment_images before insert or update of images on public.ad_script_comments
  for each row execute function creative_collaboration_private.comment_images_guard();

-- Foto terlihat oleh siapa pun yang boleh membaca komentarnya (SECURITY INVOKER: RLS pembaca yang menentukan).
create or replace function public.storage_konten_referenced(p_name text) returns boolean
language sql stable security invoker set search_path = public as $$
  select p_name is not null and length(p_name) > 40 and (
    exists (select 1 from public.projects where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.content_items where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.ad_scripts where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.script_comments where images @> array['storage://konten/' || p_name])
    or exists (select 1 from public.ad_script_comments where images @> array['storage://konten/' || p_name]))
$$;
revoke all on function public.storage_konten_referenced(text) from public, anon;
grant execute on function public.storage_konten_referenced(text) to authenticated;
