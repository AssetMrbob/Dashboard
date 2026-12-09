-- Candidate: QC reviewer activity, precise notification context, and original submission snapshots.
begin;
alter table public.todos add column if not exists qc_activity_type text check(qc_activity_type in ('naskah','video','desain')), add column if not exists qc_activity_items jsonb;
create unique index if not exists todos_qc_activity_unique on public.todos(user_id,date,qc_activity_type) where qc_activity_type is not null;
alter table public.qc_rounds add column if not exists script_snapshot jsonb;
create schema if not exists qc_activity_private;
revoke all on schema qc_activity_private from public,anon,authenticated;

create or replace function qc_activity_private.script_ref(u text) returns text[]
language sql immutable set search_path='' as $$
 select regexp_match(u,'^https?://creative[.]lkbimrbob[.]com/preview-dashboard/scripts-v3/(ads/)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})([/?#]|$)','i')
$$;
create or replace function qc_activity_private.context_link(qid uuid) returns text
language plpgsql stable security definer set search_path='' as $$
declare u text; m text[];
begin
 select r.file_url into u from public.qc_rounds r where r.item_id=qid order by r.layer desc,r.round_no desc limit 1;
 m:=qc_activity_private.script_ref(u);
 if m is not null then return case when m[1] is not null then '/naskah/ads/' else '/naskah/' end||lower(m[2]);end if;
 return '/qc?item='||qid::text;
end $$;

-- Capture the original document at submission, including first-round ACC.
-- Only same-team, authorized internal documents; existing rounds remain null.
create or replace function qc_activity_private.capture_submission() returns trigger
language plpgsql security definer set search_path='' as $$
declare m text[]; q public.qc_items; d record;
begin
 new.script_snapshot:=null;
 select * into q from public.qc_items where id=new.item_id;
 if not found or q.type::text<>'naskah' or auth.uid() is null or public.my_role() is null then return new;end if;
 m:=qc_activity_private.script_ref(new.file_url);if m is null then return new;end if;
 if m[1] is not null then
  select a.title,a.content,a.team_id into d from public.ad_scripts a where a.id=m[2]::uuid and a.team_id=q.team_id and (public.is_super_admin() or a.team_id=public.my_team_id());
 else
  select a.title,a.content,a.team_id into d from public.content_items a where a.id=m[2]::uuid and a.team_id=q.team_id and public.can_access_content(a.platform::text);
 end if;
 if found then new.script_snapshot:=jsonb_build_object('title',d.title,'content',d.content);end if;
 return new;
end $$;
drop trigger if exists qc_capture_submission on public.qc_rounds;
create trigger qc_capture_submission before insert on public.qc_rounds for each row execute function qc_activity_private.capture_submission();

-- Completed review itself is a To-do, not a production output. One row per
-- reviewer/date/type; latest decision per distinct work. No historical manual edits.
create or replace function qc_activity_private.refresh_day(actor uuid,day_wib date) returns void
language plpgsql security definer set search_path='' as $$
declare typ text; entries jsonb; n int; a int; r int; d int; label text; previous text:=current_setting('app.jalur_sistem',true);
begin
 if actor is null or day_wib is null or not exists(select 1 from public.profiles p where p.id=actor and p.active and p.role in ('leader','super_admin')) then return;end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||':'||day_wib::text,0));
 perform set_config('app.jalur_sistem','on',true);
 foreach typ in array array['naskah','video','desain'] loop
  with latest as (
   select distinct on (q.id) q.id,q.title,x.decision::text decision,x.reviewed_at,x.id rid
   from public.qc_rounds x join public.qc_items q on q.id=x.item_id
   where x.reviewed_by=actor and x.decision is not null and q.type::text=typ
     and x.reviewed_at>=day_wib::timestamp at time zone 'Asia/Jakarta'
     and x.reviewed_at<(day_wib+1)::timestamp at time zone 'Asia/Jakarta'
   order by q.id,x.reviewed_at desc,x.layer desc,x.round_no desc,x.id desc
  )
  select count(*)::int,count(*) filter(where decision='acc')::int,count(*) filter(where decision='revisi')::int,count(*) filter(where decision='ditolak')::int,
    coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'decision',decision,'link',qc_activity_private.context_link(id)) order by reviewed_at,id),'[]'::jsonb)
  into n,a,r,d,entries from latest;
  if n=0 then
   delete from public.todos where user_id=actor and date=day_wib and qc_activity_type=typ;
  else
   label:=case typ when 'desain' then 'Grafis' when 'video' then 'Video' else 'Naskah' end;
   insert into public.todos(user_id,date,title,notes,done,progress,approval,qc_activity_type,qc_activity_items)
   values(actor,day_wib,'QC '||label||' ('||n||') · Dealdone · ACC '||a||' · Perlu revisi '||r||case when d>0 then ' · Ditolak '||d else '' end,'Dicatat otomatis dari keputusan QC.',true,100,'tidak_perlu',typ,entries)
   on conflict(user_id,date,qc_activity_type) where qc_activity_type is not null do update set title=excluded.title,qc_activity_items=excluded.qc_activity_items;
  end if;
 end loop;
 perform set_config('app.jalur_sistem',coalesce(previous,''),true);
