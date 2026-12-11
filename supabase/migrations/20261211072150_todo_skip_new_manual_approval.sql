-- Owner: QC is the approval workspace; To-do is progress tracking.
-- Do not rewrite historical rows or replace approved/rejected outcomes on unrelated edits.
create function public.todo_skip_new_manual_approval() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.qc_activity_type is not null then return new; end if;
 if new.approval::text='menunggu' then
   if tg_op='INSERT' then
     new.approval:='tidak_perlu';new.approved_by:=null;new.approved_at:=null;
   elsif old.approval::text<>'menunggu' or (new.done and not old.done)
      or new.output_type is distinct from old.output_type then
     new.approval:='tidak_perlu';new.approved_by:=null;new.approved_at:=null;
   end if;
 end if;
 return new;
end $$;
revoke all on function public.todo_skip_new_manual_approval() from public,anon,authenticated;
-- After existing normalization and validation, before AFTER notification triggers.
create trigger zz_todo_skip_new_manual_approval before insert or update on public.todos
for each row execute function public.todo_skip_new_manual_approval();
