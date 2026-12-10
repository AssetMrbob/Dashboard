-- Tren views tiap postingan dari riwayat harian: bandingkan snapshot terbaru dengan snapshot sekitar 7 hari sebelumnya
-- (atau yang paling awal bila riwayat belum 7 hari). Dibaca dengan hak pemanggil, jadi RLS social_post_snapshots berlaku.
create or replace view public.social_post_tren with (security_invoker = true) as
select l.platform, l.post_key,
       b.snapshot_date as tanggal_awal, l.snapshot_date as tanggal_akhir,
       b.views as views_awal, l.views as views_akhir,
       (l.views - b.views) as selisih_views,
       round((l.views - b.views)::numeric / greatest(l.snapshot_date - b.snapshot_date, 1), 1) as per_hari
from (
  select distinct on (platform, post_key) platform, post_key, snapshot_date, views
  from public.social_post_snapshots where views is not null
  order by platform, post_key, snapshot_date desc
) l
join lateral (
  select s.snapshot_date, s.views from public.social_post_snapshots s
  where s.platform = l.platform and s.post_key = l.post_key and s.views is not null and s.snapshot_date < l.snapshot_date
  order by (s.snapshot_date <= l.snapshot_date - 7) desc,
           case when s.snapshot_date <= l.snapshot_date - 7 then s.snapshot_date end desc,
           s.snapshot_date asc
  limit 1
) b on true;

revoke all on public.social_post_tren from public, anon;
grant select on public.social_post_tren to authenticated;
