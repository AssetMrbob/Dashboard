-- =====================================================================
-- 0018 — Data lengkap untuk halaman Performa (Owner SETUJU #1, 25 Nov 2026).
-- Hanya MENAMBAH. Tidak menghapus atau mengubah data lama, dan tidak
-- mengubah angka KPI (follower_metrics diisi persis seperti sebelumnya).
--
-- Isi:
--   1. social_posts  : thumbnail_url, avg_watch_seconds, skip_rate.
--   2. social_daily  : angka akun per hari (follower, masuk, hilang, views, reach, story).
--   3. social_audience : umur & gender, negara, hashtag (potret per tanggal tarik).
--   4. ingest_metricool(jsonb) versi baru. Payload lama tetap diterima.
-- Butuh 0015 dan 0017.
-- =====================================================================

-- ---------- 1. Kolom tambahan postingan ----------
alter table public.social_posts
  add column if not exists thumbnail_url text
    check (thumbnail_url is null or (length(thumbnail_url) <= 2000 and thumbnail_url ~* '^https://[^[:space:]]+$')),
  add column if not exists avg_watch_seconds numeric(10,2) check (avg_watch_seconds is null or avg_watch_seconds >= 0),
  add column if not exists skip_rate numeric(5,2) check (skip_rate is null or (skip_rate >= 0 and skip_rate <= 100));

-- ---------- 2. Angka akun per hari ----------
create table if not exists public.social_daily (
  platform         text not null check (platform in ('instagram', 'tiktok')),
  metric_date      date not null,
  followers        integer check (followers >= 0),
  following        integer check (following >= 0),
  gained           integer check (gained >= 0),
  lost             integer check (lost >= 0),
  views            integer check (views >= 0),
  reach            integer check (reach >= 0),
  accounts_engaged integer check (accounts_engaged >= 0),
  stories          integer check (stories >= 0),
  fetched_at       timestamptz not null default now(),
  primary key (platform, metric_date)
);

alter table public.social_daily enable row level security;
-- Semua akun aktif boleh membaca. Tidak ada policy tulis: hanya ingest_metricool.
create policy sd_read on public.social_daily for select to authenticated
  using (public.my_role() is not null);
revoke all on public.social_daily from anon;
revoke insert, update, delete, truncate on public.social_daily from authenticated;

-- ---------- 3. Penonton & hashtag ----------
create table if not exists public.social_audience (
  platform      text not null check (platform in ('instagram', 'tiktok')),
  snapshot_date date not null,
  dimension     text not null check (dimension in ('age_gender', 'country', 'hashtag')),
  label         text not null check (length(label) between 1 and 100),
  sub_label     text not null default '' check (length(sub_label) <= 20),
  value         numeric not null check (value >= 0),
  likes         numeric check (likes >= 0),
  views         numeric check (views >= 0),
  fetched_at    timestamptz not null default now(),
  primary key (platform, snapshot_date, dimension, label, sub_label)
);

alter table public.social_audience enable row level security;
create policy sa_read on public.social_audience for select to authenticated
  using (public.my_role() is not null);
revoke all on public.social_audience from anon;
revoke insert, update, delete, truncate on public.social_audience from authenticated;

-- ---------- 4. Fungsi penyimpan data Metricool (versi baru) ----------
-- Bentuk payload (semua kunci baru boleh tidak ada):
-- {
--   "posts":    [{"platform":"instagram","kind":"reel","url":"https://...","published_at":"2026-11-22T12:10:41+07:00",
--                 "caption":"...","thumbnail":"https://...","watch_seconds":5.9,"skip_rate":73.5,
--                 "views":0,"reach":0,"likes":0,"comments":0,"shares":0,"saves":0}],
--   "accounts": [{"platform":"instagram","date":"2026-11-22","followers":164088,"following":309,"gained":198,"lost":160,
--                 "views":0,"reach":0,"engaged":0,"stories":10}],
--   "audience": [{"platform":"instagram","dimension":"age_gender","label":"25-34","sub_label":"F","value":31137}]
-- }
-- Caption hanya disimpan sebagai teks; tidak pernah dijalankan.
create or replace function public.ingest_metricool(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  p          jsonb;
  a          jsonb;
  v_key      text;
  v_url      text;
  v_thumb    text;
  v_item     uuid;
  n_posts    int := 0;
  n_linked   int := 0;
  n_accounts int := 0;
  n_daily    int := 0;
  n_audience int := 0;
  v_date     date;
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'Payload harus objek JSON';
  end if;
  if jsonb_array_length(coalesce(payload->'posts', '[]')) > 500
     or jsonb_array_length(coalesce(payload->'accounts', '[]')) > 100
     or jsonb_array_length(coalesce(payload->'audience', '[]')) > 500 then
    raise exception 'Payload terlalu besar (maks 500 posts, 100 accounts, 500 audience)';
  end if;

  -- Postingan
  for p in select * from jsonb_array_elements(coalesce(payload->'posts', '[]')) loop
    v_url := trim(p->>'url');
    v_key := public.social_post_key(v_url);
    if v_key is null then
      raise exception 'Link postingan tidak dikenali: %', left(v_url, 200);
    end if;
    if (p->>'platform') = 'instagram' and v_key not like 'ig:%'
       or (p->>'platform') = 'tiktok' and v_key not like 'tt:%' then
      raise exception 'Platform tidak cocok dengan link: %', left(v_url, 200);
    end if;

    -- Gambar hanya dari server gambar Instagram / TikTok; selain itu diabaikan.
    v_thumb := trim(p->>'thumbnail');
    if v_thumb is null or length(v_thumb) > 2000
       or v_thumb !~* '^https://([a-z0-9-]+\.)*(cdninstagram\.com|fbcdn\.net|tiktokcdn\.com|tiktokcdn-us\.com|tiktokcdn-eu\.com)/[^[:space:]]*$' then
      v_thumb := null;
    end if;

    select ci.id into v_item
      from public.content_items ci
     where public.social_post_key(ci.post_url) = v_key
     order by ci.created_at
     limit 1;

    insert into public.social_posts as s
      (post_key, platform, kind, post_url, published_at, caption,
       views, reach, likes, comments, shares, saves, content_item_id, fetched_at,
       thumbnail_url, avg_watch_seconds, skip_rate)
    values
      (v_key, p->>'platform', p->>'kind', v_url, (p->>'published_at')::timestamptz,
       left(coalesce(p->>'caption', ''), 2200),
       greatest(coalesce((p->>'views')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'reach')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'likes')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'comments')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'shares')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'saves')::numeric, 0), 0)::int,
       v_item, now(),
       v_thumb,
       case when p->>'watch_seconds' is not null then greatest((p->>'watch_seconds')::numeric, 0) end,
       case when p->>'skip_rate' is not null then least(greatest((p->>'skip_rate')::numeric, 0), 100) end)
    on conflict (post_key) do update set
      kind = excluded.kind, post_url = excluded.post_url, published_at = excluded.published_at,
      views = excluded.views, reach = excluded.reach,
      likes = excluded.likes, comments = excluded.comments, shares = excluded.shares,
      saves = excluded.saves, content_item_id = excluded.content_item_id, fetched_at = now(),
      -- Kalau kiriman kosong, nilai lama dipertahankan.
      caption = coalesce(nullif(excluded.caption, ''), s.caption),
      thumbnail_url = coalesce(excluded.thumbnail_url, s.thumbnail_url),
      avg_watch_seconds = coalesce(excluded.avg_watch_seconds, s.avg_watch_seconds),
      skip_rate = coalesce(excluded.skip_rate, s.skip_rate);
    n_posts := n_posts + 1;

    -- Sambungkan ke kalender konten (dipakai halaman Performa & KPI).
    -- Hanya ditulis kalau angkanya berubah, supaya audit_log tidak penuh.
    if v_item is not null then
      insert into public.content_metrics as m
        (content_item_id, views, reach, likes, comments, shares, saves, sumber, fetched_at)
      select v_item, s.views, s.reach, s.likes, s.comments, s.shares, s.saves, 'api', now()
        from public.social_posts s where s.post_key = v_key
      on conflict (content_item_id) do update set
        views = excluded.views, reach = excluded.reach, likes = excluded.likes,
        comments = excluded.comments, shares = excluded.shares, saves = excluded.saves,
        sumber = 'api', fetched_at = now()
      where (m.views, m.reach, m.likes, m.comments, m.shares, m.saves, m.sumber)
            is distinct from
            (excluded.views, excluded.reach, excluded.likes, excluded.comments, excluded.shares, excluded.saves, 'api');
      n_linked := n_linked + 1;
    end if;
  end loop;

  -- Angka akun harian. Catatan: greatest() mengabaikan NULL, jadi dipakai CASE
  -- supaya angka yang tidak dikirim tetap kosong (bukan 0).
  for a in select * from jsonb_array_elements(coalesce(payload->'accounts', '[]')) loop
    if coalesce(a->>'platform', '') not in ('instagram', 'tiktok') then
      raise exception 'Platform akun tidak dikenal';
    end if;
    v_date := (a->>'date')::date;
    if v_date is null or v_date > v_today or v_date < date '2026-01-01' then
      raise exception 'Tanggal akun di luar batas: %', v_date;
    end if;

    -- social_daily: disimpan walau sebagian angka belum ada. Angka kosong tidak menimpa angka lama.
    insert into public.social_daily as d
      (platform, metric_date, followers, following, gained, lost, views, reach, accounts_engaged, stories, fetched_at)
    values
      (a->>'platform', v_date,
       case when a->>'followers' is not null then greatest((a->>'followers')::numeric, 0)::int end,
       case when a->>'following' is not null then greatest((a->>'following')::numeric, 0)::int end,
       case when a->>'gained' is not null then greatest((a->>'gained')::numeric, 0)::int end,
       case when a->>'lost' is not null then greatest((a->>'lost')::numeric, 0)::int end,
       case when a->>'views' is not null then greatest((a->>'views')::numeric, 0)::int end,
       case when a->>'reach' is not null then greatest((a->>'reach')::numeric, 0)::int end,
       case when a->>'engaged' is not null then greatest((a->>'engaged')::numeric, 0)::int end,
       case when a->>'stories' is not null then greatest((a->>'stories')::numeric, 0)::int end,
       now())
    on conflict (platform, metric_date) do update set
      followers        = coalesce(excluded.followers, d.followers),
      following        = coalesce(excluded.following, d.following),
      gained           = coalesce(excluded.gained, d.gained),
      lost             = coalesce(excluded.lost, d.lost),
      views            = coalesce(excluded.views, d.views),
      reach            = coalesce(excluded.reach, d.reach),
      accounts_engaged = coalesce(excluded.accounts_engaged, d.accounts_engaged),
      stories          = coalesce(excluded.stories, d.stories),
      fetched_at       = now();
    n_daily := n_daily + 1;

    -- follower_metrics (dipakai KPI): aturan lama, tidak diubah.
    -- Hari yang angka followernya belum ada (hari berjalan) dilewati.
    if a->>'followers' is null then continue; end if;

    insert into public.follower_metrics as f
      (platform, recorded_date, followers_count, net_growth, stories_count, sumber, catatan)
    values
      (a->>'platform', v_date,
       greatest((a->>'followers')::numeric, 0)::int,
       (coalesce((a->>'gained')::numeric, 0) - coalesce((a->>'lost')::numeric, 0))::int,
       case when a ? 'stories' and a->>'stories' is not null
            then greatest((a->>'stories')::numeric, 0)::int end,
       'api', 'Metricool')
    on conflict (platform, recorded_date) do update set
      followers_count = excluded.followers_count,
      net_growth      = excluded.net_growth,
      stories_count   = coalesce(excluded.stories_count, f.stories_count),
      sumber          = 'api',
      catatan         = 'Metricool';
    n_accounts := n_accounts + 1;
  end loop;

  -- Penonton & hashtag: potret untuk tanggal hari ini.
  for a in select * from jsonb_array_elements(coalesce(payload->'audience', '[]')) loop
    if coalesce(a->>'platform', '') not in ('instagram', 'tiktok') then
      raise exception 'Platform penonton tidak dikenal';
    end if;
    insert into public.social_audience as s
      (platform, snapshot_date, dimension, label, sub_label, value, likes, views, fetched_at)
    values
      (a->>'platform', v_today, a->>'dimension', trim(a->>'label'), coalesce(a->>'sub_label', ''),
       greatest(coalesce((a->>'value')::numeric, 0), 0),
       case when a->>'likes' is not null then greatest((a->>'likes')::numeric, 0) end,
       case when a->>'views' is not null then greatest((a->>'views')::numeric, 0) end,
       now())
    on conflict (platform, snapshot_date, dimension, label, sub_label) do update set
      value = excluded.value, likes = excluded.likes, views = excluded.views, fetched_at = now();
    n_audience := n_audience + 1;
  end loop;

  return jsonb_build_object('posts', n_posts, 'linked', n_linked, 'accounts', n_accounts,
                            'daily', n_daily, 'audience', n_audience);
end $$;

-- Hanya koneksi admin database yang boleh memanggil.
revoke all on function public.ingest_metricool(jsonb) from public, anon, authenticated;

-- ---------- 5. Pengerasan: fungsi kunci link tidak perlu dipanggil pengunjung tanpa login ----------
-- (temuan uji RLS "anon: tidak punya hak EXECUTE fungsi public mana pun", dari 0015).
-- authenticated tetap perlu hak ini karena dipakai index pada content_items.
revoke execute on function public.social_post_key(text) from public, anon;
grant execute on function public.social_post_key(text) to authenticated, service_role;
