set local lock_timeout='2s';
set local statement_timeout='20s';
-- Tested with rollback-only trigger and RLS checks before production application.
-- Signals carry a fixed scope only; never record ID, row contents, user, team, or operation.
-- Private meetings, personal notifications and AI/admin activity use per-user channels.
create schema if not exists dashboard_sync_internal;
revoke all on schema dashboard_sync_internal from public, anon, authenticated;

create or replace function dashboard_sync_internal.invalidate()
returns trigger language plpgsql security definer set search_path = '' as $fn$
declare scope text := TG_ARGV[0];
begin
  if current_setting('mrbob.sync_' || scope, true) = 'sent' then return null; end if;
  perform realtime.send(jsonb_build_object('scope', scope), 'invalidate', 'dashboard:invalidate', true);
  perform set_config('mrbob.sync_' || scope, 'sent', true);
  return null;
exception when others then
  raise warning 'dashboard invalidation unavailable: %', SQLSTATE;
  return null;
end;
$fn$;
revoke all on function dashboard_sync_internal.invalidate() from public, anon, authenticated;

create policy dashboard_receive_invalidation on realtime.messages for select to authenticated
using (extension = 'broadcast' and topic = realtime.topic() and public.my_role() is not null and
  (realtime.topic() = 'dashboard:invalidate' or realtime.topic() = 'dashboard:user:' || (select auth.uid())::text)
);

-- Do not signal private meeting / AI activity or notifications on the shared topic.
create or replace function dashboard_sync_internal.invalidate_user()
returns trigger language plpgsql security definer set search_path = '' as $fn$
declare
  scope text := TG_ARGV[0];
  before_row jsonb := case when TG_OP = 'INSERT' then '{}'::jsonb else to_jsonb(OLD) end;
  after_row jsonb := case when TG_OP = 'DELETE' then '{}'::jsonb else to_jsonb(NEW) end;
  recipient uuid;
  setting_key text;
begin
  for recipient in
    with changes as (select before_row as row_data union all select after_row),
    meeting_ids as (
      select nullif(case when TG_TABLE_NAME = 'meetings' then row_data->>'id' else row_data->>'meeting_id' end, '')::uuid as id
      from changes where scope = 'meetings' or (TG_TABLE_NAME = 'ai_usage_events' and row_data->>'feature' = 'meeting_ai')
    ), meeting_rows as (
      select m.id, m.owner_id, m.team_id, m.private from public.meetings m join meeting_ids i on i.id = m.id
      union
      select (row_data->>'id')::uuid, (row_data->>'owner_id')::uuid, (row_data->>'team_id')::uuid, (row_data->>'private')::boolean
      from changes where TG_TABLE_NAME = 'meetings' and row_data ? 'id'
    )
    select distinct p.id from public.profiles p where p.active and (
      (scope = 'notifications' and p.id in (select (row_data->>'user_id')::uuid from changes))
      or (scope = 'admin' and not coalesce(p.qa_only,false) and p.role::text = 'super_admin')
      or (TG_TABLE_NAME = 'ai_usage_events' and p.id in (select (row_data->>'user_id')::uuid from changes))
      or (not coalesce(p.qa_only,false) and (
        exists (select 1 from meeting_rows m where p.id = m.owner_id or
          (not m.private and (p.role::text = 'super_admin' or (p.role::text = 'leader' and p.team_id = m.team_id))) or
          exists (select 1 from public.meeting_participants mp where mp.meeting_id=m.id and mp.user_id=p.id))
        or (TG_TABLE_NAME = 'meeting_participants' and p.id in (select (row_data->>'user_id')::uuid from changes))
      ))
    )
  loop
    setting_key := 'mrbob.sync_' || scope || '_' || replace(recipient::text,'-','');
    if current_setting(setting_key,true) is distinct from 'sent' then
      perform realtime.send(jsonb_build_object('scope',scope),'invalidate','dashboard:user:' || recipient::text,true);
      perform set_config(setting_key,'sent',true);
    end if;
  end loop;
  return null;
exception when others then
  raise warning 'dashboard user invalidation unavailable: %', SQLSTATE;
  return null;
end;
$fn$;
revoke all on function dashboard_sync_internal.invalidate_user() from public, anon, authenticated;

