-- Meeting AI: private, additive data model. All writes use the caller's JWT and RLS.
create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  kind text not null default 'general' check (kind in ('general','weekly','monthly','campaign','brainstorm','project','one_on_one','custom')),
  starts_at timestamptz not null default now(),
  duration_seconds integer check (duration_seconds between 0 and 86400),
  organizer_id uuid references public.profiles(id),
  owner_id uuid not null references public.profiles(id),
  team_id uuid references public.teams(id),
  project_id uuid references public.projects(id),
  agenda text not null default '',
  notes text not null default '',
  links text[] not null default '{}',
  transcript text not null default '',
  analysis jsonb,
  actions_seeded boolean not null default false,
  status text not null default 'draft' check (status in ('draft','recorded','ready','archived')),
  process_status text not null default 'idle' check (process_status in ('idle','uploaded','queued','transcribing','transcribed','analyzing','completed','failed')),
  process_error text,
  recording_path text,
  recording_parts jsonb not null default '[]'::jsonb,
  recording_mime text,
  recording_bytes bigint check (recording_bytes between 0 and 4294967296),
  transcript_segments jsonb not null default '[]'::jsonb,
  speaker_map jsonb not null default '{}'::jsonb,
  recording_consent boolean not null default false,
  private boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meeting_audio_path check (recording_path is null or starts_with(recording_path, id::text || '/')),
  constraint meeting_audio_parts check (jsonb_typeof(recording_parts)='array' and jsonb_array_length(recording_parts)<=24)
);
create index meetings_owner_date on public.meetings(owner_id, starts_at desc);
create index meetings_team_date on public.meetings(team_id, starts_at desc) where private = false;
create index meetings_search on public.meetings using gin (to_tsvector('simple', title || ' ' || agenda || ' ' || notes || ' ' || transcript));
create trigger meetings_touch before update on public.meetings for each row execute function public.touch_updated_at();
create or replace function public.meeting_identity_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.owner_id is distinct from old.owner_id or new.team_id is distinct from old.team_id then
    raise exception 'Owner dan tim meeting tidak dapat diubah';
  end if;
  return new;
end $$;
create trigger meeting_identity_guard before update on public.meetings for each row execute function public.meeting_identity_guard();
revoke execute on function public.meeting_identity_guard() from public,anon,authenticated;

create table public.meeting_participants (
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  primary key (meeting_id,user_id)
);
create table public.meeting_actions (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 300),
  description text not null default '',
  pic_id uuid references public.profiles(id),
  deadline date,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  source_reference text,
  review_status text not null default 'draft' check (review_status in ('draft','approved','dismissed')),
  project_task_id uuid unique references public.project_tasks(id) on delete set null,
  todo_id uuid unique references public.todos(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (project_task_id is null or todo_id is null)
);
create index meeting_actions_meeting on public.meeting_actions(meeting_id);
create trigger meeting_actions_touch before update on public.meeting_actions for each row execute function public.touch_updated_at();
create or replace function public.meeting_action_link_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.meeting_id is distinct from old.meeting_id then raise exception 'Sumber meeting tidak dapat diubah'; end if;
  if (new.project_task_id is distinct from old.project_task_id or new.todo_id is distinct from old.todo_id)
     and coalesce(current_setting('app.meeting_conversion',true),'') <> 'on' and pg_trigger_depth() <= 1 then
    raise exception 'Link task hanya dapat dibuat melalui konversi resmi';
  end if;
  return new;
end $$;
create trigger meeting_action_link_guard before update on public.meeting_actions for each row execute function public.meeting_action_link_guard();
revoke execute on function public.meeting_action_link_guard() from public,anon,authenticated;

create table public.meeting_ai_usage (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid references public.meetings(id) on delete set null,
  user_id uuid not null references public.profiles(id),
  provider text not null default 'openai',
  model text not null,
  operation text not null,
  input_tokens integer,
  output_tokens integer,
  audio_seconds integer,
  estimated_usd numeric(12,6),
  success boolean not null,
  error_code text,
  created_at timestamptz not null default now()
);
create index meeting_ai_usage_month on public.meeting_ai_usage(created_at, user_id);

