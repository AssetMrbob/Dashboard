-- REV-005/006: project lintas divisi (multi-PIC) + tugas mingguan/subtugas. Aditif: tidak mengubah kolom, KPI, atau baris projects yang ada.
create schema if not exists creative_collaboration_private;

create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'anggota' check (member_role in ('anggota','pengelola')),
  added_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_members_user on public.project_members(user_id);

create table public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  parent_id uuid references public.project_tasks(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 300),
  pic_id uuid references public.profiles(id) on delete set null,
  deadline date,
  week_start date,
  status public.project_status not null default 'belum_mulai',
  progress integer not null default 0 check (progress between 0 and 100),
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index project_tasks_project on public.project_tasks(project_id, sort_order, created_at);
create index project_tasks_pic on public.project_tasks(pic_id, status);
create index project_tasks_parent on public.project_tasks(parent_id);

alter table public.project_members enable row level security;
alter table public.project_tasks enable row level security;
revoke all on public.project_members, public.project_tasks from public, anon, authenticated;
grant select on public.project_members to authenticated;
grant select, delete on public.project_tasks to authenticated;
grant insert (project_id, parent_id, title, pic_id, deadline, week_start, status, progress, sort_order) on public.project_tasks to authenticated;
grant update (title, pic_id, deadline, week_start, status, progress, sort_order) on public.project_tasks to authenticated;
grant select, insert, update, delete on public.project_members, public.project_tasks to service_role;

