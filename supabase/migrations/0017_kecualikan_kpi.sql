-- =====================================================================
-- 0017 — Postingan bisa dikecualikan dari KPI (keputusan Owner 25 Nov 2026).
-- Untuk video iklan / konten yang tidak boleh dihitung. Postingan tetap tampil,
-- tapi tidak masuk perhitungan KPI. Hanya Leader Sosmed (Dewi) dan Bayu.
-- Penarikan harian Metricool (ingest_metricool) tidak menyentuh kolom ini.
-- =====================================================================

alter table public.social_posts
  add column if not exists kecualikan_kpi boolean not null default false,
  add column if not exists kecualikan_alasan text not null default '' check (length(kecualikan_alasan) <= 300),
  add column if not exists kecualikan_oleh uuid references public.profiles(id),
  add column if not exists kecualikan_at timestamptz;

create or replace function public.set_kecualikan_kpi(p_post uuid, p_kecualikan boolean, p_alasan text default '')
returns void
language plpgsql security definer set search_path = public as $$
declare
  boleh boolean;
  lama  public.social_posts;
begin
  boleh := public.is_super_admin()
    or (public.my_role() = 'leader'
        and public.my_team_id() = (select id from public.teams where slug = 'sosmed'));
  if not coalesce(boleh, false) then
    raise exception 'Hanya Leader Sosmed atau SPV yang boleh mengecualikan konten dari KPI';
  end if;
  if length(coalesce(p_alasan, '')) > 300 then
    raise exception 'Alasan maksimal 300 huruf';
  end if;

  select * into lama from public.social_posts where id = p_post for update;
  if not found then raise exception 'Postingan tidak ditemukan'; end if;

  update public.social_posts set
    kecualikan_kpi    = p_kecualikan,
    kecualikan_alasan = case when p_kecualikan then coalesce(trim(p_alasan), '') else '' end,
    kecualikan_oleh   = case when p_kecualikan then auth.uid() end,
    kecualikan_at     = case when p_kecualikan then now() end
  where id = p_post;

  insert into public.audit_log(actor_id, table_name, row_id, action, old_data, new_data)
  values (auth.uid(), 'social_posts', p_post::text, 'UPDATE',
          jsonb_build_object('kecualikan_kpi', lama.kecualikan_kpi, 'post_url', lama.post_url),
          jsonb_build_object('kecualikan_kpi', p_kecualikan, 'alasan', coalesce(trim(p_alasan), '')));
end $$;

revoke all on function public.set_kecualikan_kpi(uuid, boolean, text) from public, anon;
grant execute on function public.set_kecualikan_kpi(uuid, boolean, text) to authenticated;
