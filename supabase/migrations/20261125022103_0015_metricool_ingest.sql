-- =====================================================================
-- 0015 — Penarikan data Metricool (IG + TikTok) lewat scheduled task Claude.
-- Keputusan Owner 25 Nov 2026 (opsi B2): data ditarik dari Metricool MCP,
-- lalu disimpan HANYA lewat fungsi public.ingest_metricool(jsonb).
--
-- Isi:
--   1. social_post_key(url)  : kunci unik dari link postingan IG / TikTok.
--   2. social_posts          : semua postingan dari Metricool (feed, reel, video),
--                              tersambung ke kalender konten bila link-nya cocok.
--   3. follower_metrics.stories_count : jumlah story per hari (KPI Mario).
--   4. ingest_metricool(jsonb): satu-satunya jalan menulis data Metricool.
--      Tidak bisa dipanggil user website (anon/authenticated), hanya oleh
--      koneksi admin database (konektor Supabase di scheduled task).
-- Butuh 0012_content_metrics sudah terpasang.
-- =====================================================================

-- ---------- 1. Kunci link postingan ----------
-- IG  : /p/<kode>, /reel/<kode>, /reels/<kode>, /tv/<kode>  -> ig:<kode>
-- TikTok: /video/<angka>                                    -> tt:<angka>
-- Selain itu: null (tidak dicocokkan).
create or replace function public.social_post_key(url text) returns text
language sql immutable set search_path = public as $$
  select case
    when url ~* '^https?://(www\.)?instagram\.com/(p|reels?|tv)/[A-Za-z0-9_-]+'
      then 'ig:' || substring(url from '(?i)instagram\.com/(?:p|reels?|tv)/([A-Za-z0-9_-]+)')
    when url ~* '^https?://(www\.|m\.)?tiktok\.com/.*/video/[0-9]+'
      then 'tt:' || substring(url from '(?i)/video/([0-9]+)')
    else null
  end
$$;

create index if not exists content_items_post_key_idx
  on public.content_items (public.social_post_key(post_url))
  where post_url is not null;

-- ---------- 2. Tabel postingan sosmed ----------
create table if not exists public.social_posts (
  id               uuid primary key default gen_random_uuid(),
  post_key         text not null unique check (post_key ~ '^(ig|tt):[A-Za-z0-9_-]{1,64}$'),
  platform         text not null check (platform in ('instagram', 'tiktok')),
  kind             text not null check (kind in ('feed', 'reel', 'video')),
  post_url         text not null check (length(post_url) <= 1000 and post_url ~* '^https://[^[:space:]]+$'),
  published_at     timestamptz not null,
  caption          text not null default '' check (length(caption) <= 2200),
  views            integer not null default 0 check (views >= 0),
  reach            integer not null default 0 check (reach >= 0),
  likes            integer not null default 0 check (likes >= 0),
  comments         integer not null default 0 check (comments >= 0),
  shares           integer not null default 0 check (shares >= 0),
  saves            integer not null default 0 check (saves >= 0),
  engagement_rate  numeric(8,2) generated always as (
    case when views > 0
      then round(((likes + comments + shares + saves)::numeric / views * 100), 2)
      else 0 end
  ) stored,
  -- ER versi reach (cara hitung Instagram & Metricool). Kolom engagement_rate di atas
  -- memakai views, sama dengan content_metrics (0012). KPI "ER ≥4%" menunggu keputusan Owner.
  engagement_rate_reach numeric(8,2) generated always as (
    case when reach > 0
      then round(((likes + comments + shares + saves)::numeric / reach * 100), 2)
      else 0 end
  ) stored,
  is_viral         boolean generated always as (
    (platform = 'instagram' and views >= 30000) or (platform = 'tiktok' and views >= 100000)
  ) stored,
  content_item_id  uuid references public.content_items(id) on delete set null,
  sumber           text not null default 'metricool' check (sumber = 'metricool'),
  fetched_at       timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists social_posts_platform_pub_idx on public.social_posts (platform, published_at desc);
create index if not exists social_posts_item_idx on public.social_posts (content_item_id) where content_item_id is not null;

create trigger social_posts_touch before update on public.social_posts
  for each row execute function public.touch_updated_at();

alter table public.social_posts enable row level security;

-- Semua akun aktif boleh membaca (sama seperti content_metrics).
-- Tidak ada policy insert/update/delete: user website tidak bisa menulis.
create policy sp_read on public.social_posts for select to authenticated
  using (public.my_role() is not null);

revoke insert, update, delete, truncate on public.social_posts from anon, authenticated;

-- ---------- 3. Jumlah story per hari ----------
alter table public.follower_metrics
  add column if not exists stories_count integer check (stories_count is null or stories_count >= 0);

-- ---------- 4. Fungsi penyimpan data Metricool ----------
-- Bentuk payload:
-- {
--   "posts":    [{"platform":"instagram","kind":"reel","url":"https://...","published_at":"2026-11-22T12:10:41+07:00",
--                 "caption":"...","views":0,"reach":0,"likes":0,"comments":0,"shares":0,"saves":0}],
--   "accounts": [{"platform":"instagram","date":"2026-11-22","followers":164088,"gained":198,"lost":160,"stories":10}]
-- }
-- Caption hanya disimpan sebagai teks; tidak pernah dijalankan.
create or replace function public.ingest_metricool(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  p          jsonb;
  a          jsonb;
  v_key      text;
  v_url      text;
  v_item     uuid;
  n_posts    int := 0;
  n_linked   int := 0;
  n_accounts int := 0;
  v_date     date;
begin
  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'Payload harus objek JSON';
  end if;
  if jsonb_array_length(coalesce(payload->'posts', '[]')) > 500
     or jsonb_array_length(coalesce(payload->'accounts', '[]')) > 100 then
    raise exception 'Payload terlalu besar (maks 500 posts, 100 accounts)';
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

    select ci.id into v_item
      from public.content_items ci
     where public.social_post_key(ci.post_url) = v_key
     order by ci.created_at
     limit 1;

    insert into public.social_posts as s
      (post_key, platform, kind, post_url, published_at, caption,
       views, reach, likes, comments, shares, saves, content_item_id, fetched_at)
    values
      (v_key, p->>'platform', p->>'kind', v_url, (p->>'published_at')::timestamptz,
       left(coalesce(p->>'caption', ''), 2200),
       greatest(coalesce((p->>'views')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'reach')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'likes')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'comments')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'shares')::numeric, 0), 0)::int,
       greatest(coalesce((p->>'saves')::numeric, 0), 0)::int,
       v_item, now())
    on conflict (post_key) do update set
      kind = excluded.kind, post_url = excluded.post_url, published_at = excluded.published_at,
      caption = excluded.caption, views = excluded.views, reach = excluded.reach,
      likes = excluded.likes, comments = excluded.comments, shares = excluded.shares,
      saves = excluded.saves, content_item_id = excluded.content_item_id, fetched_at = now();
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

  -- Follower & story harian
  for a in select * from jsonb_array_elements(coalesce(payload->'accounts', '[]')) loop
    if (a->>'platform') not in ('instagram', 'tiktok') then
      raise exception 'Platform akun tidak dikenal';
    end if;
    v_date := (a->>'date')::date;
    if v_date > (now() at time zone 'Asia/Jakarta')::date or v_date < date '2026-01-01' then
      raise exception 'Tanggal akun di luar batas: %', v_date;
    end if;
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

  return jsonb_build_object('posts', n_posts, 'linked', n_linked, 'accounts', n_accounts);
