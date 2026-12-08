-- Rollback 20261208180000_request_docs. Dokumen request ikut terhapus bersama kolomnya bila dijalankan.
create or replace function creative_collaboration_private.ad_comment_event() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
 insert into public.notifications(user_id,kind,title,body,link)
 select distinct p.id,'konten','Komentar naskah iklan',new.author_name||' memberi komentar pada '||a.title,'/naskah/ads/'||a.id::text
 from public.ad_scripts a join public.profiles p on p.active and (p.team_id=a.team_id or p.role='super_admin')
 where a.id=new.script_id and p.id<>new.author_id and (p.id=a.created_by or p.id=any(new.mentions) or p.id=(select author_id from public.ad_script_comments where id=new.parent_id));return new;
end $function$;
revoke insert(pic_id, request_id), update(pic_id) on public.ad_scripts from authenticated;
delete from public.ad_scripts where request_id is not null;
alter table public.ad_scripts drop column if exists request_id;
