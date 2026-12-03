-- REV-005: daftar anggota semua project yang boleh dilihat pemanggil (nama lintas tim; profiles_read dibatasi per tim).
create or replace function public.project_rosters()
returns table (project_id uuid, user_id uuid, nickname text, team_id uuid, team_name text, member_role text)
language sql stable security definer set search_path = public as $$
  select p.id, u.id, u.nickname, u.team_id, t.name, r.member_role
  from public.projects p
  join lateral (
    select p.user_id as uid, 'pemilik'::text as member_role
    union all
    select m.user_id, m.member_role from public.project_members m where m.project_id = p.id
  ) r on true
  join public.profiles u on u.id = r.uid
  left join public.teams t on t.id = u.team_id
  where public.can_view_project(p.id)
$$;
revoke all on function public.project_rosters() from public, anon;
grant execute on function public.project_rosters() to authenticated, service_role;
