-- DRAFT: create a migration using Supabase CLI and test in staging before applying.
-- New table only. Existing historical KPI/ads rows remain untouched.
create table public.kpi_fresh_ads (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.periods(id),
  content_key text not null check (length(content_key) between 1 and 1000),
  content_url text not null check (length(content_url) <= 1000 and content_url ~* '^https?://[^[:space:]]+$'),
  original_published_date date not null,
  date_source text not null check (date_source in ('social','manual')),
  creator_id uuid references public.profiles(id),
  editor_id uuid references public.profiles(id),
  leader_confirmed_fresh boolean not null,
  leader_marked_winning boolean not null,
  reviewed_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz not null default now(),
  unique(period_id,content_key),
  check (creator_id is not null or editor_id is not null),
  check (not leader_marked_winning or leader_confirmed_fresh)
);
create unique index kpi_fresh_ads_once_winning on public.kpi_fresh_ads(content_key) where leader_confirmed_fresh and leader_marked_winning;
create index kpi_fresh_ads_period_idx on public.kpi_fresh_ads(period_id);
alter table public.kpi_fresh_ads enable row level security;
revoke all on public.kpi_fresh_ads from public, anon, authenticated;
grant select, insert, update on public.kpi_fresh_ads to authenticated;

create policy kpi_fresh_ads_read on public.kpi_fresh_ads for select to authenticated
using (public.is_super_admin() or (public.my_role() is not null and public.my_team_id()=(select id from public.teams where slug='marketing')));

create policy kpi_fresh_ads_insert on public.kpi_fresh_ads for insert to authenticated
with check (
  public.can_manage_team((select id from public.teams where slug='marketing'))
  and exists (select 1 from public.periods p where p.id=period_id and p.status='berjalan' and p.start_date >= '2026-12-08'
    and (not leader_confirmed_fresh or original_published_date between coalesce((select prev.start_date from public.periods prev where prev.end_date<p.start_date order by prev.end_date desc limit 1),p.start_date) and p.end_date))
);
create policy kpi_fresh_ads_update on public.kpi_fresh_ads for update to authenticated
using (public.can_manage_team((select id from public.teams where slug='marketing'))
  and exists (select 1 from public.periods p where p.id=period_id and p.status='berjalan' and p.start_date >= '2026-12-08'))
with check (public.can_manage_team((select id from public.teams where slug='marketing'))
  and exists (select 1 from public.periods p where p.id=period_id and p.status='berjalan' and p.start_date >= '2026-12-08'
    and (not leader_confirmed_fresh or original_published_date between coalesce((select prev.start_date from public.periods prev where prev.end_date<p.start_date order by prev.end_date desc limit 1),p.start_date) and p.end_date))
);
create or replace function public.kpi_fresh_ads_guard() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='UPDATE' and (new.period_id is distinct from old.period_id or new.content_key is distinct from old.content_key or new.content_url is distinct from old.content_url) then
    raise exception 'Identitas dan periode creative tidak boleh diubah';
  end if;
  if new.creator_id is not null and not exists(select 1 from public.profiles p join public.teams t on t.id=p.team_id where p.id=new.creator_id and p.active and p.role='member' and t.slug='marketing') then
    raise exception 'Creator harus anggota Marketing';
  end if;
  if new.editor_id is not null and not exists(select 1 from public.profiles p join public.teams t on t.id=p.team_id where p.id=new.editor_id and p.active and p.role='member' and t.slug='marketing') then
    raise exception 'Editor harus anggota Marketing';
  end if;
  new.reviewed_by=auth.uid();
  new.updated_at=now();
  return new;
end $$;
revoke all on function public.kpi_fresh_ads_guard() from public,anon,authenticated;
create trigger kpi_fresh_ads_guard before insert or update on public.kpi_fresh_ads for each row execute function public.kpi_fresh_ads_guard();
create trigger kpi_fresh_ads_audit after insert or update or delete on public.kpi_fresh_ads for each row execute function public.audit_trigger();