end $$;

-- Hanya koneksi admin database yang boleh memanggil.
revoke all on function public.ingest_metricool(jsonb) from public, anon, authenticated;

-- Saat link konten di kalender diisi/diganti, sambungkan ke data Metricool yang sudah ada.
create or replace function public.content_items_link_social() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_key text := public.social_post_key(new.post_url);
begin
  if v_key is null then return new; end if;
  update public.social_posts set content_item_id = new.id
   where post_key = v_key and content_item_id is null;
  insert into public.content_metrics (content_item_id, views, reach, likes, comments, shares, saves, sumber, fetched_at)
  select new.id, s.views, s.reach, s.likes, s.comments, s.shares, s.saves, 'api', s.fetched_at
    from public.social_posts s where s.post_key = v_key and s.content_item_id = new.id
  on conflict (content_item_id) do nothing;
  return new;
end $$;

revoke all on function public.content_items_link_social() from public, anon, authenticated;

create trigger content_items_link_social
  after insert or update of post_url on public.content_items
  for each row execute function public.content_items_link_social();

-- Temuan review (Supabase Advisors): fungsi trigger dari 0012 tidak perlu bisa dipanggil user.
revoke all on function public.content_metrics_guard() from public, anon, authenticated;

-- Keputusan Owner 25 Nov 2026: ER = interaksi / reach × 100 (cara Instagram & Metricool).
-- Kalau reach 0 (input manual tanpa reach), memakai views. Viral tetap dari views.
create or replace function public.content_metrics_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ci public.content_items;
  base integer;
begin
  select * into ci from public.content_items where id = new.content_item_id;
  if not found then raise exception 'Konten tidak ditemukan'; end if;

  new.team_id := ci.team_id;

  base := case when new.reach > 0 then new.reach else new.views end;
  if base > 0 then
    new.engagement_rate := round(((new.likes + new.comments + new.shares + new.saves)::numeric / base * 100), 2);
  else
    new.engagement_rate := 0;
  end if;

  if ci.platform = 'instagram' and new.views >= 30000 then
    new.is_viral := true;
  elsif ci.platform = 'tiktok' and new.views >= 100000 then
    new.is_viral := true;
  else
    new.is_viral := false;
  end if;

  return new;
end $$;
revoke all on function public.content_metrics_guard() from public, anon, authenticated;
