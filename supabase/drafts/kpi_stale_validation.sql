-- Versioned invalidation receipts. Do not edit an original realization or its validation audit.
create schema if not exists kpi_phase2_private;
revoke all on schema kpi_phase2_private from public,anon,authenticated;
grant usage on schema kpi_phase2_private to authenticated;
create table kpi_phase2_private.stale_validations(
 realization_id uuid not null references public.kpi_realisasi(id) on delete cascade,
 validation_version timestamptz not null,
 detected_at timestamptz not null default now(),
 primary key(realization_id,validation_version)
);
revoke all on kpi_phase2_private.stale_validations from public,anon,authenticated;
create function kpi_phase2_private.mark_stale(p_checks jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.my_role() is null then raise exception 'KPI access denied' using errcode='42501';end if;
 if jsonb_typeof(p_checks) is distinct from 'array' or jsonb_array_length(p_checks)>100 then raise exception 'Invalid stale check batch';end if;
 insert into kpi_phase2_private.stale_validations(realization_id,validation_version)
 select r.id,r.updated_at from jsonb_to_recordset(p_checks) as c(id uuid,version timestamptz)
 join public.kpi_realisasi r on r.id=c.id and r.updated_at=c.version and r.status='valid'
 join public.kpi_indicators i on i.id=r.indicator_id
 join public.periods p on p.id=i.period_id
 where p.status='berjalan' and p.start_date>='2026-12-08'
 and public.can_access(r.user_id,r.team_id)
 and (i.source::text='otomatis' or i.name~*'pertumbuhan follower|avg views|rata-rata views|engagement rate rata-rata|er[[:space:]]*(≥|>=)[[:space:]]*4%|konten viral|konten grafis viral|winning content|winning ads|konten takedown|penambahan likes tiktok|lead campaign.*per periode|konten iklan siap upload|naskah konten marketing|event marketing terlaksana|ide kreatif tim|creative campaign lolos approval|ide campaign lintas divisi')
 on conflict do nothing;
end $$;
revoke all on function kpi_phase2_private.mark_stale(jsonb) from public,anon,authenticated;
grant execute on function kpi_phase2_private.mark_stale(jsonb) to authenticated;
create function public.kpi_mark_stale(p_checks jsonb) returns void
language sql security invoker set search_path='' as $$ select kpi_phase2_private.mark_stale(p_checks) $$;
revoke all on function public.kpi_mark_stale(jsonb) from public,anon,authenticated;
grant execute on function public.kpi_mark_stale(jsonb) to authenticated;
create function kpi_phase2_private.stale_ids(p_period uuid) returns table(indicator_id uuid)
language sql stable security definer set search_path='' as $$
 select r.indicator_id from public.kpi_realisasi r join public.kpi_indicators i on i.id=r.indicator_id
 join kpi_phase2_private.stale_validations s on s.realization_id=r.id and s.validation_version=r.updated_at
 where i.period_id=p_period and r.status='valid' and auth.uid() is not null and public.my_role() is not null
$$;
revoke all on function kpi_phase2_private.stale_ids(uuid) from public,anon,authenticated;
grant execute on function kpi_phase2_private.stale_ids(uuid) to authenticated;
create function public.kpi_stale_ids(p_period uuid) returns table(indicator_id uuid)
language sql stable security invoker set search_path='' as $$ select * from kpi_phase2_private.stale_ids(p_period) $$;
revoke all on function public.kpi_stale_ids(uuid) from public,anon,authenticated;
grant execute on function public.kpi_stale_ids(uuid) to authenticated;
-- Same minimal shared ranking API, now excludes persisted stale versions.
create or replace function public.leaderboard_data(p_period uuid)
returns table(user_id uuid,nickname text,avatar_url text,team_id uuid,indicator_id uuid,name text,unit text,direction text,weight numeric,target numeric,nilai numeric,valid boolean)
language sql stable security definer set search_path='' as $$
 select p.id,p.nickname,p.avatar_url,p.team_id,i.id,i.name,i.unit,i.direction::text,i.weight,i.target,r.nilai,
 coalesce(r.status::text='valid',false) and not exists(select 1 from kpi_phase2_private.stale_validations s where s.realization_id=r.id and s.validation_version=r.updated_at)
 from public.profiles p left join public.kpi_indicators i on i.user_id=p.id and i.period_id=p_period
 left join lateral(select k.id,k.nilai,k.status,k.updated_at from public.kpi_realisasi k where k.indicator_id=i.id and k.user_id=p.id order by k.updated_at desc nulls last limit 1) r on true
 where p.active and public.my_role() is not null
$$;
revoke all on function public.leaderboard_data(uuid) from public,anon;
grant execute on function public.leaderboard_data(uuid) to authenticated;