end $$;
create or replace function qc_activity_private.log_review() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
  if old.decision is not null then perform qc_activity_private.refresh_day(old.reviewed_by,(old.reviewed_at at time zone 'Asia/Jakarta')::date);end if;
  return old;
 end if;
 if new.decision is not null and new.reviewed_by is not null and new.reviewed_at is not null and (tg_op='INSERT' or new.decision is distinct from old.decision or new.reviewed_at is distinct from old.reviewed_at or new.reviewed_by is distinct from old.reviewed_by) then
  perform qc_activity_private.refresh_day(new.reviewed_by,(new.reviewed_at at time zone 'Asia/Jakarta')::date);
 end if;
 return new;
end $$;
drop trigger if exists qc_log_review on public.qc_rounds;
create trigger qc_log_review after insert or update of decision,reviewed_at,reviewed_by or delete on public.qc_rounds for each row execute function qc_activity_private.log_review();

-- Generated rows cannot be forged or edited through normal CRUD.
create or replace function qc_activity_private.guard_todo() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if pg_trigger_depth()<2 and not public.is_system_context() then
  if tg_op='DELETE' then
   if old.qc_activity_type is not null then raise exception 'To-do QC otomatis hanya mengikuti keputusan QC' using errcode='42501';end if;
  elsif tg_op='INSERT' then
   if new.qc_activity_type is not null or new.qc_activity_items is not null then raise exception 'To-do QC otomatis tidak dapat dibuat manual' using errcode='42501';end if;
  elsif old.qc_activity_type is not null or new.qc_activity_type is not null or new.qc_activity_items is not null then
   raise exception 'To-do QC otomatis hanya mengikuti keputusan QC' using errcode='42501';
  end if;
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
-- Backfill today's already-completed reviews only. Preserve archived daily reports/manual tasks.
do $$declare a record;begin
 for a in select distinct reviewed_by from public.qc_rounds where decision is not null and reviewed_by is not null and (reviewed_at at time zone 'Asia/Jakarta')::date=public.today_wib() loop
  perform qc_activity_private.refresh_day(a.reviewed_by,public.today_wib());
 end loop;
end $$;
drop trigger if exists zz_qc_activity_guard on public.todos;
create trigger zz_qc_activity_guard before insert or update or delete on public.todos for each row execute function qc_activity_private.guard_todo();

-- Preserve the deployed RPC logic and replace only the generic notification link.
do $$
declare f record; definition text; replacement text;
begin
 for f in select p.oid,p.proname from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('qc_submit','qc_resubmit','qc_review','qc_forward') loop
  definition:=pg_get_functiondef(f.oid);
  if strpos(definition,quote_literal('/qc'))=0 then raise exception 'Expected generic QC link in %',f.proname;end if;
  replacement:=case when f.proname='qc_submit' then 'qc_activity_private.context_link(new_id)' else 'qc_activity_private.context_link(it.id)' end;
  execute replace(definition,quote_literal('/qc'),replacement);
 end loop;
end $$;
-- New To-do notifications carry owner, date, and exact task identity.
do $$declare d text;begin
 d:=pg_get_functiondef('public.notify_approval()'::regprocedure);
 if strpos(d,quote_literal('/todo?approval=1'))=0 then raise exception 'Expected approval link';end if;
 execute replace(d,quote_literal('/todo?approval=1'),quote_literal('/todo?approval=1&u=')||' || new.user_id || '||quote_literal('&d=')||' || new.date || '||quote_literal('&task=')||' || new.id');
 d:=pg_get_functiondef('booking_private.notify_todo_events()'::regprocedure);
 if strpos(d,quote_literal('/todo'))=0 then raise exception 'Expected To-do link';end if;
 execute replace(d,quote_literal('/todo'),quote_literal('/todo?u=')||' || new.user_id || '||quote_literal('&d=')||' || new.date || '||quote_literal('&task=')||' || new.id');
end $$;

-- Repair old QC links only if an exact title identifies one candidate visible to the recipient.
with matches as (
 select n.id,min(q.id::text)::uuid qid
 from public.notifications n join public.profiles p on p.id=n.user_id
 join public.qc_items q on q.title=substring(n.title from position(': ' in n.title)+2)
 and q.created_at<=n.created_at
 and (q.creator_id=n.user_id or q.target_leader_id=n.user_id or p.role='super_admin' or (p.role='leader' and p.team_id=q.team_id))
 where left(n.kind,3)='qc_' and n.link='/qc' and position(': ' in n.title)>0
 group by n.id having count(*)=1
) update public.notifications n set link=qc_activity_private.context_link(m.qid) from matches m where n.id=m.id;
revoke all on all functions in schema qc_activity_private from public,anon,authenticated;
commit;