create or replace function public.can_view_meeting(p_meeting uuid) returns boolean
language sql volatile security definer set search_path = '' as $$
  select exists (
    select 1 from public.meetings m
    where m.id = p_meeting and public.my_role() is not null and not public.is_qa_only()
      and (m.owner_id = (select auth.uid())
        or exists (select 1 from public.meeting_participants p where p.meeting_id=m.id and p.user_id=(select auth.uid()))
        or (not m.private and (public.is_super_admin() or (public.my_role()='leader' and m.team_id=public.my_team_id()))))
  )
$$;
create or replace function public.can_edit_meeting(p_meeting uuid) returns boolean
language sql volatile security definer set search_path = '' as $$
  select exists (
    select 1 from public.meetings m where m.id=p_meeting and public.my_role() is not null and not public.is_qa_only()
      and (m.owner_id=(select auth.uid()) or (not m.private and public.can_manage_team(m.team_id)))
  )
$$;
revoke all on function public.can_view_meeting(uuid), public.can_edit_meeting(uuid) from public, anon;
grant execute on function public.can_view_meeting(uuid), public.can_edit_meeting(uuid) to authenticated, service_role;

alter table public.meetings enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.meeting_actions enable row level security;
alter table public.meeting_ai_usage enable row level security;
grant select,insert,update,delete on public.meetings, public.meeting_participants to authenticated;
grant select,delete on public.meeting_actions to authenticated;
grant select on public.meeting_ai_usage to authenticated;
create policy meeting_read on public.meetings for select to authenticated using (not public.is_qa_only() and (owner_id=(select auth.uid()) or public.can_view_meeting(id)));
create policy meeting_insert on public.meetings for insert to authenticated with check (not public.is_qa_only() and owner_id=(select auth.uid()) and (team_id=public.my_team_id() or public.is_super_admin()) and (project_id is null or public.can_view_project(project_id)));
create policy meeting_update on public.meetings for update to authenticated using (public.can_edit_meeting(id)) with check (public.can_edit_meeting(id) and (project_id is null or public.can_view_project(project_id)));
create policy meeting_delete on public.meetings for delete to authenticated using (public.can_edit_meeting(id));
create policy meeting_participants_read on public.meeting_participants for select to authenticated using (public.can_view_meeting(meeting_id));
create policy meeting_participants_write on public.meeting_participants for all to authenticated using (public.can_edit_meeting(meeting_id)) with check (public.can_edit_meeting(meeting_id) and exists (select 1 from public.profiles p where p.id=user_id and p.active and (p.team_id=(select team_id from public.meetings where id=meeting_id) or public.is_super_admin())));
create policy meeting_actions_read on public.meeting_actions for select to authenticated using (public.can_view_meeting(meeting_id));
revoke insert,update on public.meeting_actions from authenticated;
grant insert (meeting_id,title,description,pic_id,deadline,priority,source_reference,review_status) on public.meeting_actions to authenticated;
grant update (title,description,pic_id,deadline,priority,source_reference,review_status) on public.meeting_actions to authenticated;
create policy meeting_actions_write on public.meeting_actions for all to authenticated using (public.can_edit_meeting(meeting_id)) with check (public.can_edit_meeting(meeting_id));
create policy meeting_usage_read on public.meeting_ai_usage for select to authenticated using (user_id=(select auth.uid()) or (meeting_id is not null and public.can_view_meeting(meeting_id)));
-- Usage rows are written by authenticated server requests under the caller JWT, with ownership checked.
revoke insert, update, delete on public.meeting_ai_usage from authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('meeting-audio','meeting-audio',false,26214400,array['audio/webm','audio/mp4','audio/mpeg','audio/wav','audio/x-wav','audio/ogg','audio/flac'])
on conflict (id) do nothing;
create policy meeting_audio_read on storage.objects for select to authenticated using (bucket_id='meeting-audio' and public.can_view_meeting(split_part(name,'/',1)::uuid));
create policy meeting_audio_insert on storage.objects for insert to authenticated with check (bucket_id='meeting-audio' and public.can_edit_meeting(split_part(name,'/',1)::uuid));
create policy meeting_audio_delete on storage.objects for delete to authenticated using (bucket_id='meeting-audio' and public.can_edit_meeting(split_part(name,'/',1)::uuid));

