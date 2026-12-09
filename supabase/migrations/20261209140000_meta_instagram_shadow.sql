-- Shadow ingestion Instagram dari Meta Graph API (BELUM diterapkan ke produksi; tunggu persetujuan).
-- Data Meta disimpan di tabel meta_* terpisah, TIDAK menyentuh social_posts / social_daily / social_audience /
-- follower_metrics / content_metrics, jadi data Metricool, KPI, dan histori tidak berubah. Nilai kosong dari Meta
-- disimpan sebagai NULL (bukan 0) dan tidak pernah menghapus nilai Meta sebelumnya maupun data Metricool.
-- Pemilihan sumber per metrik ada di metric_source_policy (default semuanya 'metricool'); belum ada kode yang membacanya,
-- promosi Meta ke tabel utama adalah fase berikutnya dan butuh persetujuan terpisah.
-- Vercel tidak memegang service_role: route memakai kunci anon + secret khusus ingestion (META_INGEST_SECRET, terpisah
-- dari CRON_SECRET). Fungsi ingest_meta_instagram memeriksa hash secret, akun terdaftar dan aktif (in_scope), dan bentuk payload.
-- Rollback: supabase/rollback/20261209140000_meta_instagram_shadow.rollback.sql

create table if not exists public.ingest_secrets (
  name text primary key,
  secret_sha256 text not null check (secret_sha256 ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default now()
);

create table public.meta_ig_accounts (
  ig_id text primary key check (ig_id ~ '^[0-9]{5,25}$'),
  username text,
  label text,
  maps_to_social_platform text check (maps_to_social_platform in ('instagram')),
  in_scope boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Hanya satu akun Meta yang boleh dipetakan ke data Instagram Metricool/KPI yang ada.
create unique index meta_ig_accounts_one_social_mapping on public.meta_ig_accounts (maps_to_social_platform)
  where maps_to_social_platform is not null;

create table public.meta_ig_posts (
  ig_id text not null references public.meta_ig_accounts(ig_id) on delete cascade,
  media_id text not null check (media_id ~ '^[0-9]{5,30}$'),
  post_key text not null check (post_key like 'ig:%'),
  kind text not null check (kind in ('feed', 'reel')),
  post_url text not null,
  published_at timestamptz not null,
  caption text,
  views int check (views >= 0),
  reach int check (reach >= 0),
  likes int check (likes >= 0),
  comments int check (comments >= 0),
  shares int check (shares >= 0),
  saves int check (saves >= 0),
  avg_watch_seconds numeric check (avg_watch_seconds >= 0),
  total_watch_seconds numeric check (total_watch_seconds >= 0),
  skip_rate numeric check (skip_rate >= 0 and skip_rate <= 100),
  duration_seconds numeric check (duration_seconds >= 0),
  metrics jsonb not null default '{}'::jsonb,
  api_version text,
  fetched_at timestamptz not null default now(),
  primary key (ig_id, media_id)
);
create unique index meta_ig_posts_key on public.meta_ig_posts (ig_id, post_key);
create index meta_ig_posts_post_key on public.meta_ig_posts (post_key);
create index meta_ig_posts_published on public.meta_ig_posts (published_at desc);

create table public.meta_ig_daily (
  ig_id text not null references public.meta_ig_accounts(ig_id) on delete cascade,
  metric_date date not null check (metric_date >= date '2026-01-01'),
  views int check (views >= 0),
  reach int check (reach >= 0),
  accounts_engaged int check (accounts_engaged >= 0),
  followers int check (followers >= 0),
  following int check (following >= 0),
  metrics jsonb not null default '{}'::jsonb,
  fetched_at timestamptz not null default now(),
  primary key (ig_id, metric_date)
);

create table public.meta_ig_audience (
  ig_id text not null references public.meta_ig_accounts(ig_id) on delete cascade,
  snapshot_date date not null,
  dimension text not null check (dimension in ('age_gender', 'country', 'hashtag')),
  label text not null check (length(label) between 1 and 100),
  sub_label text not null default '' check (length(sub_label) <= 20),
  value numeric not null check (value >= 0),
  likes numeric check (likes >= 0),
  views numeric check (views >= 0),
  fetched_at timestamptz not null default now(),
  primary key (ig_id, snapshot_date, dimension, label, sub_label)
);

create table public.meta_ingest_runs (
  id uuid primary key default gen_random_uuid(),
  ig_id text not null,
  api_version text,
  summary jsonb not null,
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Sumber utama per metrik. Default metricool; mengubah ke 'meta' hanya berlaku setelah fase promosi disetujui.
create table public.metric_source_policy (
  platform text not null check (platform in ('instagram')),
  metric text not null,
  source text not null default 'metricool' check (source in ('metricool', 'meta')),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (platform, metric)
);
insert into public.metric_source_policy (platform, metric) values
  ('instagram', 'views'), ('instagram', 'reach'), ('instagram', 'likes'), ('instagram', 'comments'),
  ('instagram', 'shares'), ('instagram', 'saves'), ('instagram', 'avg_watch_seconds'), ('instagram', 'total_watch_seconds'),
  ('instagram', 'skip_rate'), ('instagram', 'duration_seconds'), ('instagram', 'completion_rate'),
  ('instagram', 'followers'), ('instagram', 'following'), ('instagram', 'gained'), ('instagram', 'lost'),
  ('instagram', 'stories'), ('instagram', 'accounts_engaged'),
  ('instagram', 'audience_age_gender'), ('instagram', 'audience_country'), ('instagram', 'audience_hashtag');

-- RLS: hanya Super Admin dan anggota Sosmed yang boleh membaca; tidak ada penulisan dari anon/authenticated.
do $rls$
declare t text;
begin
  foreach t in array array['ingest_secrets', 'meta_ig_accounts', 'meta_ig_posts', 'meta_ig_daily', 'meta_ig_audience', 'meta_ingest_runs', 'metric_source_policy'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke all on public.%I from authenticated', t);
    if t <> 'ingest_secrets' then
      execute format('grant select on public.%I to authenticated', t);
      execute format('create policy %I on public.%I for select to authenticated using (public.is_super_admin() or public.is_sosmed_member())', t || '_read', t);
    end if;
  end loop;
end $rls$;

-- Perbandingan Meta vs Metricool (hanya akun yang dipetakan ke data Instagram yang ada). security_invoker: RLS pemanggil berlaku.
create view public.meta_vs_metricool_posts with (security_invoker = true) as
select m.ig_id, m.post_key, m.kind, m.published_at,
       s.views as metricool_views, m.views as meta_views,
       s.reach as metricool_reach, m.reach as meta_reach,
       s.likes as metricool_likes, m.likes as meta_likes,
       s.comments as metricool_comments, m.comments as meta_comments,
       s.shares as metricool_shares, m.shares as meta_shares,
       s.saves as metricool_saves, m.saves as meta_saves,
       s.avg_watch_seconds as metricool_avg_watch_seconds, m.avg_watch_seconds as meta_avg_watch_seconds,
       s.skip_rate as metricool_skip_rate, m.skip_rate as meta_skip_rate,
       s.duration_seconds as metricool_duration_seconds, m.duration_seconds as meta_duration_seconds,
       (s.post_key is null) as hanya_di_meta,
       m.fetched_at as meta_fetched_at, s.fetched_at as metricool_fetched_at
  from public.meta_ig_posts m
  join public.meta_ig_accounts a on a.ig_id = m.ig_id and a.maps_to_social_platform = 'instagram'
  left join public.social_posts s on s.post_key = m.post_key;

create view public.meta_vs_metricool_daily with (security_invoker = true) as
select d.ig_id, d.metric_date,
       s.views as metricool_views, d.views as meta_views,
       s.reach as metricool_reach, d.reach as meta_reach,
       s.accounts_engaged as metricool_engaged, d.accounts_engaged as meta_engaged,
       s.followers as metricool_followers, d.followers as meta_followers
  from public.meta_ig_daily d
  join public.meta_ig_accounts a on a.ig_id = d.ig_id and a.maps_to_social_platform = 'instagram'
  left join public.social_daily s on s.platform = 'instagram' and s.metric_date = d.metric_date;
grant select on public.meta_vs_metricool_posts, public.meta_vs_metricool_daily to authenticated;

create or replace function public.ingest_meta_instagram(p_secret text, payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare
  v_hash  text;
  v_ig    text;
  v_ver   text;
  p       jsonb;
  v_url   text;
  v_key   text;
  v_date  date;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  n_posts int := 0;
  n_daily int := 0;
  n_aud   int := 0;
begin
  select secret_sha256 into v_hash from public.ingest_secrets where name = 'meta_instagram_ingest';
  if v_hash is null or p_secret is null or length(p_secret) < 32
     or encode(sha256(convert_to(p_secret, 'utf8')), 'hex') <> v_hash then
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'Payload harus objek JSON';
  end if;
  if exists (select 1 from jsonb_object_keys(payload) k where k not in ('ig_id', 'api_version', 'posts', 'accounts', 'audience', 'warnings')) then
    raise exception 'Payload memuat kunci yang tidak dikenal';
  end if;
  v_ig := payload->>'ig_id';
  if v_ig is null or not exists (select 1 from public.meta_ig_accounts where ig_id = v_ig and in_scope) then
    raise exception 'Akun Instagram belum terdaftar atau belum diaktifkan (in_scope)';
  end if;
  v_ver := left(coalesce(payload->>'api_version', ''), 12);
  if jsonb_typeof(coalesce(payload->'posts', '[]')) <> 'array' or jsonb_typeof(coalesce(payload->'accounts', '[]')) <> 'array'
     or jsonb_typeof(coalesce(payload->'audience', '[]')) <> 'array' then
    raise exception 'posts, accounts, dan audience harus array';
  end if;
  if jsonb_array_length(coalesce(payload->'posts', '[]')) > 500 or jsonb_array_length(coalesce(payload->'accounts', '[]')) > 100
     or jsonb_array_length(coalesce(payload->'audience', '[]')) > 500 then
    raise exception 'Payload terlalu besar (maks 500 posts, 100 accounts, 500 audience)';
  end if;

  for p in select * from jsonb_array_elements(coalesce(payload->'posts', '[]')) loop
    if jsonb_typeof(p) <> 'object' then raise exception 'Item posts harus objek'; end if;
    v_url := trim(p->>'url');
    v_key := public.social_post_key(v_url);
    if v_key is null or v_key not like 'ig:%' then raise exception 'Link postingan Instagram tidak dikenali'; end if;
    if p->>'kind' not in ('feed', 'reel') then raise exception 'kind harus feed atau reel'; end if;
    if p->>'media_id' !~ '^[0-9]{5,30}$' then raise exception 'media_id tidak valid'; end if;
    if p ? 'metrics' and (jsonb_typeof(p->'metrics') <> 'object' or (select count(*) from jsonb_each(p->'metrics')) > 40
       or exists (select 1 from jsonb_each(p->'metrics') e where jsonb_typeof(e.value) <> 'number')) then
      raise exception 'metrics harus objek berisi maksimal 40 angka';
    end if;

    insert into public.meta_ig_posts as t
      (ig_id, media_id, post_key, kind, post_url, published_at, caption,
       views, reach, likes, comments, shares, saves, avg_watch_seconds, total_watch_seconds, skip_rate, duration_seconds,
       metrics, api_version, fetched_at)
    values
      (v_ig, p->>'media_id', v_key, p->>'kind', v_url, (p->>'published_at')::timestamptz, left(p->>'caption', 2200),
       case when p->>'views' is not null then round((p->>'views')::numeric)::int end,
       case when p->>'reach' is not null then round((p->>'reach')::numeric)::int end,
       case when p->>'likes' is not null then round((p->>'likes')::numeric)::int end,
       case when p->>'comments' is not null then round((p->>'comments')::numeric)::int end,
       case when p->>'shares' is not null then round((p->>'shares')::numeric)::int end,
       case when p->>'saves' is not null then round((p->>'saves')::numeric)::int end,
       (p->>'avg_watch_seconds')::numeric, (p->>'total_watch_seconds')::numeric,
       (p->>'skip_rate')::numeric, (p->>'duration_seconds')::numeric,
       coalesce(p->'metrics', '{}'::jsonb), nullif(v_ver, ''), now())
    on conflict (ig_id, media_id) do update set
      post_key = excluded.post_key, kind = excluded.kind, post_url = excluded.post_url, published_at = excluded.published_at,
      caption = coalesce(excluded.caption, t.caption),
      views = coalesce(excluded.views, t.views), reach = coalesce(excluded.reach, t.reach),
      likes = coalesce(excluded.likes, t.likes), comments = coalesce(excluded.comments, t.comments),
      shares = coalesce(excluded.shares, t.shares), saves = coalesce(excluded.saves, t.saves),
      avg_watch_seconds = coalesce(excluded.avg_watch_seconds, t.avg_watch_seconds),
      total_watch_seconds = coalesce(excluded.total_watch_seconds, t.total_watch_seconds),
      skip_rate = coalesce(excluded.skip_rate, t.skip_rate),
      duration_seconds = coalesce(excluded.duration_seconds, t.duration_seconds),
      metrics = t.metrics || excluded.metrics, api_version = coalesce(excluded.api_version, t.api_version), fetched_at = now();
    n_posts := n_posts + 1;
  end loop;

  for p in select * from jsonb_array_elements(coalesce(payload->'accounts', '[]')) loop
    if jsonb_typeof(p) <> 'object' then raise exception 'Item accounts harus objek'; end if;
    v_date := (p->>'date')::date;
    if v_date is null or v_date > v_today or v_date < date '2026-01-01' then
      raise exception 'Tanggal akun di luar batas: %', v_date;
    end if;
    insert into public.meta_ig_daily as t (ig_id, metric_date, views, reach, accounts_engaged, followers, following, fetched_at)
    values (v_ig, v_date,
       case when p->>'views' is not null then round((p->>'views')::numeric)::int end,
       case when p->>'reach' is not null then round((p->>'reach')::numeric)::int end,
       case when p->>'engaged' is not null then round((p->>'engaged')::numeric)::int end,
       case when p->>'followers' is not null then round((p->>'followers')::numeric)::int end,
       case when p->>'following' is not null then round((p->>'following')::numeric)::int end, now())
    on conflict (ig_id, metric_date) do update set
      views = coalesce(excluded.views, t.views), reach = coalesce(excluded.reach, t.reach),
      accounts_engaged = coalesce(excluded.accounts_engaged, t.accounts_engaged),
      followers = coalesce(excluded.followers, t.followers), following = coalesce(excluded.following, t.following),
      fetched_at = now();
    n_daily := n_daily + 1;
  end loop;

  for p in select * from jsonb_array_elements(coalesce(payload->'audience', '[]')) loop
    if jsonb_typeof(p) <> 'object' then raise exception 'Item audience harus objek'; end if;
    if p->>'dimension' not in ('age_gender', 'country', 'hashtag') then raise exception 'dimension audiens tidak dikenal'; end if;
    insert into public.meta_ig_audience as t (ig_id, snapshot_date, dimension, label, sub_label, value, likes, views, fetched_at)
    values (v_ig, v_today, p->>'dimension', trim(p->>'label'), coalesce(p->>'sub_label', ''),
       (p->>'value')::numeric, (p->>'likes')::numeric, (p->>'views')::numeric, now())
    on conflict (ig_id, snapshot_date, dimension, label, sub_label) do update set
      value = excluded.value, likes = coalesce(excluded.likes, t.likes), views = coalesce(excluded.views, t.views), fetched_at = now();
    n_aud := n_aud + 1;
  end loop;

  insert into public.meta_ingest_runs (ig_id, api_version, summary, warnings)
  values (v_ig, nullif(v_ver, ''), jsonb_build_object('posts', n_posts, 'daily', n_daily, 'audience', n_aud),
          case when jsonb_typeof(payload->'warnings') = 'array' then (select coalesce(jsonb_agg(left(w #>> '{}', 300)), '[]') from jsonb_array_elements(payload->'warnings') w limit 50) else '[]' end);

  return jsonb_build_object('posts', n_posts, 'daily', n_daily, 'audience', n_aud);
end $fn$;

revoke execute on function public.ingest_meta_instagram(text, jsonb) from public;
grant execute on function public.ingest_meta_instagram(text, jsonb) to anon;
revoke execute on function public.ingest_meta_instagram(text, jsonb) from authenticated;
grant execute on function public.ingest_meta_instagram(text, jsonb) to service_role;
