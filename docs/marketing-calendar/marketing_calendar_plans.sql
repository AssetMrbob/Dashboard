-- Migration candidate: generate a timestamped Supabase migration using CLI before release.
-- Additive only; do not run against production until preview/RLS QA passes.
create table public.marketing_calendar_plans (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('production','publishing')),
  title text not null check (length(trim(title)) between 1 and 160),
  quantity integer not null check (quantity between 1 and 10000),
  asset_type text check (asset_type in ('video','desain','naskah')),
  planned_date date not null,
  project_id uuid references public.projects(id) on delete set null,
  production_id uuid references public.marketing_calendar_plans(id) on delete restrict,
  ads_platform text check (ads_platform in ('meta','google','tiktok')),
  ads_campaign text check (length(trim(ads_campaign)) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind='production' and asset_type is not null and production_id is null and ads_campaign is null and ads_platform is null)
      or (kind='publishing' and asset_type is null and project_id is null and ads_platform is not null))
);
create index marketing_calendar_date_idx on public.marketing_calendar_plans(planned_date);
create unique index marketing_calendar_project_month_idx on public.marketing_calendar_plans(project_id, date_trunc('month',planned_date::timestamp)) where project_id is not null;
create unique index marketing_calendar_campaign_month_idx on public.marketing_calendar_plans(ads_platform, ads_campaign, date_trunc('month',planned_date::timestamp)) where ads_campaign is not null;
create trigger marketing_calendar_touch before update on public.marketing_calendar_plans for each row execute function public.touch_updated_at();

alter table public.marketing_calendar_plans enable row level security;
revoke all on public.marketing_calendar_plans from anon, authenticated;
grant select, insert, update, delete on public.marketing_calendar_plans to authenticated;
create policy marketing_calendar_read on public.marketing_calendar_plans for select to authenticated
using (public.is_super_admin() or (public.my_role() is not null and public.my_team_id()=(select id from public.teams where slug='marketing')));
create policy marketing_calendar_insert on public.marketing_calendar_plans for insert to authenticated
with check (public.can_manage_team((select id from public.teams where slug='marketing')) and
(project_id is null or exists(select 1 from public.projects p where p.id=project_id and p.team_id=(select id from public.teams where slug='marketing'))));
create policy marketing_calendar_update on public.marketing_calendar_plans for update to authenticated
using (public.can_manage_team((select id from public.teams where slug='marketing')))
with check (public.can_manage_team((select id from public.teams where slug='marketing')) and
(project_id is null or exists(select 1 from public.projects p where p.id=project_id and p.team_id=(select id from public.teams where slug='marketing'))));
create policy marketing_calendar_delete on public.marketing_calendar_plans for delete to authenticated
using (public.can_manage_team((select id from public.teams where slug='marketing')));
-- Validate linked production without recursive RLS policies; trigger runs as invoker.
create function public.validate_marketing_calendar_link() returns trigger language plpgsql security invoker set search_path=public as $$
begin
  if new.production_id is not null and not exists(select 1 from public.marketing_calendar_plans p where p.id=new.production_id and p.kind='production') then
    raise exception 'Invalid production link';
  end if;
  if tg_op='UPDATE' and new.kind is distinct from old.kind then raise exception 'Plan kind cannot change'; end if;
  return new;
end $$;
revoke execute on function public.validate_marketing_calendar_link() from public, anon, authenticated;
create trigger marketing_calendar_validate before insert or update on public.marketing_calendar_plans for each row execute function public.validate_marketing_calendar_link();

-- Preserve QA isolation for tables created after the original QA migration.
create policy qa_read_boundary on public.marketing_calendar_plans as restrictive for select to authenticated using (not public.is_qa_only());
create trigger qa_operational_write before insert or update or delete on public.marketing_calendar_plans for each row execute function public.reject_qa_operational_write();
