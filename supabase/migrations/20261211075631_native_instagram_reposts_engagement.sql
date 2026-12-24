-- Disalin dari supabase/drafts/meta_reposts.sql: SUDAH diterapkan di production 2026-12-11
-- (versi 20261211075631 native_instagram_reposts_engagement). Jangan diterapkan ulang ke production.
-- Ditambahkan ke folder migrations 24 Des 2026 agar database uji CI punya kolom reposts.
begin;
alter table public.meta_ig_posts add column if not exists reposts integer check (reposts >= 0);
alter table public.social_posts add column if not exists reposts integer check (reposts >= 0);
-- SET EXPRESSION butuh PostgreSQL 17 (production). Database uji CI (PostgreSQL 16) melewati langkah ini.
do $do$ begin
  if current_setting('server_version_num')::int >= 170000 then
    execute $sql$alter table public.social_posts alter column engagement_rate set expression as (case when views > 0 then round((likes + comments + shares + saves + case when platform = 'instagram' then coalesce(reposts, 0) else 0 end)::numeric / views * 100, 2) else 0 end), alter column engagement_rate_reach set expression as (case when reach > 0 then round((likes + comments + shares + saves + case when platform = 'instagram' then coalesce(reposts, 0) else 0 end)::numeric / reach * 100, 2) else 0 end)$sql$;
  end if;
end $do$;
insert into public.metric_source_policy (platform, metric, source) values ('instagram','reposts','meta') on conflict (platform, metric) do update set source = excluded.source;

CREATE OR REPLACE FUNCTION public.content_metrics_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  ci public.content_items;
  base integer;
  native_reposts integer := 0;
begin
  select * into ci from public.content_items where id = new.content_item_id;
  if not found then raise exception 'Konten tidak ditemukan'; end if;
  new.team_id := ci.team_id;
  base := case when new.reach > 0 then new.reach else new.views end;
  if ci.platform = 'instagram' then
    select coalesce(max(s.reposts), 0) into native_reposts from public.social_posts s where s.platform = 'instagram' and s.content_item_id = new.content_item_id;
  end if;
  if base > 0 then
    new.engagement_rate := round(((new.likes + new.comments + new.shares + new.saves + native_reposts)::numeric / base * 100), 2);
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
end $function$;

create or replace function public.ingest_meta_instagram_core(p_secret text, payload jsonb) returns jsonb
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
       views, reach, likes, comments, shares, saves, reposts, avg_watch_seconds, total_watch_seconds, skip_rate, duration_seconds,
       metrics, api_version, fetched_at)
    values
      (v_ig, p->>'media_id', v_key, p->>'kind', v_url, (p->>'published_at')::timestamptz, left(p->>'caption', 2200),
       case when p->>'views' is not null then round((p->>'views')::numeric)::int end,
       case when p->>'reach' is not null then round((p->>'reach')::numeric)::int end,
       case when p->>'likes' is not null then round((p->>'likes')::numeric)::int end,
       case when p->>'comments' is not null then round((p->>'comments')::numeric)::int end,
       case when p->>'shares' is not null then round((p->>'shares')::numeric)::int end,
       case when p->>'saves' is not null then round((p->>'saves')::numeric)::int end,
       case when p->>'reposts' is not null then round((p->>'reposts')::numeric)::int end,
       (p->>'avg_watch_seconds')::numeric, (p->>'total_watch_seconds')::numeric,
       (p->>'skip_rate')::numeric, (p->>'duration_seconds')::numeric,
       coalesce(p->'metrics', '{}'::jsonb), nullif(v_ver, ''), now())
    on conflict (ig_id, media_id) do update set
      post_key = excluded.post_key, kind = excluded.kind, post_url = excluded.post_url, published_at = excluded.published_at,
      caption = coalesce(excluded.caption, t.caption),
      views = coalesce(excluded.views, t.views), reach = coalesce(excluded.reach, t.reach),
      likes = coalesce(excluded.likes, t.likes), comments = coalesce(excluded.comments, t.comments),
      shares = coalesce(excluded.shares, t.shares), saves = coalesce(excluded.saves, t.saves), reposts = coalesce(excluded.reposts, t.reposts),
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

