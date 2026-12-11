-- Read-only metadata for existing shared-script links in authorized team to-dos.
-- Never returns share tokens, script text, or unrelated records.
begin;
create schema if not exists absen_summary_private;
revoke all on schema absen_summary_private from public, anon, authenticated;
grant usage on schema absen_summary_private to authenticated;
create or replace function absen_summary_private.todo_script_metadata(p_todo_ids uuid[])
returns table(todo_id uuid, script_kind text, platform text, format text)
language sql stable security definer set search_path = ''
as $$
  select t.id, s.script_kind, coalesce(c.platform::text, a.platform), c.format::text
  from public.todos t
  join public.script_shares s
    on s.token = substring(t.work_url from '^https?://[^/?#]+/naskah-bersama/([0-9a-f]{64})(?:[/?#]|$)')
    and s.revoked_at is null
  left join public.content_items c on s.script_kind = 'content' and c.id = s.script_id
  left join public.ad_scripts a on s.script_kind = 'ad' and a.id = s.script_id
  where auth.uid() is not null
    and public.my_role() in ('leader', 'super_admin')
    and not public.is_qa_only()
    and cardinality(p_todo_ids) <= 500
    and t.id = any(p_todo_ids)
    and public.can_access(t.user_id, t.team_id)
    and (c.id is not null or a.id is not null);
$$;
revoke all on function absen_summary_private.todo_script_metadata(uuid[]) from public, anon, authenticated;
grant execute on function absen_summary_private.todo_script_metadata(uuid[]) to authenticated;
create or replace function public.absen_todo_script_metadata(p_todo_ids uuid[])
returns table(todo_id uuid, script_kind text, platform text, format text)
language sql stable security invoker set search_path = ''
as $$ select * from absen_summary_private.todo_script_metadata(p_todo_ids); $$;
revoke all on function public.absen_todo_script_metadata(uuid[]) from public, anon, authenticated;
grant execute on function public.absen_todo_script_metadata(uuid[]) to authenticated;
commit;
