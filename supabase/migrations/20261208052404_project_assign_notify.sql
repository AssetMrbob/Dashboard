-- Recovery permintaan 8 Des 2026 (W10). SUDAH DIPASANG DI PRODUKSI (8 Des 2026, persetujuan Owner).
-- Anggota yang ditambahkan ke project, ditunjuk sebagai PIC utama, atau menjadi PIC tugas
-- langsung mendapat notifikasi berisi nama project dan deadline-nya.
-- Hanya mengganti isi notifikasi; hak akses dan aturan project tidak berubah.

-- Tanggal gaya Indonesia: "12 Des 2026".
create or replace function creative_collaboration_private.tgl_id(d date) returns text
language sql immutable set search_path = '' as $$
  select case when d is null then null else
    extract(day from d)::int::text || ' ' ||
    (array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'])[extract(month from d)::int] || ' ' ||
    extract(year from d)::int::text end
$$;
revoke all on function creative_collaboration_private.tgl_id(date) from public, anon, authenticated;

-- Tugas baru / PIC berganti: "Judul tugas · Nama project · deadline 12 Des 2026".
create or replace function creative_collaboration_private.task_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare proj public.projects; due date;
begin
  if new.pic_id is not null and new.pic_id is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.pic_id is distinct from old.pic_id) then
    select * into proj from public.projects where id = new.project_id;
    due := coalesce(new.deadline, proj.deadline);
    insert into public.notifications(user_id, kind, title, body, link)
    values (new.pic_id, 'todo_project', 'Tugas project baru untukmu',
      left(new.title || coalesce(' · ' || proj.title, '')
        || coalesce(' · deadline ' || creative_collaboration_private.tgl_id(due), ' · tanpa deadline'), 300),
      '/preview-dashboard/project-v3?p=' || new.project_id);
  end if;
  return new;
end $$;
revoke all on function creative_collaboration_private.task_notify() from public, anon, authenticated;

-- Deadline tugas berubah: beri tahu PIC (kecuali ia sendiri yang mengubah).
create or replace function creative_collaboration_private.task_deadline_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare proj public.projects;
begin
  if new.pic_id is not null and new.pic_id is not distinct from old.pic_id
     and new.deadline is distinct from old.deadline and new.pic_id is distinct from auth.uid() then
    select * into proj from public.projects where id = new.project_id;
    insert into public.notifications(user_id, kind, title, body, link)
    values (new.pic_id, 'todo_project', 'Deadline tugas berubah',
      left(new.title || coalesce(' · ' || proj.title, '')
        || coalesce(' · deadline ' || creative_collaboration_private.tgl_id(new.deadline), ' · deadline dihapus'), 300),
      '/preview-dashboard/project-v3?p=' || new.project_id);
  end if;
  return new;
end $$;
revoke all on function creative_collaboration_private.task_deadline_notify() from public, anon, authenticated;
drop trigger if exists task_deadline_notify on public.project_tasks;
create trigger task_deadline_notify after update of deadline on public.project_tasks
  for each row execute function creative_collaboration_private.task_deadline_notify();

-- Project dibuat untuk orang lain (PIC utama bukan pembuat): beri tahu PIC utama.
create or replace function creative_collaboration_private.project_owner_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and new.user_id is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.user_id is distinct from old.user_id) then
    insert into public.notifications(user_id, kind, title, body, link)
    values (new.user_id, 'todo_project', 'Kamu jadi PIC project',
      left(new.title || coalesce(' · deadline ' || creative_collaboration_private.tgl_id(new.deadline), ' · tanpa deadline'), 300),
      '/preview-dashboard/project-v3?p=' || new.id);
  end if;
  return new;
end $$;
revoke all on function creative_collaboration_private.project_owner_notify() from public, anon, authenticated;
drop trigger if exists projects_owner_notify on public.projects;
create trigger projects_owner_notify after insert or update of user_id on public.projects
  for each row execute function creative_collaboration_private.project_owner_notify();

-- Ditambahkan ke project: sama seperti sebelumnya, ditambah deadline dan tautan langsung.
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
    values (p_user, 'todo_project', 'Kamu ditambahkan ke project',
      left(proj.title || coalesce(' · deadline ' || creative_collaboration_private.tgl_id(proj.deadline), ' · tanpa deadline'), 300),
      '/preview-dashboard/project-v3?p=' || p_project);
  end if;
end $$;
revoke all on function public.project_add_member(uuid, uuid, text) from public, anon;
grant execute on function public.project_add_member(uuid, uuid, text) to authenticated, service_role;
