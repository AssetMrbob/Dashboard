-- Candidate: apply only after staging/CI and verify private channel authentication.
-- Signals carry a fixed scope only; never record ID, row contents, user, team, or operation.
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
using (realtime.topic() = 'dashboard:invalidate' and extension = 'broadcast' and exists (
  select 1 from public.profiles p where p.id = (select auth.uid()) and p.active
));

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
for each row execute function dashboard_sync_internal.invalidate('meetings');
create trigger dashboard_invalidate after insert or update or delete on public.meeting_actions
for each row execute function dashboard_sync_internal.invalidate('meetings');
create trigger dashboard_invalidate after insert or update or delete on public.meeting_participants
for each row execute function dashboard_sync_internal.invalidate('meetings');
create trigger dashboard_invalidate after insert or update or delete on public.meeting_ai_jobs
for each row execute function dashboard_sync_internal.invalidate('meetings');
create trigger dashboard_invalidate after insert or update or delete on public.notifications
for each row execute function dashboard_sync_internal.invalidate('notifications');
create trigger dashboard_invalidate after insert or update or delete on public.notification_preferences
for each row execute function dashboard_sync_internal.invalidate('notifications');
create trigger dashboard_invalidate after insert or update or delete on public.ai_admin_usage_snapshot
for each row execute function dashboard_sync_internal.invalidate('admin');
create trigger dashboard_invalidate after insert or update or delete on public.ai_credit_balance
for each row execute function dashboard_sync_internal.invalidate('admin');
create trigger dashboard_invalidate after insert or update or delete on public.ai_settings
for each row execute function dashboard_sync_internal.invalidate('admin');
create trigger dashboard_invalidate after insert or update or delete on public.ai_usage_events
for each row execute function dashboard_sync_internal.invalidate('admin');
