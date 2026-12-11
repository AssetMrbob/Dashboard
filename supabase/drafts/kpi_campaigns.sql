-- Candidate schema: source of truth for Dewi's campaign records.
create table public.kpi_campaigns(
 id uuid primary key default gen_random_uuid(),
 period_id uuid not null references public.periods(id),
 title text not null check(length(btrim(title)) between 1 and 200),
 creator_id uuid references public.profiles(id),
 approved boolean not null default false,
 executed boolean not null default false,
 cross_division boolean not null default false,
 recorded_by uuid not null default auth.uid() references public.profiles(id),
 updated_at timestamptz not null default now(),
 check(not executed or approved)
);
create unique index kpi_campaign_title_unique on public.kpi_campaigns(period_id,lower(btrim(title)));
alter table public.kpi_campaigns enable row level security;
revoke all on public.kpi_campaigns from public,anon,authenticated;
grant select,insert,update on public.kpi_campaigns to authenticated;
create policy campaign_read on public.kpi_campaigns for select to authenticated
using(public.is_super_admin() or (public.my_role() is not null and public.my_team_id()=(select id from public.teams where slug='sosmed') and (public.my_role()::text='leader' or creator_id=auth.uid())));
create policy campaign_insert on public.kpi_campaigns for insert to authenticated
with check(public.my_role()::text='leader' and public.my_team_id()=(select id from public.teams where slug='sosmed')
 and exists(select 1 from public.periods p where p.id=period_id and p.status='berjalan' and p.start_date>='2026-12-08'));
create policy campaign_update on public.kpi_campaigns for update to authenticated
using(public.my_role()::text='leader' and public.my_team_id()=(select id from public.teams where slug='sosmed') and exists(select 1 from public.periods p where p.id=period_id and p.status='berjalan' and p.start_date>='2026-12-08'))
with check(public.my_role()::text='leader' and public.my_team_id()=(select id from public.teams where slug='sosmed') and exists(select 1 from public.periods p where p.id=period_id and p.status='berjalan' and p.start_date>='2026-12-08'));
create function public.kpi_campaign_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and (new.id is distinct from old.id or new.period_id is distinct from old.period_id) then raise exception 'Campaign period and identity immutable';end if;
 if new.creator_id is not null and not exists(select 1 from public.profiles p join public.teams t on t.id=p.team_id where p.id=new.creator_id and p.active and p.role='member' and t.slug='sosmed') then raise exception 'PIC harus staff Sosmed';end if;
 new.title=btrim(new.title);new.recorded_by=auth.uid();new.updated_at=now();return new;
end $$;
revoke all on function public.kpi_campaign_guard() from public,anon,authenticated;
create trigger kpi_campaign_guard before insert or update on public.kpi_campaigns for each row execute function public.kpi_campaign_guard();
create trigger kpi_campaign_audit after insert or update or delete on public.kpi_campaigns for each row execute function public.audit_trigger();
