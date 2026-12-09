-- Reuse canonical project_tasks and preserve independent project/QC decisions.
begin;
create schema if not exists editor_task_private;
revoke all on schema editor_task_private from public,anon,authenticated;

-- Existing guard still enforces same-project parent, immutable parent and all PIC rules.
-- Only lift its old one-level nesting cap.
do $$declare d text;begin
 d:=pg_get_functiondef('creative_collaboration_private.task_guard()'::regprocedure);
 if strpos(d,' or par.parent_id is not null')=0 then raise exception 'Unexpected task guard';end if;
 execute replace(d,' or par.parent_id is not null','');
end $$;

create or replace function editor_task_private.lock_task_tree() returns trigger
language plpgsql security definer set search_path='' as $$
declare pid uuid; parent uuid; depth int:=1;
begin
 pid:=case when tg_op='DELETE' then old.project_id else new.project_id end;
 -- Serialize all tree edits with the parent. No access grant or system-context spoof.
 perform 1 from public.projects where id=pid for update;
 if tg_op='DELETE' then return old;end if;
 parent:=new.parent_id;
 while parent is not null loop
  depth:=depth+1;
  if depth>12 then raise exception 'Maksimal 12 tingkat tugas';end if;
  select t.parent_id into parent from public.project_tasks t where t.id=parent and t.project_id=pid;
  if not found then raise exception 'Induk tugas tidak valid';end if;
 end loop;
 return new;
end $$;
drop trigger if exists a01_task_tree_lock on public.project_tasks;
create trigger a01_task_tree_lock before insert or update or delete on public.project_tasks for each row execute function editor_task_private.lock_task_tree();

-- Each sibling has equal weight; a parent derives its value recursively.
-- Do not round intermediate levels.
create or replace function editor_task_private.task_value(p_project uuid,p_task uuid) returns numeric
language sql volatile security definer set search_path='' as $$
 select coalesce((select avg(editor_task_private.task_value(p_project,c.id)) from public.project_tasks c where c.project_id=p_project and c.parent_id=p_task),
   (select t.progress::numeric from public.project_tasks t where t.project_id=p_project and t.id=p_task))
$$;
create or replace function editor_task_private.project_value(p_project uuid) returns integer
language sql volatile security definer set search_path='' as $$
 select round(avg(editor_task_private.task_value(p_project,t.id)))::integer from public.project_tasks t where t.project_id=p_project and t.parent_id is null
$$;

-- Existing status normalization remains unchanged for projects without tasks.
-- With tasks, percentage is derived, while status changes remain explicit.
do $$declare d text;begin
 d:=pg_get_functiondef('public.projects_normalize()'::regprocedure);
 if strpos(d,'elsif new.progress is distinct from old.progress then')=0 then raise exception 'Unexpected project normalization';end if;
 execute replace(d,'elsif new.progress is distinct from old.progress then','elsif new.progress is distinct from old.progress and not exists(select 1 from public.project_tasks where project_id=new.id) then');
end $$;
create or replace function editor_task_private.derive_project_progress() returns trigger
language plpgsql security definer set search_path='' as $$
declare v integer;
begin
 v:=editor_task_private.project_value(new.id);
 if v is not null then new.progress:=v;end if;
 return new;
end $$;
drop trigger if exists zz_task_progress on public.projects;
create trigger zz_task_progress before update on public.projects for each row execute function editor_task_private.derive_project_progress();

create or replace function editor_task_private.refresh_project_progress() returns trigger
language plpgsql security definer set search_path='' as $$
declare pid uuid; v integer;
begin
 pid:=case when tg_op='DELETE' then old.project_id else new.project_id end;
 v:=editor_task_private.project_value(pid);
 -- Removing the last task returns to manual mode without resetting existing progress.
 if v is not null then update public.projects set progress=v where id=pid and progress is distinct from v;end if;
 return null;
end $$;
drop trigger if exists task_progress_rollup on public.project_tasks;
create trigger task_progress_rollup after insert or update of progress,status or delete on public.project_tasks for each row execute function editor_task_private.refresh_project_progress();

-- Existing projects with tasks adopt the derived value; no new tasks, no status writes.
update public.projects p set progress=editor_task_private.project_value(p.id)
 where exists(select 1 from public.project_tasks t where t.project_id=p.id and t.parent_id is null)
 and p.progress is distinct from editor_task_private.project_value(p.id);
revoke all on all functions in schema editor_task_private from public,anon,authenticated;
commit;
