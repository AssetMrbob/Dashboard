-- Rollback 20261208120000_project_assign_notify: kembali ke isi notifikasi rev005 (tidak menyentuh data).
drop trigger if exists task_deadline_notify on public.project_tasks;
drop trigger if exists projects_owner_notify on public.projects;
drop function if exists creative_collaboration_private.task_deadline_notify();
drop function if exists creative_collaboration_private.project_owner_notify();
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
drop function if exists creative_collaboration_private.tgl_id(date);
