-- LOCAL QA CANDIDATE ONLY. Do not run against production. Generate an official migration after review.
-- Existing content platform and team rules intentionally unchanged.
create schema if not exists creative_collaboration_private;
revoke all on schema creative_collaboration_private from public, anon, authenticated;

create table public.team_issues (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id),
 created_by uuid not null default auth.uid() references public.profiles(id),
 pic_id uuid not null references public.profiles(id),
 title text not null check(length(btrim(title)) between 1 and 300),
 category text not null check(category in ('Internal','Eksternal','Platform','Resource','Lainnya')),
 priority text not null default 'Sedang' check(priority in ('Rendah','Sedang','Tinggi','Urgent')),
 status text not null default 'Open' check(status in ('Open','On Progress','On Hold','Solved')),
 description text not null check(length(btrim(description)) between 1 and 5000),
 impact text not null default '' check(length(impact)<=5000),
 solution text not null default '' check(length(solution)<=5000),
 help text not null default '' check(length(help)<=5000),
 response text not null default '' check(length(response)<=5000),
 change_note text not null default '' check(length(change_note)<=1000),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), solved_at timestamptz
);
create table public.team_issue_history (
 id uuid primary key default gen_random_uuid(), issue_id uuid not null references public.team_issues(id) on delete cascade,
 actor_id uuid not null references public.profiles(id), actor_name text not null,
 status text not null, note text not null, created_at timestamptz not null default now()
);
alter table public.team_issues enable row level security;
alter table public.team_issue_history enable row level security;
revoke all on public.team_issues,public.team_issue_history from public,anon,authenticated;
grant select on public.team_issues,public.team_issue_history to authenticated;
grant insert(team_id,pic_id,title,category,priority,description,impact,solution,help) on public.team_issues to authenticated;
grant update(pic_id,title,category,priority,status,description,impact,solution,help,response,change_note) on public.team_issues to authenticated;
create policy issue_read on public.team_issues for select to authenticated using(public.my_role() is not null and (public.can_manage_team(team_id) or pic_id=auth.uid()));
create policy issue_create on public.team_issues for insert to authenticated with check(created_by=auth.uid() and public.can_manage_team(team_id));
create policy issue_update on public.team_issues for update to authenticated using(public.can_manage_team(team_id)) with check(public.can_manage_team(team_id));
create policy issue_history_read on public.team_issue_history for select to authenticated using(exists(select 1 from public.team_issues i where i.id=issue_id));
create index team_issues_team_status on public.team_issues(team_id,status,updated_at desc);
create index team_issues_pic on public.team_issues(pic_id);
create index team_issue_history_issue on public.team_issue_history(issue_id,created_at);
create function creative_collaboration_private.issue_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.can_manage_team(new.team_id) then raise exception 'Akses masalah ditolak' using errcode='42501'; end if;
 if not exists(select 1 from public.profiles p where p.id=new.pic_id and p.active and p.team_id=new.team_id) then raise exception 'PIC harus anggota aktif tim'; end if;
 if tg_op='UPDATE' then
  if new.created_by<>old.created_by or new.team_id<>old.team_id or new.created_at<>old.created_at then raise exception 'Identitas masalah tidak dapat diubah';end if;
  if new.status is distinct from old.status and btrim(new.change_note)='' then raise exception 'Catatan perubahan status wajib diisi';end if;
  new.solved_at:=case when new.status='Solved' then coalesce(old.solved_at,now()) else null end;
 else new.created_by:=auth.uid();new.created_at:=now();new.status:='Open';new.solved_at:=null;end if;
 new.updated_at:=clock_timestamp();return new;