create trigger dashboard_invalidate after insert or update or delete on public.content_items
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.script_comments
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.ad_scripts
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.ad_script_comments
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.qc_items
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.qc_rounds
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.qc_design_bundles
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.qc_design_bundle_assets
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.qc_design_versions
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.content_option_settings
for each row execute function dashboard_sync_internal.invalidate('workflow');
create trigger dashboard_invalidate after insert or update or delete on public.todos
for each row execute function dashboard_sync_internal.invalidate('work');
create trigger dashboard_invalidate after insert or update or delete on public.todo_categories
for each row execute function dashboard_sync_internal.invalidate('work');
create trigger dashboard_invalidate after insert or update or delete on public.output_types
for each row execute function dashboard_sync_internal.invalidate('work');
create trigger dashboard_invalidate after insert or update or delete on public.projects
for each row execute function dashboard_sync_internal.invalidate('work');
create trigger dashboard_invalidate after insert or update or delete on public.project_members
for each row execute function dashboard_sync_internal.invalidate('work');
create trigger dashboard_invalidate after insert or update or delete on public.project_tasks
for each row execute function dashboard_sync_internal.invalidate('work');
create trigger dashboard_invalidate after insert or update or delete on public.marketing_requests
for each row execute function dashboard_sync_internal.invalidate('work');
create trigger dashboard_invalidate after insert or update or delete on public.marketing_calendar_plans
for each row execute function dashboard_sync_internal.invalidate('work');
create trigger dashboard_invalidate after insert or update or delete on public.daily_reports
for each row execute function dashboard_sync_internal.invalidate('report');
create trigger dashboard_invalidate after insert or update or delete on public.member_absences
for each row execute function dashboard_sync_internal.invalidate('report');
create trigger dashboard_invalidate after insert or update or delete on public.team_issues
for each row execute function dashboard_sync_internal.invalidate('report');
create trigger dashboard_invalidate after insert or update or delete on public.team_issue_history
for each row execute function dashboard_sync_internal.invalidate('report');
create trigger dashboard_invalidate after insert or update or delete on public.kpi_indicators
for each row execute function dashboard_sync_internal.invalidate('report');
create trigger dashboard_invalidate after insert or update or delete on public.kpi_realisasi
for each row execute function dashboard_sync_internal.invalidate('report');
create trigger dashboard_invalidate after insert or update or delete on public.kpi_campaigns
for each row execute function dashboard_sync_internal.invalidate('report');
create trigger dashboard_invalidate after insert or update or delete on public.kpi_fresh_ads
for each row execute function dashboard_sync_internal.invalidate('report');
create trigger dashboard_invalidate after insert or update or delete on public.periods
for each row execute function dashboard_sync_internal.invalidate('report');
create trigger dashboard_invalidate after insert or update or delete on public.take_bookings
for each row execute function dashboard_sync_internal.invalidate('booking');
create trigger dashboard_invalidate after insert or update or delete on public.take_booking_deletions
for each row execute function dashboard_sync_internal.invalidate('booking');
create trigger dashboard_invalidate after insert or update or delete on public.content_metrics
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.follower_metrics
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.social_daily
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.social_posts
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.social_post_snapshots
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.social_audience
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.social_inbox
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.meta_ig_accounts
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.meta_ig_audience
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.meta_ig_daily
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.meta_ig_posts
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.meta_ingest_runs
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.metric_source_policy
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.ads_creative_snapshots
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.ads_api_labels
for each row execute function dashboard_sync_internal.invalidate('metrics');
create trigger dashboard_invalidate after insert or update or delete on public.profiles
for each row execute function dashboard_sync_internal.invalidate('people');
create trigger dashboard_invalidate after insert or update or delete on public.teams
for each row execute function dashboard_sync_internal.invalidate('people');
create trigger dashboard_invalidate after insert or update or delete on public.meetings
for each row execute function dashboard_sync_internal.invalidate_user('meetings');
create trigger dashboard_invalidate after insert or update or delete on public.meeting_actions
for each row execute function dashboard_sync_internal.invalidate_user('meetings');
create trigger dashboard_invalidate after insert or update or delete on public.meeting_participants
for each row execute function dashboard_sync_internal.invalidate_user('meetings');
create trigger dashboard_invalidate after insert or update or delete on public.meeting_ai_jobs
for each row execute function dashboard_sync_internal.invalidate_user('meetings');
create trigger dashboard_invalidate after insert or update or delete on public.notifications
for each row execute function dashboard_sync_internal.invalidate_user('notifications');
create trigger dashboard_invalidate after insert or update or delete on public.notification_preferences
for each row execute function dashboard_sync_internal.invalidate_user('notifications');
create trigger dashboard_invalidate after insert or update or delete on public.ai_admin_usage_snapshot
for each row execute function dashboard_sync_internal.invalidate_user('admin');
create trigger dashboard_invalidate after insert or update or delete on public.ai_credit_balance
for each row execute function dashboard_sync_internal.invalidate_user('admin');
create trigger dashboard_invalidate after insert or update or delete on public.ai_settings
for each row execute function dashboard_sync_internal.invalidate_user('admin');
create trigger dashboard_invalidate after insert or update or delete on public.ai_usage_events
for each row execute function dashboard_sync_internal.invalidate_user('admin');