-- Atomic, idempotent conversion. Existing project_tasks remains the source of status.
create or replace function public.meeting_convert_actions(p_meeting uuid, p_action_ids uuid[], p_project uuid default null, p_project_title text default null, p_project_description text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare m public.meetings; a public.meeting_actions; target uuid; requested int; actual int;
begin
  if not public.can_edit_meeting(p_meeting) then raise exception 'Tidak berwenang'; end if;
  select * into m from public.meetings where id=p_meeting for update;
  if not found then raise exception 'Meeting tidak ditemukan'; end if;
  requested := coalesce(array_length(p_action_ids,1),0);
  if requested=0 or requested>50 then raise exception 'Pilih 1–50 action item'; end if;
  select count(*) into actual from public.meeting_actions where meeting_id=p_meeting and id=any(p_action_ids) and project_task_id is null and todo_id is null;
  if actual<>requested then raise exception 'Action item tidak valid atau sudah dikonversi'; end if;
  perform set_config('app.meeting_conversion','on',true);
  if p_project is null then
    if length(btrim(coalesce(p_project_title,''))) not between 1 and 200 then raise exception 'Nama project tidak valid'; end if;
    if m.team_id is distinct from public.my_team_id() and not public.is_super_admin() then raise exception 'Tim meeting tidak sesuai'; end if;
    insert into public.projects(user_id,team_id,title,source,content) values ((select auth.uid()),m.team_id,btrim(p_project_title),'meeting_ai',
      case when btrim(coalesce(p_project_description,''))='' then '[]'::jsonb else jsonb_build_array(jsonb_build_object('type','paragraph','content',jsonb_build_array(jsonb_build_object('type','text','text',left(p_project_description,12000),'styles',jsonb_build_object())))) end) returning id into target;
  else
    if not (public.can_manage_project(p_project) or public.is_project_owner(p_project)) then raise exception 'Tidak berwenang mengubah project'; end if;
    target:=p_project;
  end if;
  for a in select * from public.meeting_actions where meeting_id=p_meeting and id=any(p_action_ids) order by created_at for update loop
    if exists (
      select 1 from public.project_tasks t where t.project_id=target
        and regexp_replace(lower(btrim(t.title)),'[[:space:]]+',' ','g')=regexp_replace(lower(btrim(a.title)),'[[:space:]]+',' ','g')
    ) then raise exception 'Task serupa sudah ada di project. Tinjau duplikasi sebelum konversi'; end if;
    if a.pic_id is not null and not exists (select 1 from public.profiles p where p.id=a.pic_id and p.active) then raise exception 'PIC tidak aktif'; end if;
    if a.pic_id is not null and a.pic_id <> (select user_id from public.projects where id=target) and not exists (select 1 from public.project_members where project_id=target and user_id=a.pic_id) then
      perform public.project_add_member(target,a.pic_id,'anggota');
    end if;
    insert into public.project_tasks(project_id,title,pic_id,deadline)
      values (target,a.title,a.pic_id,a.deadline)
      returning id into a.project_task_id;
    update public.meeting_actions set project_task_id=a.project_task_id,review_status='approved' where id=a.id;
  end loop;
  update public.meetings set project_id=target where id=p_meeting;
  return target;
end $$;
revoke all on function public.meeting_convert_actions(uuid,uuid[],uuid,text,text) from public,anon;
grant execute on function public.meeting_convert_actions(uuid,uuid[],uuid,text,text) to authenticated;

-- Server-only budget reservations serialize concurrent requests for the same month.
create table public.meeting_ai_reservations (
  id uuid primary key default gen_random_uuid(),
  month_start date not null,
  meeting_id uuid references public.meetings(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  estimated_usd numeric(12,6) not null check (estimated_usd >= 0),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index meeting_ai_reservations_month on public.meeting_ai_reservations(month_start) where finished_at is null;
alter table public.meeting_ai_reservations enable row level security;
revoke all on public.meeting_ai_reservations from public,anon,authenticated;
grant all on public.meeting_ai_reservations to service_role;
create or replace function public.meeting_ai_reserve(p_meeting uuid,p_user uuid,p_estimated numeric,p_budget numeric)
returns uuid language plpgsql security invoker set search_path = public as $$
declare month_date date := date_trunc('month', now() at time zone 'UTC')::date; spent numeric; reserve numeric; recent_count integer; result uuid;
begin
  if p_estimated < 0 or p_budget <= 0 then raise exception 'Budget tidak valid'; end if;
  perform pg_advisory_xact_lock(hashtext('meeting-ai-budget'), extract(year from month_date)::integer*100+extract(month from month_date)::integer);
  select count(*) into recent_count from public.meeting_ai_reservations where user_id=p_user and created_at>now()-interval '15 minutes';
  if recent_count>=60 then raise exception 'Batas request AI tercapai. Coba lagi nanti'; end if;
  select coalesce(sum(estimated_usd),0) into spent from public.meeting_ai_usage where created_at >= month_date::timestamptz;
  select coalesce(sum(estimated_usd),0) into reserve from public.meeting_ai_reservations where month_start=month_date and finished_at is null and created_at > now()-interval '10 minutes';
  if p_budget > 0 and spent+reserve+p_estimated>p_budget then raise exception 'Anggaran Meeting AI bulan ini tidak cukup'; end if;
  insert into public.meeting_ai_reservations(month_start,meeting_id,user_id,estimated_usd) values(month_date,p_meeting,p_user,p_estimated) returning id into result;
  return result;
end $$;
revoke all on function public.meeting_ai_reserve(uuid,uuid,numeric,numeric) from public,anon,authenticated;
grant execute on function public.meeting_ai_reserve(uuid,uuid,numeric,numeric) to service_role;

-- Durable queue: authenticated enqueue is transactional; a server worker claims one
-- short unit of work at a time. Scheduling is configured only after staging is isolated.
create table public.meeting_ai_jobs (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  operation text not null check (operation in ('transcribe','analyze')),
  status text not null default 'queued' check (status in ('queued','running','completed','failed')),
  attempts integer not null default 0 check (attempts between 0 and 3),
  next_attempt_at timestamptz not null default now(),
  lease_until timestamptz,
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
alter table public.meeting_ai_usage add column job_id uuid references public.meeting_ai_jobs(id) on delete set null;
create unique index meeting_ai_usage_job on public.meeting_ai_usage(job_id);
create unique index meeting_ai_one_active_job on public.meeting_ai_jobs(meeting_id) where status in ('queued','running');
create index meeting_ai_jobs_ready on public.meeting_ai_jobs(next_attempt_at,created_at) where status in ('queued','running');
alter table public.meeting_ai_jobs enable row level security;
revoke all on public.meeting_ai_jobs from public,anon,authenticated;
grant select on public.meeting_ai_jobs to authenticated;
grant all on public.meeting_ai_jobs to service_role;
create policy meeting_job_read on public.meeting_ai_jobs for select to authenticated using (public.can_view_meeting(meeting_id));

create or replace function public.meeting_ai_enqueue_job(p_meeting uuid,p_operation text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.meetings; existing uuid; created uuid;
begin
  if not public.can_edit_meeting(p_meeting) then raise exception 'Tidak berwenang'; end if;
  if p_operation not in ('transcribe','analyze') then raise exception 'Operasi tidak valid'; end if;
  select * into m from public.meetings where id=p_meeting for update;
  if not found then raise exception 'Meeting tidak ditemukan'; end if;
  select id into existing from public.meeting_ai_jobs where meeting_id=p_meeting and status in ('queued','running');
  if existing is not null then return existing; end if;
  if p_operation='transcribe' and (not m.recording_consent or m.recording_path is null) then raise exception 'Audio dan persetujuan diperlukan'; end if;
  if p_operation='analyze' and length(btrim(m.transcript||m.notes))=0 then raise exception 'Transkrip atau catatan diperlukan'; end if;
  insert into public.meeting_ai_jobs(meeting_id,user_id,operation) values(p_meeting,(select auth.uid()),p_operation) returning id into created;
  update public.meetings set process_status='queued',process_error=null where id=p_meeting;
  return created;
end $$;
revoke all on function public.meeting_ai_enqueue_job(uuid,text) from public,anon;
grant execute on function public.meeting_ai_enqueue_job(uuid,text) to authenticated;

create or replace function public.meeting_ai_claim_job()
returns setof public.meeting_ai_jobs language plpgsql security invoker set search_path = public as $$
begin
  with expired as (
    update public.meeting_ai_jobs set status='failed',error='Worker timeout',updated_at=now()
    where status='running' and lease_until<now() and attempts>=3 returning meeting_id
  ) update public.meetings set process_status='failed',process_error='Worker timeout'
    where id in (select meeting_id from expired);
  return query
  update public.meeting_ai_jobs j set status='running',attempts=j.attempts+1,lease_until=now()+interval '2 minutes',updated_at=now()
  where j.id=(
    select q.id from public.meeting_ai_jobs q
    where (q.status='queued' and q.next_attempt_at<=now()) or (q.status='running' and q.lease_until<now() and q.attempts<3)
    order by q.created_at for update skip locked limit 1
  ) returning j.*;
end $$;
revoke all on function public.meeting_ai_claim_job() from public,anon,authenticated;
grant execute on function public.meeting_ai_claim_job() to service_role;

create or replace function public.meeting_convert_todos(p_meeting uuid, p_action_ids uuid[])
returns integer language plpgsql security definer set search_path = public as $$
declare a public.meeting_actions; pic_team uuid; n int:=0; requested int; actual int;
begin
  if not public.can_edit_meeting(p_meeting) then raise exception 'Tidak berwenang'; end if;
  perform 1 from public.meetings where id=p_meeting for update;
  requested:=coalesce(array_length(p_action_ids,1),0);
  if requested=0 or requested>50 then raise exception 'Pilih 1–50 action item'; end if;
  select count(*) into actual from public.meeting_actions where meeting_id=p_meeting and id=any(p_action_ids) and project_task_id is null and todo_id is null;
  if actual<>requested then raise exception 'Action item tidak valid atau sudah dikonversi'; end if;
  perform set_config('app.meeting_conversion','on',true);
  for a in select * from public.meeting_actions where meeting_id=p_meeting and id=any(p_action_ids) order by created_at for update loop
    if a.pic_id is null then raise exception 'PIC wajib diisi sebelum menjadi To-do'; end if;
    select team_id into pic_team from public.profiles where id=a.pic_id and active;
    if not found or (a.pic_id <> auth.uid() and not public.can_manage_team(pic_team)) then raise exception 'PIC tidak valid atau tidak berwenang'; end if;
    if exists (select 1 from public.todos t where t.user_id=a.pic_id and t.date=public.today_wib()
      and regexp_replace(lower(btrim(t.title)),'[[:space:]]+',' ','g')=regexp_replace(lower(btrim(a.title)),'[[:space:]]+',' ','g'))
    then raise exception 'To-do serupa sudah ada untuk PIC hari ini'; end if;
    insert into public.todos(user_id,team_id,date,title,notes,deadline,category)
      values(a.pic_id,pic_team,public.today_wib(),a.title,a.description,a.deadline,'Meeting AI') returning id into a.todo_id;
    update public.meeting_actions set todo_id=a.todo_id,review_status='approved' where id=a.id;
    n:=n+1;
  end loop;
  return n;
end $$;
revoke all on function public.meeting_convert_todos(uuid,uuid[]) from public,anon;
grant execute on function public.meeting_convert_todos(uuid,uuid[]) to authenticated;

create or replace function public.meeting_search(p_query text, p_limit integer default 30)
returns table(id uuid,title text,kind text,starts_at timestamptz,process_status text,owner_id uuid,team_id uuid,private boolean,updated_at timestamptz) language sql stable security invoker set search_path = public as $$
  select m.id,m.title,m.kind,m.starts_at,m.process_status,m.owner_id,m.team_id,m.private,m.updated_at from public.meetings m
  where length(btrim(p_query)) between 2 and 120 and to_tsvector('simple',m.title||' '||m.agenda||' '||m.notes||' '||m.transcript) @@ plainto_tsquery('simple',p_query)
  order by m.starts_at desc limit least(greatest(p_limit,1),50)
$$;
revoke all on function public.meeting_search(text,integer) from public,anon;
grant execute on function public.meeting_search(text,integer) to authenticated;
