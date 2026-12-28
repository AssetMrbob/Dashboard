-- Jalankan hanya setelah aplikasi dikembalikan ke versi tanpa foto komentar. Alamat foto di komentar ikut hilang.
drop trigger if exists zz_comment_images on public.script_comments;
drop trigger if exists zz_comment_images on public.ad_script_comments;
drop function if exists creative_collaboration_private.comment_images_guard();
create or replace function public.storage_konten_referenced(p_name text) returns boolean
language sql stable security invoker set search_path = public as $$
  select p_name is not null and length(p_name) > 40 and (
    exists (select 1 from public.projects where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.content_items where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.ad_scripts where strpos(content::text, p_name) > 0))
$$;
update public.script_comments set body = '(foto)' where btrim(body) = '';
update public.ad_script_comments set body = '(foto)' where btrim(body) = '';
alter table public.script_comments drop constraint script_comments_body_check;
alter table public.script_comments add constraint script_comments_body_check check (length(btrim(body)) between 1 and 5000);
alter table public.ad_script_comments drop constraint ad_script_comments_body_check;
alter table public.ad_script_comments add constraint ad_script_comments_body_check check (length(btrim(body)) between 1 and 5000);
alter table public.script_comments drop column images;
alter table public.ad_script_comments drop column images;