end $$;
create function creative_collaboration_private.issue_event() returns trigger language plpgsql security definer set search_path='' as $$
declare actor text;
begin
 select nickname into actor from public.profiles where id=auth.uid() and active;
 if actor is null then raise exception 'Sesi tidak aktif';end if;
 if tg_op='INSERT' or new.status is distinct from old.status or new.pic_id is distinct from old.pic_id or new.response is distinct from old.response then
  insert into public.team_issue_history(issue_id,actor_id,actor_name,status,note) values(new.id,auth.uid(),actor,new.status,case when tg_op='INSERT' then 'Masalah dicatat' else coalesce(nullif(btrim(new.change_note),''),'PIC atau tanggapan diperbarui') end);
  insert into public.notifications(user_id,kind,title,body,link)
  select distinct p.id,'team_issue','Masalah tim: '||new.title,actor||' memperbarui masalah tim. Status: '||new.status,'/laporan?scope=team'
  from public.profiles p where p.active and p.id<>auth.uid() and (p.id in(new.pic_id,new.created_by) or p.role='super_admin' or (p.role='leader' and p.team_id=new.team_id));
 end if;return new;
end $$;
revoke all on function creative_collaboration_private.issue_guard(),creative_collaboration_private.issue_event() from public,anon,authenticated;
create trigger team_issue_guard before insert or update on public.team_issues for each row execute function creative_collaboration_private.issue_guard();
create trigger team_issue_event after insert or update on public.team_issues for each row execute function creative_collaboration_private.issue_event();

-- Comments and replies are independent rows; no whole-document JSON replacement.
create table public.script_comments (
 id uuid primary key default gen_random_uuid(),
 content_id uuid not null references public.content_items(id) on delete cascade,
 parent_id uuid references public.script_comments(id) on delete cascade,
 author_id uuid not null default auth.uid() references public.profiles(id), author_name text not null default '',
 block_id text check(length(block_id)<=300), quote text not null default '' check(length(quote)<=2000), quote_start integer check(quote_start>=0),
 body text not null check(length(btrim(body)) between 1 and 5000),
 mentions uuid[] not null default '{}'::uuid[] check(cardinality(mentions)<=20),
 resolved boolean not null default false, created_at timestamptz not null default now()
);
alter table public.script_comments enable row level security;
revoke all on public.script_comments from public,anon,authenticated;
grant select on public.script_comments to authenticated;
grant insert(content_id,parent_id,block_id,quote,quote_start,body,mentions) on public.script_comments to authenticated;
grant update(resolved) on public.script_comments to authenticated;
create policy script_comment_read on public.script_comments for select to authenticated using(public.my_role() is not null and exists(select 1 from public.content_items c where c.id=content_id));
create policy script_comment_create on public.script_comments for insert to authenticated with check(author_id=auth.uid() and public.my_role() is not null and exists(select 1 from public.content_items c where c.id=content_id));
create policy script_comment_resolve on public.script_comments for update to authenticated using(parent_id is null and public.my_role() is not null and exists(select 1 from public.content_items c where c.id=content_id and (author_id=auth.uid() or c.created_by=auth.uid() or c.pic_id=auth.uid() or public.can_manage_team(c.team_id)))) with check(parent_id is null and exists(select 1 from public.content_items c where c.id=content_id and (author_id=auth.uid() or c.created_by=auth.uid() or c.pic_id=auth.uid() or public.can_manage_team(c.team_id))));
create index script_comments_document on public.script_comments(content_id,created_at);
create index script_comments_parent on public.script_comments(parent_id);
create function creative_collaboration_private.comment_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare team uuid; actor text;
begin
 select c.team_id into team from public.content_items c where c.id=new.content_id;
 select p.nickname into actor from public.profiles p where p.id=auth.uid() and p.active;
 if actor is null or team is null or not public.is_sosmed_member() then raise exception 'Akses naskah ditolak' using errcode='42501'; end if;
 if tg_op='UPDATE' then return new;end if;
 new.author_id:=auth.uid();new.author_name:=actor;new.created_at:=now();new.resolved:=false;
 if new.parent_id is not null then
  if not exists(select 1 from public.script_comments p where p.id=new.parent_id and p.content_id=new.content_id and p.parent_id is null) then raise exception 'Balasan tidak sesuai naskah';end if;
  new.block_id:=null;new.quote:='';new.quote_start:=null;
 end if;
 if exists(select 1 from unnest(new.mentions) m where not exists(select 1 from public.profiles p where p.id=m and p.active and (p.team_id=team or p.role='super_admin'))) then raise exception 'Mention tidak valid';end if;
 return new;
