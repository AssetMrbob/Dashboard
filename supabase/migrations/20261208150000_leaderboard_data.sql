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
  where p.active and public.my_role() is not null
$$;
revoke all on function public.leaderboard_data(uuid) from public, anon;
grant execute on function public.leaderboard_data(uuid) to authenticated;
