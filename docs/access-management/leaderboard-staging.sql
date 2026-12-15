-- STAGING CANDIDATE ONLY. Not part of the automatic migrations yet.
-- Install and verify on an isolated database before promoting.
begin;
create schema if not exists dashboard_access_private;
revoke all on schema dashboard_access_private from public, anon;
grant usage on schema dashboard_access_private to authenticated;
create table public.dashboard_leaderboard_access (
 id integer primary key check(id=1),
 rules jsonb not null default '{}'::jsonb check(jsonb_typeof(rules)='object'),
 revision integer not null default 0,
 updated_at timestamptz not null default now(),
 updated_by uuid
);
insert into public.dashboard_leaderboard_access(id) values(1);
alter table public.dashboard_leaderboard_access enable row level security;
revoke all on public.dashboard_leaderboard_access from public, anon, authenticated;
grant select,update(rules) on public.dashboard_leaderboard_access to authenticated;
create policy "admin reads leaderboard rules" on public.dashboard_leaderboard_access for select to authenticated
 using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and not coalesce(p.qa_only,false) and p.role::text='super_admin'));
create policy "admin updates leaderboard rules" on public.dashboard_leaderboard_access for update to authenticated
 using (exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and not coalesce(p.qa_only,false) and p.role::text='super_admin'))
 with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and not coalesce(p.qa_only,false) and p.role::text='super_admin'));
create function dashboard_access_private.stamp_leaderboard_rules() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from jsonb_each(new.rules) r where jsonb_typeof(r.value)<>'boolean' or r.key !~ '^(role:(member|leader)|(?:member|division):[0-9a-fA-F-]{36})$') then raise exception 'Invalid leaderboard rule'; end if;
 new.revision=old.revision+1; new.updated_at=now(); new.updated_by=auth.uid(); return new;
end $$;
revoke all on function dashboard_access_private.stamp_leaderboard_rules() from public, anon, authenticated;
create trigger stamp_leaderboard_rules before update on public.dashboard_leaderboard_access for each row execute function dashboard_access_private.stamp_leaderboard_rules();
-- Only returns permission for the authenticated caller. Explicit deny at any applicable scope wins.
create function dashboard_access_private.can_view_leaderboard() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select case when p.role::text='super_admin' then true else
  coalesce((c.rules->>('role:'||p.role::text)) <> 'false',true) and
  coalesce((c.rules->>('division:'||p.team_id::text)) <> 'false',true) and
  coalesce((c.rules->>('member:'||p.id::text)) <> 'false',true)
 end from public.profiles p cross join public.dashboard_leaderboard_access c
 where p.id=auth.uid() and p.active and not coalesce(p.qa_only,false) and c.id=1),false)
$$;
revoke all on function dashboard_access_private.can_view_leaderboard() from public, anon;
grant execute on function dashboard_access_private.can_view_leaderboard() to authenticated;
create function public.can_view_leaderboard() returns boolean language sql stable security invoker set search_path='' as $$
 select dashboard_access_private.can_view_leaderboard()
$$;
revoke all on function public.can_view_leaderboard() from public, anon;
grant execute on function public.can_view_leaderboard() to authenticated;
-- Leaderboard terbuka untuk semua anggota yang login (keputusan Owner 8 Des 2026).
-- RLS kpi_indicators/kpi_realisasi membatasi staff ke data sendiri, jadi peringkat dihitung dari
-- fungsi ini. Hanya kolom yang dibutuhkan untuk skor yang dikembalikan (tanpa bukti/catatan/validator).
create or replace function public.leaderboard_data(p_period uuid)
returns table(
  user_id uuid, nickname text, avatar_url text, team_id uuid,
  indicator_id uuid, name text, unit text, direction text,
  weight numeric, target numeric, nilai numeric, valid boolean
)
language sql stable security definer set search_path = public as $$
  select p.id, p.nickname, p.avatar_url, p.team_id,
         i.id, i.name, i.unit, i.direction::text, i.weight, i.target,
         r.nilai, coalesce(r.status::text = 'valid', false)
  from public.profiles p
  left join public.kpi_indicators i on i.user_id = p.id and i.period_id = p_period
  left join lateral (
    select k.nilai, k.status from public.kpi_realisasi k
    where k.indicator_id = i.id and k.user_id = p.id
    order by k.updated_at desc nulls last limit 1
  ) r on true
  where p.active and dashboard_access_private.can_view_leaderboard()
$$;
revoke all on function public.leaderboard_data(uuid) from public, anon;
grant execute on function public.leaderboard_data(uuid) to authenticated;

commit;