revoke execute on function public.ingest_meta_instagram_core(text,jsonb) from public, anon, authenticated;
grant execute on function public.ingest_meta_instagram_core(text,jsonb) to service_role;

create or replace function public.meta_promote_instagram_core(p_secret text, payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare
  v_hash text; v_ig text; v_plat text;
  p jsonb; v_url text; v_key text; v_idt timestamptz; v_thumb text; v_item uuid; v_date date; v_prev int;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_views int; v_reach int; v_likes int; v_comments int; v_shares int; v_saves int; v_reposts int;
  v_watch numeric; v_skip numeric;
  v_map text; n_norm int := 0; n_swap int := 0; v_g int; v_l int; v_f numeric; v_n numeric; v_st int;
  n_posts int := 0; n_ditolak int := 0; n_daily int := 0; n_aud int := 0;
begin
  select secret_sha256 into v_hash from public.ingest_secrets where name = 'meta_instagram_ingest';
  if v_hash is null or p_secret is null or length(p_secret) < 32
     or encode(sha256(convert_to(p_secret, 'utf8')), 'hex') <> v_hash then
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  if jsonb_typeof(payload) is distinct from 'object' then raise exception 'Payload harus objek JSON'; end if;
  v_ig := payload->>'ig_id';
  select maps_to_social_platform into v_plat from public.meta_ig_accounts where ig_id = v_ig and in_scope;
  if v_plat is distinct from 'instagram' then raise exception 'Akun Instagram belum terdaftar, belum in_scope, atau tidak dipetakan ke instagram'; end if;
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
    v_idt := public.social_post_id_time(v_key);
    if v_idt is not null and abs(extract(epoch from ((p->>'published_at')::timestamptz - v_idt))) > 7200 then
      n_ditolak := n_ditolak + 1; continue;
    end if;
    v_thumb := trim(p->>'thumbnail');
    if v_thumb is null or length(v_thumb) > 2000
       or v_thumb !~* '^https://([a-z0-9-]+\.)*(cdninstagram\.com|fbcdn\.net)/[^[:space:]]*$' then v_thumb := null; end if;
    select ci.id into v_item from public.content_items ci
     where public.social_post_key(ci.post_url) = v_key order by ci.created_at limit 1;

    v_views    := case when p->>'views'    is not null then greatest(round((p->>'views')::numeric), 0)::int end;
    v_reach    := case when p->>'reach'    is not null then greatest(round((p->>'reach')::numeric), 0)::int end;
    v_likes    := case when p->>'likes'    is not null then greatest(round((p->>'likes')::numeric), 0)::int end;
    v_comments := case when p->>'comments' is not null then greatest(round((p->>'comments')::numeric), 0)::int end;
    v_shares   := case when p->>'shares'   is not null then greatest(round((p->>'shares')::numeric), 0)::int end;
    v_saves    := case when p->>'saves'    is not null then greatest(round((p->>'saves')::numeric), 0)::int end;
    v_reposts  := case when p->>'reposts' is not null then round((p->>'reposts')::numeric)::int end;
    v_watch    := case when p->>'avg_watch_seconds' is not null then greatest((p->>'avg_watch_seconds')::numeric, 0) end;
    v_skip     := case when p->>'skip_rate' is not null then least(greatest((p->>'skip_rate')::numeric, 0), 100) end;

    insert into public.social_posts as s
      (post_key, platform, kind, post_url, published_at, caption, views, reach, likes, comments, shares, saves, reposts,
       content_item_id, fetched_at, thumbnail_url, avg_watch_seconds, skip_rate, sumber)
    values
      (v_key, 'instagram', p->>'kind', v_url, (p->>'published_at')::timestamptz, left(coalesce(p->>'caption', ''), 2200),
       coalesce(v_views, 0), coalesce(v_reach, 0), coalesce(v_likes, 0), coalesce(v_comments, 0), coalesce(v_shares, 0), coalesce(v_saves, 0), v_reposts,
       v_item, now(), v_thumb, v_watch, v_skip, 'meta')
    on conflict (post_key) do update set
      kind = excluded.kind, post_url = excluded.post_url, published_at = excluded.published_at,
      views = coalesce(v_views, s.views), reach = coalesce(v_reach, s.reach), likes = coalesce(v_likes, s.likes),
      comments = coalesce(v_comments, s.comments), shares = coalesce(v_shares, s.shares), saves = coalesce(v_saves, s.saves), reposts = coalesce(v_reposts, s.reposts),
      content_item_id = excluded.content_item_id, fetched_at = now(),
      caption = coalesce(nullif(excluded.caption, ''), s.caption),
      thumbnail_url = coalesce(excluded.thumbnail_url, s.thumbnail_url),
      avg_watch_seconds = coalesce(excluded.avg_watch_seconds, s.avg_watch_seconds),
      skip_rate = coalesce(excluded.skip_rate, s.skip_rate),
      sumber = 'meta';
    n_posts := n_posts + 1;

    if v_item is not null then
      insert into public.content_metrics as m (content_item_id, views, reach, likes, comments, shares, saves, sumber, fetched_at)
      select v_item, s.views, s.reach, s.likes, s.comments, s.shares, s.saves, 'api', now()
        from public.social_posts s where s.post_key = v_key
      on conflict (content_item_id) do update set
        views = excluded.views, reach = excluded.reach, likes = excluded.likes, comments = excluded.comments,
        shares = excluded.shares, saves = excluded.saves, sumber = 'api', fetched_at = now()
      where (m.views, m.reach, m.likes, m.comments, m.shares, m.saves, m.sumber)
            is distinct from (excluded.views, excluded.reach, excluded.likes, excluded.comments, excluded.shares, excluded.saves, 'api')
          or m.engagement_rate is distinct from (select case when s.reach > 0 then s.engagement_rate_reach else s.engagement_rate end from public.social_posts s where s.post_key = v_key);
    end if;
  end loop;

  -- Kalibrasi arti follow_type (sekali): cocokkan dengan gained/lost Metricool yang sudah ada di tanggal yang sama.
  select follow_map into v_map from public.meta_ig_accounts where ig_id = v_ig;
  if v_map is null then
    select count(*) filter (where abs(x.f - d.gained) <= 2 and abs(x.n - d.lost) <= 2),
           count(*) filter (where abs(x.n - d.gained) <= 2 and abs(x.f - d.lost) <= 2)
      into n_norm, n_swap
      from (select (a->>'date')::date dt, (a->'follows'->>'FOLLOWER')::numeric f, (a->'follows'->>'NON_FOLLOWER')::numeric n
              from jsonb_array_elements(coalesce(payload->'accounts', '[]')) a
             where a->'follows' ? 'FOLLOWER' and a->'follows' ? 'NON_FOLLOWER') x
      join public.social_daily d on d.platform = 'instagram' and d.metric_date = x.dt
       and d.gained is not null and d.lost is not null and not (d.gained = 0 and d.lost = 0);
    if n_norm >= 2 and n_swap = 0 then v_map := 'normal';
    elsif n_swap >= 2 and n_norm = 0 then v_map := 'swapped'; end if;
    if v_map is not null then update public.meta_ig_accounts set follow_map = v_map where ig_id = v_ig; end if;
  end if;

  for p in select * from jsonb_array_elements(coalesce(payload->'accounts', '[]')) loop
    if jsonb_typeof(p) <> 'object' then raise exception 'Item accounts harus objek'; end if;
    v_date := (p->>'date')::date;
    if v_date is null or v_date > v_today or v_date < date '2026-01-01' then raise exception 'Tanggal akun di luar batas: %', v_date; end if;
    v_g := null; v_l := null;
    v_f := (p->'follows'->>'FOLLOWER')::numeric; v_n := (p->'follows'->>'NON_FOLLOWER')::numeric;
    if v_map is not null and v_f is not null and v_n is not null then
      v_g := greatest(round(case when v_map = 'normal' then v_f else v_n end), 0)::int;
      v_l := greatest(round(case when v_map = 'normal' then v_n else v_f end), 0)::int;
    end if;
    v_st := case when p->>'stories' is not null then greatest(round((p->>'stories')::numeric), 0)::int end;
    insert into public.social_daily as d (platform, metric_date, followers, following, gained, lost, stories, views, reach, accounts_engaged, fetched_at)
    values ('instagram', v_date,
      case when p->>'followers' is not null then greatest(round((p->>'followers')::numeric), 0)::int end,
      case when p->>'following' is not null then greatest(round((p->>'following')::numeric), 0)::int end,
      v_g, v_l, v_st,
      case when p->>'views' is not null then greatest(round((p->>'views')::numeric), 0)::int end,
      case when p->>'reach' is not null then greatest(round((p->>'reach')::numeric), 0)::int end,
      case when p->>'engaged' is not null then greatest(round((p->>'engaged')::numeric), 0)::int end, now())
    on conflict (platform, metric_date) do update set
      followers = coalesce(excluded.followers, d.followers), following = coalesce(excluded.following, d.following),
      gained = coalesce(excluded.gained, d.gained), lost = coalesce(excluded.lost, d.lost), stories = case when excluded.stories is null then d.stories else greatest(excluded.stories, coalesce(d.stories, 0)) end,
      views = coalesce(excluded.views, d.views), reach = coalesce(excluded.reach, d.reach),
      accounts_engaged = coalesce(excluded.accounts_engaged, d.accounts_engaged), fetched_at = now();
    n_daily := n_daily + 1;

    if p->>'followers' is not null then
      -- net_growth 0 + catatan 'Meta' = belum diketahui (dashboard menghitung dari selisih total), sama seperti catatan Metricool.
      insert into public.follower_metrics as f (platform, recorded_date, followers_count, net_growth, stories_count, sumber, catatan)
      values ('instagram', v_date, greatest(round((p->>'followers')::numeric), 0)::int,
              case when v_g is not null then v_g - v_l else 0 end, v_st, 'api', 'Meta')
      on conflict (platform, recorded_date) do update set
        followers_count = excluded.followers_count,
        net_growth = case when v_g is not null then excluded.net_growth else f.net_growth end,
        stories_count = case when excluded.stories_count is null then f.stories_count else greatest(excluded.stories_count, coalesce(f.stories_count, 0)) end,
        sumber = 'api', catatan = 'Meta';
    end if;
  end loop;

  for p in select * from jsonb_array_elements(coalesce(payload->'audience', '[]')) loop
    if jsonb_typeof(p) <> 'object' then raise exception 'Item audience harus objek'; end if;
    if p->>'dimension' not in ('age_gender', 'country', 'hashtag') then raise exception 'dimension audiens tidak dikenal'; end if;
    insert into public.social_audience as a (platform, snapshot_date, dimension, label, sub_label, value, likes, views, fetched_at)
    values ('instagram', v_today, p->>'dimension', trim(p->>'label'), coalesce(p->>'sub_label', ''),
            greatest(coalesce((p->>'value')::numeric, 0), 0),
            case when p->>'likes' is not null then greatest((p->>'likes')::numeric, 0) end,
            case when p->>'views' is not null then greatest((p->>'views')::numeric, 0) end, now())
    on conflict (platform, snapshot_date, dimension, label, sub_label) do update set
      value = excluded.value, likes = coalesce(excluded.likes, a.likes), views = coalesce(excluded.views, a.views), fetched_at = now();
    n_aud := n_aud + 1;
  end loop;

  return jsonb_build_object('posts', n_posts, 'ditolak_jam', n_ditolak, 'daily', n_daily, 'audience', n_aud, 'follow_map', v_map, 'kalibrasi_normal', n_norm, 'kalibrasi_tukar', n_swap);
end $fn$;

revoke execute on function public.meta_promote_instagram_core(text,jsonb) from public, anon, authenticated;
grant execute on function public.meta_promote_instagram_core(text,jsonb) to service_role;
commit;
