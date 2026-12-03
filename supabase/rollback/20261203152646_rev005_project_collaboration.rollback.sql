-- Rollback REV-005/006 (hanya menghapus objek baru; tabel projects & data existing tidak disentuh, kecuali satu policy tambahan).
drop policy if exists projects_read_member on public.projects;
drop trigger if exists a00_task_guard on public.project_tasks;
drop trigger if exists task_notify on public.project_tasks;
drop table if exists public.project_tasks;
drop table if exists public.project_members;
drop function if exists public.project_roster(uuid);
drop function if exists public.project_add_member(uuid, uuid, text);
drop function if exists public.project_remove_member(uuid, uuid);
drop function if exists public.can_view_project(uuid);
drop function if exists public.can_manage_project(uuid);
drop function if exists public.is_project_owner(uuid);
drop function if exists public.is_project_member(uuid);
drop function if exists creative_collaboration_private.task_guard();
drop function if exists creative_collaboration_private.task_notify();
drop function if exists public.project_rosters();
