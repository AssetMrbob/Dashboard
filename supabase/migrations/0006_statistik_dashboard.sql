-- =====================================================================
-- Statistik harian untuk Dashboard (agregat di database).
-- SECURITY INVOKER: RLS tetap berlaku, jadi member hanya mendapat
-- angkanya sendiri, leader timnya, Bayu semua.
-- =====================================================================

create or replace function public.dash_daily(p_start date, p_end date)
returns table (
  user_id uuid,
  day date,
  todos_total int,
  todos_done int,
  outputs_done int,
  outputs_approved int,
  ideas int
)
language sql stable security invoker set search_path = public as $$
  select t.user_id,
         t.date as day,
         count(*)::int,
         count(*) filter (where t.done)::int,
         count(*) filter (where t.done and t.output_type is not null)::int,
         count(*) filter (where t.approval = 'disetujui')::int,
         count(*) filter (where t.is_idea and t.done)::int
  from public.todos t
  where t.date between p_start and p_end
  group by t.user_id, t.date
$$;

-- Aktivitas terbaru (to-do selesai, laporan terkirim) yang boleh dilihat pengguna.
create or replace function public.dash_activity(p_limit int default 12)
returns table (at timestamptz, user_id uuid, kind text, title text, meta text)
language sql stable security invoker set search_path = public as $$
  select * from (
    select t.done_at, t.user_id, 'todo'::text, t.title, coalesce(t.output_type, t.category, '')
    from public.todos t where t.done and t.done_at is not null
    union all
    select r.submitted_at, r.user_id, 'laporan'::text,
           'Mengirim laporan harian', case when r.on_time then 'tepat waktu' else 'terlambat' end
    from public.daily_reports r
    union all
    select t.approved_at, t.user_id, 'acc'::text, t.title,
           case when t.approval = 'disetujui' then 'disetujui' else 'ditolak' end
    from public.todos t where t.approved_at is not null
  ) a(at, user_id, kind, title, meta)
  order by at desc
  limit least(greatest(p_limit, 1), 50)
$$;

revoke execute on function public.dash_daily(date, date) from public;
revoke execute on function public.dash_activity(int) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function public.dash_daily(date, date) from anon;
    revoke execute on function public.dash_activity(int) from anon;
  end if;
end $$;
grant execute on function public.dash_daily(date, date) to authenticated;
grant execute on function public.dash_activity(int) to authenticated;
