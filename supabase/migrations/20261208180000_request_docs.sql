-- Dokumen Request (keputusan Owner 8 Des 2026): setiap request Marketing punya dokumen tulis dengan editor,
-- komentar, dan QC yang sama persis dengan naskah. Memakai mesin dokumen yang sama (tabel ad_scripts,
-- ad_script_comments, guard, QC) tetapi ditandai request_id, dan TIDAK tampil sebagai naskah iklan.
alter table public.ad_scripts add column if not exists request_id uuid unique references public.marketing_requests(id) on delete cascade;
create index if not exists ad_scripts_request on public.ad_scripts(request_id) where request_id is not null;

-- Kolom PIC (20261208170000) dan request_id boleh diisi dari aplikasi.
grant insert(pic_id, request_id), update(pic_id) on public.ad_scripts to authenticated;

-- Notifikasi komentar: dokumen request menuju halaman request, bukan naskah iklan.
create or replace function creative_collaboration_private.ad_comment_event() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
 insert into public.notifications(user_id,kind,title,body,link)
 select distinct p.id,
   case when a.request_id is not null then 'request' else 'konten' end,
   case when a.request_id is not null then 'Komentar dokumen request' else 'Komentar naskah iklan' end,
   new.author_name||' memberi komentar pada '||a.title,
   case when a.request_id is not null then '/request?r='||a.request_id::text else '/naskah/ads/'||a.id::text end
 from public.ad_scripts a join public.profiles p on p.active and (p.team_id=a.team_id or p.role='super_admin')
 where a.id=new.script_id and p.id<>new.author_id and (p.id=a.created_by or p.id=any(new.mentions) or p.id=(select author_id from public.ad_script_comments where id=new.parent_id));
 return new;
end $function$;
