-- Jalankan setelah aplikasi dikembalikan. Balasan, catatan, foto, dan ACC per komentar QC ikut hilang; anotasi dan keputusan QC tidak terpengaruh.
create or replace function public.storage_konten_referenced(p_name text) returns boolean
language sql stable security invoker set search_path = public as $$
  select p_name is not null and length(p_name) > 40 and (
    exists (select 1 from public.projects where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.content_items where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.ad_scripts where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.script_comments where images @> array['storage://konten/' || p_name])
    or exists (select 1 from public.ad_script_comments where images @> array['storage://konten/' || p_name]))
$$;
drop table if exists public.qc_comment_acc;
drop table if exists public.qc_comments;
drop function if exists public.qc_can_review(uuid);
drop schema if exists qc_comment_private cascade;