end $$;
create function creative_collaboration_private.comment_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.notifications(user_id,kind,title,body,link)
 select distinct p.id,'konten','Komentar naskah',new.author_name||' memberi komentar pada '||c.title,'/naskah/'||c.id::text
 from public.content_items c join public.profiles p on p.active and (p.team_id=c.team_id or p.role='super_admin')
 where c.id=new.content_id and p.id<>new.author_id and (p.id=c.created_by or p.id=c.pic_id or p.id=any(new.mentions) or p.id=(select author_id from public.script_comments where id=new.parent_id));
 return new;
end $$;
revoke all on function creative_collaboration_private.comment_guard(),creative_collaboration_private.comment_event() from public,anon,authenticated;
create trigger script_comment_guard before insert or update on public.script_comments for each row execute function creative_collaboration_private.comment_guard();
create trigger script_comment_event after insert on public.script_comments for each row execute function creative_collaboration_private.comment_event();

-- Ad scripts are not organic content_items. No impact on social KPI or publication jobs.
create table public.ad_scripts (
 id uuid primary key default gen_random_uuid(), team_id uuid not null references public.teams(id),
 created_by uuid not null default auth.uid() references public.profiles(id),
 title text not null check(length(btrim(title)) between 1 and 300),
 platform text not null check(platform in ('instagram','tiktok','youtube','other')),
 content jsonb not null default '[]'::jsonb check(jsonb_typeof(content)='array' and octet_length(content::text)<=2000000),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.ad_script_comments (
 id uuid primary key default gen_random_uuid(), script_id uuid not null references public.ad_scripts(id) on delete cascade,
 parent_id uuid references public.ad_script_comments(id) on delete cascade,
 author_id uuid not null default auth.uid() references public.profiles(id), author_name text not null default '',
 block_id text check(length(block_id)<=300), quote text not null default '' check(length(quote)<=2000), quote_start integer check(quote_start>=0),
 mentions uuid[] not null default '{}'::uuid[] check(cardinality(mentions)<=20),
 body text not null check(length(btrim(body)) between 1 and 5000),
 resolved boolean not null default false, created_at timestamptz not null default now()
);
alter table public.ad_scripts enable row level security;
alter table public.ad_script_comments enable row level security;
revoke all on public.ad_scripts, public.ad_script_comments from public, anon, authenticated;
grant select on public.ad_scripts,public.ad_script_comments to authenticated;
grant insert(team_id,title,platform,content),update(title,platform,content) on public.ad_scripts to authenticated;
grant insert(script_id,parent_id,body,block_id,quote,quote_start,mentions),update(resolved) on public.ad_script_comments to authenticated;
create policy ad_read on public.ad_scripts for select to authenticated using(public.my_role() is not null and (public.is_super_admin() or team_id=public.my_team_id()));
create policy ad_create on public.ad_scripts for insert to authenticated with check(created_by=auth.uid() and public.my_role() is not null and (public.is_super_admin() or team_id=public.my_team_id()));
create policy ad_update on public.ad_scripts for update to authenticated using(public.can_access(created_by,team_id)) with check(public.can_access(created_by,team_id));
create policy ad_comment_read on public.ad_script_comments for select to authenticated using(exists(select 1 from public.ad_scripts a where a.id=script_id));
create policy ad_comment_create on public.ad_script_comments for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from public.ad_scripts a where a.id=script_id));
create policy ad_comment_resolve on public.ad_script_comments for update to authenticated using(parent_id is null and exists(select 1 from public.ad_scripts a where a.id=script_id and (author_id=auth.uid() or public.can_access(a.created_by,a.team_id)))) with check(parent_id is null and exists(select 1 from public.ad_scripts a where a.id=script_id and (author_id=auth.uid() or public.can_access(a.created_by,a.team_id))));
create index ad_scripts_team on public.ad_scripts(team_id,updated_at desc);
create index ad_comments_script on public.ad_script_comments(script_id,created_at);
create index ad_comments_parent on public.ad_script_comments(parent_id);
create function creative_collaboration_private.ad_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if public.my_role() is null or not (public.is_super_admin() or new.team_id=public.my_team_id()) then raise exception 'Akses iklan ditolak' using errcode='42501';end if;
 if not exists(select 1 from public.teams t where t.id=new.team_id and t.slug in ('marketing','sosmed')) then raise exception 'Tim tidak valid';end if;
 if tg_op='INSERT' then new.created_by:=auth.uid();new.created_at:=now();
 elsif not public.can_access(old.created_by,old.team_id) then raise exception 'Akses edit ditolak' using errcode='42501';end if;
 new.updated_at:=clock_timestamp();return new;