-- Helper RLS (SECURITY DEFINER agar tidak rekursif).
create or replace function public.is_project_member(p_project uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public.my_role() is not null
    and exists (select 1 from public.project_members m where m.project_id = p_project and m.user_id = auth.uid())
$$;
create or replace function public.is_project_owner(p_project uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public.my_role() is not null
    and exists (select 1 from public.projects p where p.id = p_project and p.user_id = auth.uid())
$$;
create or replace function public.can_manage_project(p_project uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.uid() is not null and public.my_role() is not null and exists (
    select 1 from public.projects p where p.id = p_project and (
      public.is_super_admin()
      or (public.my_role() = 'leader' and (
        p.team_id = public.my_team_id()
        or exists (select 1 from public.project_members m where m.project_id = p.id and m.user_id = auth.uid() and m.member_role = 'pengelola')
      ))
    )), false)
$$;
create or replace function public.can_view_project(p_project uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.uid() is not null and public.my_role() is not null and exists (
    select 1 from public.projects p where p.id = p_project and (public.can_access(p.user_id, p.team_id) or public.is_project_member(p.id))), false)
$$;
revoke all on function public.is_project_member(uuid), public.is_project_owner(uuid), public.can_manage_project(uuid), public.can_view_project(uuid) from public, anon;
grant execute on function public.is_project_member(uuid), public.is_project_owner(uuid), public.can_manage_project(uuid), public.can_view_project(uuid) to authenticated, service_role;

-- Anggota project (kolaborator) dapat MELIHAT project-nya saja; tidak membuka data tim lain.
create policy projects_read_member on public.projects for select to authenticated using (public.is_project_member(id));
create policy project_members_read on public.project_members for select to authenticated using (public.can_view_project(project_id));
create policy project_tasks_read on public.project_tasks for select to authenticated using (public.can_view_project(project_id));
create policy project_tasks_insert on public.project_tasks for insert to authenticated
  with check (public.can_manage_project(project_id) or public.is_project_owner(project_id));
create policy project_tasks_update on public.project_tasks for update to authenticated
  using (public.can_manage_project(project_id) or pic_id = auth.uid())
  with check (public.can_manage_project(project_id) or pic_id = auth.uid() or public.is_project_owner(project_id));
create policy project_tasks_delete on public.project_tasks for delete to authenticated
  using (public.can_manage_project(project_id) or (public.is_project_owner(project_id) and pic_id = auth.uid()));

-- Roster project: nama anggota lintas tim hanya untuk yang berhak melihat project (profiles_read dibatasi per tim).
create or replace function public.project_roster(p_project uuid)
returns table (user_id uuid, nickname text, team_id uuid, team_name text, member_role text)
language sql stable security definer set search_path = public as $$
  select u.id, u.nickname, u.team_id, t.name, r.member_role
  from (
    select p.user_id as uid, 'pemilik'::text as member_role from public.projects p where p.id = p_project
    union all
    select m.user_id, m.member_role from public.project_members m where m.project_id = p_project
  ) r
  join public.profiles u on u.id = r.uid
  left join public.teams t on t.id = u.team_id
  where public.can_view_project(p_project)
$$;
revoke all on function public.project_roster(uuid) from public, anon;
grant execute on function public.project_roster(uuid) to authenticated, service_role;

create or replace function public.project_add_member(p_project uuid, p_user uuid, p_role text default 'anggota') returns void
language plpgsql security definer set search_path = public as $$
declare prof public.profiles; proj public.projects;
begin
  if auth.uid() is null or public.my_role() is null then raise exception 'Tidak diizinkan'; end if;
  select * into proj from public.projects where id = p_project;
  if not found or not public.can_manage_project(p_project) then
    raise exception 'Hanya Leader/SPV pengelola project yang dapat mengatur anggota';
  end if;
  if p_role not in ('anggota','pengelola') then raise exception 'Peran anggota tidak valid'; end if;
  select * into prof from public.profiles where id = p_user and active;
  if not found then raise exception 'Anggota tidak ditemukan atau nonaktif'; end if;
  if p_role = 'pengelola' and not (public.is_super_admin() and prof.role = 'leader') then
    raise exception 'Pengelola hanya berupa Leader dan ditetapkan SPV';
  end if;
  if not public.is_super_admin() and not public.can_manage_team(prof.team_id) then
    raise exception 'Leader hanya dapat menambahkan anggota timnya sendiri; hubungi SPV untuk lintas divisi';
  end if;
  if p_user = proj.user_id then return; end if;
  insert into public.project_members(project_id, user_id, member_role, added_by)
  values (p_project, p_user, p_role, auth.uid())
  on conflict (project_id, user_id) do update set member_role = excluded.member_role
    where public.is_super_admin();
  if p_user <> auth.uid() then
    insert into public.notifications(user_id, kind, title, body, link)
    values (p_user, 'todo_project', 'Kamu ditambahkan ke project', left(proj.title, 300), '/preview-dashboard/todo-v3');
  end if;
end $$;

create or replace function public.project_remove_member(p_project uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare prof public.profiles;
begin
  if auth.uid() is null or public.my_role() is null or not public.can_manage_project(p_project) then
    raise exception 'Hanya Leader/SPV pengelola project yang dapat mengatur anggota';
  end if;
  select * into prof from public.profiles where id = p_user;
  if not public.is_super_admin() and not (p_user = auth.uid() or public.can_manage_team(prof.team_id)) then
    raise exception 'Leader hanya dapat melepas anggota timnya sendiri';
  end if;
  delete from public.project_members where project_id = p_project and user_id = p_user;
  update public.project_tasks set pic_id = null where project_id = p_project and pic_id = p_user;
end $$;
revoke all on function public.project_add_member(uuid, uuid, text), public.project_remove_member(uuid, uuid) from public, anon;
grant execute on function public.project_add_member(uuid, uuid, text), public.project_remove_member(uuid, uuid) to authenticated, service_role;

create or replace function creative_collaboration_private.task_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare proj public.projects; par public.project_tasks; picp public.profiles; mgr boolean; own boolean; sysctx boolean;
begin
  select * into proj from public.projects where id = new.project_id;
  if not found then raise exception 'Project tidak ditemukan'; end if;
  sysctx := public.is_system_context();
  if not sysctx then
    if auth.uid() is null or public.my_role() is null then raise exception 'Tidak diizinkan'; end if;
    mgr := public.can_manage_project(new.project_id);
    own := proj.user_id = auth.uid();
    if tg_op = 'INSERT' then
      if not (mgr or own) then raise exception 'Anda tidak dapat menambah tugas di project ini'; end if;
      if not mgr and new.pic_id is distinct from auth.uid() then
        raise exception 'Staff hanya dapat membuat tugas untuk dirinya sendiri';
      end if;
    else
      if not mgr then
        if old.pic_id is distinct from auth.uid() then raise exception 'Anda tidak dapat mengubah tugas ini'; end if;
        if new.pic_id is distinct from old.pic_id then raise exception 'Staff tidak dapat menugaskan ke orang lain'; end if;
        if not own and (new.title is distinct from old.title or new.deadline is distinct from old.deadline
           or new.week_start is distinct from old.week_start or new.sort_order is distinct from old.sort_order) then
          raise exception 'Anggota hanya dapat mengubah status dan progres tugasnya';
        end if;
      end if;
    end if;
  end if;
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by); new.created_at := now();
  else
    new.project_id := old.project_id; new.parent_id := old.parent_id;
    new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  if new.parent_id is not null then
    select * into par from public.project_tasks where id = new.parent_id;
    if not found or par.project_id <> new.project_id or par.parent_id is not null then
      raise exception 'Subtugas harus berada di bawah tugas utama pada project yang sama';
    end if;
  end if;
  if new.pic_id is not null and (tg_op = 'INSERT' or new.pic_id is distinct from old.pic_id) then
    select * into picp from public.profiles where id = new.pic_id and active;
    if not found then raise exception 'PIC tidak ditemukan atau nonaktif'; end if;
    if new.pic_id <> proj.user_id and not exists (select 1 from public.project_members m where m.project_id = new.project_id and m.user_id = new.pic_id) then
      raise exception 'PIC harus anggota project';
    end if;
    if not sysctx and not public.is_super_admin() and new.pic_id <> auth.uid() and not public.can_manage_team(picp.team_id) then
      raise exception 'Leader hanya dapat menugaskan anggota timnya sendiri';
    end if;
  end if;
  if new.deadline is not null and new.week_start is null then
    new.week_start := date_trunc('week', new.deadline)::date;
  end if;
  if tg_op = 'INSERT' then
    if new.status = 'selesai' or new.progress = 100 then new.status := 'selesai'; new.progress := 100;
    elsif new.progress > 0 then new.status := 'berjalan'; end if;
  elsif new.status is distinct from old.status then
    if new.status = 'selesai' then new.progress := 100;
    elsif new.status = 'belum_mulai' then new.progress := 0;
    elsif new.progress = 100 then new.progress := 90; end if;
  elsif new.progress is distinct from old.progress then
    if new.progress = 100 then new.status := 'selesai';
    elsif new.progress > 0 then new.status := 'berjalan';
    else new.status := 'belum_mulai'; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create or replace function creative_collaboration_private.task_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.pic_id is not null and new.pic_id is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.pic_id is distinct from old.pic_id) then
    insert into public.notifications(user_id, kind, title, body, link)
    values (new.pic_id, 'todo_project', 'Tugas project baru untukmu', left(new.title, 300), '/preview-dashboard/todo-v3');
  end if;
  return new;
end $$;
revoke all on function creative_collaboration_private.task_guard(), creative_collaboration_private.task_notify() from public, anon, authenticated;
create trigger a00_task_guard before insert or update on public.project_tasks for each row execute function creative_collaboration_private.task_guard();
create trigger task_notify after insert or update of pic_id on public.project_tasks for each row execute function creative_collaboration_private.task_notify();
