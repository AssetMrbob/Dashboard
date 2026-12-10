-- Only list members who can receive a mention under the existing comment guards.
create or replace function creative_collaboration_private.mention_people(p_kind text,p_id uuid)
returns table(id uuid,nickname text,job_title text,avatar_url text)
language sql stable security definer set search_path='' as $$
 select distinct p.id,p.nickname,p.job_title,p.avatar_url
 from (
   select c.team_id from public.content_items c where p_kind='content' and c.id=p_id and public.can_access_content(c.platform::text)
   union all
   select a.team_id from public.ad_scripts a where p_kind='ad' and a.id=p_id and (public.is_super_admin() or a.team_id=public.my_team_id())
 ) d join public.profiles p on p.active and (p.team_id=d.team_id or p.role='super_admin')
 where public.my_role() is not null and auth.uid() is not null and p.id<>auth.uid()
 order by p.nickname,p.id
$$;
revoke all on function creative_collaboration_private.mention_people(text,uuid) from public,anon;
grant usage on schema creative_collaboration_private to authenticated;
grant execute on function creative_collaboration_private.mention_people(text,uuid) to authenticated;
create or replace function public.script_mention_people(p_kind text,p_id uuid)
returns table(id uuid,nickname text,job_title text,avatar_url text)
language sql stable security invoker set search_path='' as $$
 select * from creative_collaboration_private.mention_people(p_kind,p_id)
$$;
revoke all on function public.script_mention_people(text,uuid) from public,anon;
grant execute on function public.script_mention_people(text,uuid) to authenticated;

-- Keep existing owner/PIC/reply notifications; explicitly distinguish tagged recipients.
create or replace function creative_collaboration_private.comment_event()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.notifications(user_id,kind,title,body,link,actor_id)
 select distinct p.id,'konten',
   case when p.id=any(new.mentions) then 'Ditag di naskah: '||c.title else 'Komentar naskah' end,
   case when p.id=any(new.mentions) then left(new.body,500) else new.author_name||' memberi komentar pada '||c.title end,
   '/naskah/'||c.id::text,new.author_id
 from public.content_items c join public.profiles p on p.active and (p.team_id=c.team_id or p.role='super_admin')
 where c.id=new.content_id and p.id<>new.author_id and (p.id=c.created_by or p.id=c.pic_id or p.id=any(new.mentions) or p.id=(select author_id from public.script_comments where id=new.parent_id));
 return new;
end $$;
create or replace function creative_collaboration_private.ad_comment_event()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.notifications(user_id,kind,title,body,link,actor_id)
 select distinct p.id,
   case when a.request_id is not null then 'request' else 'konten' end,
   case when p.id=any(new.mentions) then 'Ditag di naskah: '||a.title when a.request_id is not null then 'Komentar dokumen request' else 'Komentar naskah iklan' end,
   case when p.id=any(new.mentions) then left(new.body,500) else new.author_name||' memberi komentar pada '||a.title end,
   case when a.request_id is not null then case when p.id=any(new.mentions) then '/request/'||a.request_id::text else '/request?r='||a.request_id::text end else '/naskah/ads/'||a.id::text end,new.author_id
 from public.ad_scripts a join public.profiles p on p.active and (p.team_id=a.team_id or p.role='super_admin')
 where a.id=new.script_id and p.id<>new.author_id and (p.id=a.created_by or p.id=any(new.mentions) or p.id=(select author_id from public.ad_script_comments where id=new.parent_id));
 return new;
end $$;