end $$;
create function creative_collaboration_private.ad_comment_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare doc public.ad_scripts; actor text;
begin
 select * into doc from public.ad_scripts where id=new.script_id;
 select nickname into actor from public.profiles where id=auth.uid() and active;
 if actor is null or doc.id is null or not (public.is_super_admin() or coalesce(doc.team_id=public.my_team_id(),false)) then raise exception 'Akses iklan ditolak' using errcode='42501';end if;
 if tg_op='UPDATE' then
  if old.parent_id is not null or not (old.author_id=auth.uid() or public.can_access(doc.created_by,doc.team_id)) then raise exception 'Akses edit ditolak' using errcode='42501';end if;return new;
 end if;
 if new.parent_id is not null and not exists(select 1 from public.ad_script_comments c where c.id=new.parent_id and c.script_id=new.script_id and c.parent_id is null) then raise exception 'Balasan tidak valid';end if;
 if new.parent_id is not null then new.block_id:=null;new.quote:='';new.quote_start:=null;end if;
 if new.block_id is null then new.quote:='';new.quote_start:=null;
 elsif btrim(new.quote)='' then raise exception 'Kutipan komentar wajib diisi';end if;
 if exists(select 1 from unnest(new.mentions) m where not exists(select 1 from public.profiles p where p.id=m and p.active and (p.team_id=doc.team_id or p.role='super_admin'))) then raise exception 'Mention tidak valid';end if;
 new.author_id:=auth.uid();new.author_name:=actor;new.created_at:=now();new.resolved:=false;return new;
end $$;
create function creative_collaboration_private.ad_comment_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.notifications(user_id,kind,title,body,link)
 select distinct p.id,'konten','Komentar naskah iklan',new.author_name||' memberi komentar pada '||a.title,'/naskah/ads/'||a.id::text
 from public.ad_scripts a join public.profiles p on p.active and (p.team_id=a.team_id or p.role='super_admin')
 where a.id=new.script_id and p.id<>new.author_id and (p.id=a.created_by or p.id=any(new.mentions) or p.id=(select author_id from public.ad_script_comments where id=new.parent_id));return new;
end $$;
revoke all on function creative_collaboration_private.ad_guard(),creative_collaboration_private.ad_comment_guard(),creative_collaboration_private.ad_comment_event() from public,anon,authenticated;
create trigger ad_guard before insert or update on public.ad_scripts for each row execute function creative_collaboration_private.ad_guard();
create trigger ad_comment_guard before insert or update on public.ad_script_comments for each row execute function creative_collaboration_private.ad_comment_guard();
create trigger ad_comment_event after insert on public.ad_script_comments for each row execute function creative_collaboration_private.ad_comment_event();

-- Only a document's authorized readers can list its eligible mention recipients.
create function creative_collaboration_private.ad_people(p_script uuid)
returns table(id uuid,nickname text) language sql stable security definer set search_path='' as $$
 select p.id,p.nickname from public.ad_scripts a
 join public.profiles p on p.active and (p.team_id=a.team_id or p.role='super_admin')
 where a.id=p_script and auth.uid() is not null and public.my_role() is not null
 and (public.is_super_admin() or a.team_id=public.my_team_id())
 order by p.nickname,p.id
$$;
revoke all on function creative_collaboration_private.ad_people(uuid) from public,anon,authenticated;
grant usage on schema creative_collaboration_private to authenticated;
grant execute on function creative_collaboration_private.ad_people(uuid) to authenticated;
create function public.ad_script_people(p_script uuid)
returns table(id uuid,nickname text) language sql stable security invoker set search_path='' as $$
 select * from creative_collaboration_private.ad_people(p_script)
$$;
revoke all on function public.ad_script_people(uuid) from public,anon,authenticated;
grant execute on function public.ad_script_people(uuid) to authenticated;
