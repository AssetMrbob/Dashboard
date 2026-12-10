-- Project documents use the shared block editor but have their own access policy.
create function creative_collaboration_private.project_mention_people(p_project uuid)
returns table(id uuid,nickname text,job_title text,avatar_url text)
language sql stable security definer set search_path='' as $$
 select pr.id,pr.nickname,pr.job_title,pr.avatar_url
 from public.projects p join public.profiles pr on pr.active and (
  pr.role='super_admin' or pr.id=p.user_id
  or (pr.role='leader' and pr.team_id=p.team_id)
  or exists(select 1 from public.project_members m where m.project_id=p.id and m.user_id=pr.id)
 )
 where p.id=p_project and p.request_id is null and public.can_access(p.user_id,p.team_id) and pr.id<>auth.uid()
 order by pr.nickname,pr.id
$$;
revoke all on function creative_collaboration_private.project_mention_people(uuid) from public,anon;
grant execute on function creative_collaboration_private.project_mention_people(uuid) to authenticated;
create function public.project_mention_people(p_project uuid)
returns table(id uuid,nickname text,job_title text,avatar_url text)
language sql stable security invoker set search_path='' as $$
 select * from creative_collaboration_private.project_mention_people(p_project)
$$;
revoke all on function public.project_mention_people(uuid) from public,anon;
grant execute on function public.project_mention_people(uuid) to authenticated;
create function creative_collaboration_private.project_inline_mention_event()
returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sender_name text; prior_content jsonb:='[]'::jsonb;
begin
 if actor is null or public.my_role() is null or new.request_id is not null then return new;end if;
 if tg_op='UPDATE' then
  if new.content is not distinct from old.content then return new;end if;
  prior_content:=old.content;
 end if;
 select nickname into sender_name from public.profiles where id=actor and active;
 if sender_name is null then return new;end if;
 insert into public.notifications(user_id,kind,title,body,link,actor_id)
 select allowed.id,'todo_project','Ditag di project: '||new.title,sender_name||' menandai kamu di dokumen project.','/preview-dashboard/project-v3?p='||new.id::text,actor
 from creative_collaboration_private.project_mention_people(new.id) allowed
 join creative_collaboration_private.inline_mention_ids(new.content) added on added.user_id=allowed.id::text
 where not exists(select 1 from creative_collaboration_private.inline_mention_ids(prior_content) prev where prev.user_id=added.user_id);
 return new;
end $$;
revoke all on function creative_collaboration_private.project_inline_mention_event() from public,anon,authenticated;
create trigger project_inline_mention_event after insert or update of content on public.projects for each row execute function creative_collaboration_private.project_inline_mention_event();
