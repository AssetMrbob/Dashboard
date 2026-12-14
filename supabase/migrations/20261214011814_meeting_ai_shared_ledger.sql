-- Additive Meeting AI extension of the production AI core. No Deep Insight objects change.
-- Feature starts disabled until deployment and production checks complete.
insert into public.ai_settings(feature,enabled,monthly_budget_usd,monthly_request_cap,user_hourly_limit,user_daily_limit,cache_ttl_hours)
values ('meeting_ai',false,5,null,60,200,0)
on conflict (feature) do nothing;

alter table public.ai_usage_events
  add column meeting_id uuid references public.meetings(id) on delete set null,
  add column operation text,
  add column audio_seconds integer check (audio_seconds is null or audio_seconds >= 0);
create index ai_usage_events_meeting on public.ai_usage_events(meeting_id, created_at desc) where meeting_id is not null;
-- A user can inspect Meeting usage for meetings they can currently view; AI core user/SPV access remains.
create policy ai_meeting_usage_read on public.ai_usage_events for select to authenticated
  using (feature='meeting_ai' and meeting_id is not null and public.can_view_meeting(meeting_id));

create or replace function public.meeting_ai_reserve(
  p_meeting uuid, p_user uuid, p_operation text, p_model text,
  p_estimated numeric, p_budget numeric
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  m public.meetings; prof public.profiles; setting public.ai_settings; global_setting public.ai_settings;
  month_date date := public.ai_month_start(); n integer; spent numeric; result uuid;
begin
  if current_user <> 'service_role' then raise exception 'Tidak berwenang'; end if;
  if p_operation not in ('transcribe','analyze','ask','brief','regenerate_section','project_suggestion')
    or length(coalesce(p_model,'')) not between 1 and 80
    or p_estimated is null or p_estimated <= 0 or p_estimated > 5
    or p_budget is null or p_budget <= 0 or p_budget > 5 then
    raise exception 'Konfigurasi Meeting AI tidak valid';
  end if;
  select * into m from public.meetings where id=p_meeting;
  select * into prof from public.profiles where id=p_user;
  if m.id is null or prof.id is null or not prof.active or coalesce(prof.qa_only,false)
    or not (m.owner_id=p_user or exists(select 1 from public.meeting_participants p where p.meeting_id=m.id and p.user_id=p_user)
      or (not m.private and (prof.role::text='super_admin' or (prof.role::text='leader' and prof.team_id=m.team_id)))) then
    raise exception 'Akses Meeting AI tidak berlaku';
  end if;
  if p_operation in ('transcribe','analyze','regenerate_section','project_suggestion')
    and not (m.owner_id=p_user or (not m.private and (prof.role::text='super_admin' or (prof.role::text='leader' and prof.team_id=m.team_id)))) then
    raise exception 'Akses edit Meeting AI tidak berlaku';
  end if;
  select * into setting from public.ai_settings where feature='meeting_ai';
  select * into global_setting from public.ai_settings where feature='global';
  if setting.feature is null or not setting.enabled or (global_setting.feature is not null and not global_setting.enabled) then
    raise exception 'Meeting AI belum aktif';
  end if;
  perform pg_advisory_xact_lock(hashtext('ai-budget:meeting_ai'), (extract(year from month_date)*100+extract(month from month_date))::int);
  select count(*) into n from public.ai_usage_events where feature='meeting_ai' and user_id=p_user and status in ('pending','success','error') and created_at>now()-interval '1 hour';
  if n >= setting.user_hourly_limit then raise exception 'Batas request AI per jam tercapai'; end if;
  select count(*) into n from public.ai_usage_events where feature='meeting_ai' and user_id=p_user and status in ('pending','success','error') and created_at>now()-interval '24 hours';
  if n >= setting.user_daily_limit then raise exception 'Batas request AI harian tercapai'; end if;
  select count(*) into n from public.ai_usage_events where feature='meeting_ai' and month_start=month_date and status in ('pending','success','error');
  if setting.monthly_request_cap is not null and n >= setting.monthly_request_cap then raise exception 'Batas request AI bulanan tercapai'; end if;
  select coalesce(sum(greatest(estimated_usd,coalesce(actual_usd,0))),0) into spent from public.ai_usage_events
    where feature='meeting_ai' and month_start=month_date and status in ('pending','success','error');
  if spent+p_estimated > least(p_budget,coalesce(setting.monthly_budget_usd,p_budget)) then raise exception 'Anggaran Meeting AI bulan ini tidak cukup'; end if;
  if global_setting.monthly_budget_usd is not null then
    select coalesce(sum(greatest(estimated_usd,coalesce(actual_usd,0))),0) into spent from public.ai_usage_events
      where month_start=month_date and status in ('pending','success','error');
    if spent+p_estimated > global_setting.monthly_budget_usd then raise exception 'Anggaran AI global tidak cukup'; end if;
  end if;
  insert into public.ai_usage_events(feature,user_id,role,team_id,scope_key,request_hash,model,status,estimated_usd,month_start,meeting_id,operation)
  values ('meeting_ai',p_user,prof.role::text,prof.team_id,'user:'||p_user::text,
    encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),p_model,'pending',p_estimated,month_date,p_meeting,p_operation)
  returning id into result;
  return result;
end $$;
revoke all on function public.meeting_ai_reserve(uuid,uuid,text,text,numeric,numeric) from public,anon,authenticated;
grant execute on function public.meeting_ai_reserve(uuid,uuid,text,text,numeric,numeric) to service_role;

create or replace function public.meeting_ai_finish(
  p_id uuid, p_success boolean, p_input_tokens integer, p_output_tokens integer,
  p_audio_seconds integer, p_error_code text
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if current_user <> 'service_role' then raise exception 'Tidak berwenang'; end if;
  update public.ai_usage_events set status=case when p_success then 'success' else 'error' end,
    input_tokens=greatest(p_input_tokens,0), output_tokens=greatest(p_output_tokens,0),
    audio_seconds=greatest(p_audio_seconds,0), error_code=left(p_error_code,60), finished_at=now()
  where id=p_id and feature='meeting_ai' and status='pending';
  return found;
end $$;
revoke all on function public.meeting_ai_finish(uuid,boolean,integer,integer,integer,text) from public,anon,authenticated;
grant execute on function public.meeting_ai_finish(uuid,boolean,integer,integer,integer,text) to service_role;
