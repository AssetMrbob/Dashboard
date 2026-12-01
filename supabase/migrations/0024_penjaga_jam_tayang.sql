-- =====================================================================
-- 0024 — Penjaga jam tayang (Owner SETUJU #4, 1 Des 2026).
-- Jam tayang dari Metricool dicocokkan dengan waktu yang tertanam di ID postingan.
--   TikTok   : detik Unix = ID >> 32.
--   Instagram: kode 11 huruf (base64 URL) -> angka; milidetik = (angka >> 23) + 1314220021721.
-- Selisih > 2 jam: postingan DILEWATI (tidak disimpan) dan dihitung "ditolak_jam".
-- ID yang tidak dikenali (mis. kode IG bukan 11 huruf) tidak diperiksa.
-- Butuh 0023.
-- =====================================================================

create or replace function public.social_post_id_time(p_key text) returns timestamptz
language plpgsql stable set search_path = public as $$
declare
  v_id  text := split_part(p_key, ':', 2);
  v_n   numeric := 0;
  v_i   int;
  v_t   timestamptz;
  v_abc constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
begin
  if p_key like 'tt:%' and v_id ~ '^[0-9]{18,20}$' then
    v_t := to_timestamp(floor(v_id::numeric / 4294967296));
  elsif p_key like 'ig:%' and v_id ~ '^[A-Za-z0-9_-]{11}$' then
    for i in 1..11 loop
      v_i := strpos(v_abc, substr(v_id, i, 1)) - 1;
      v_n := v_n * 64 + v_i;
    end loop;
    v_t := to_timestamp((floor(v_n / 8388608) + 1314220021721) / 1000.0);
  else
    return null;
  end if;
  if v_t < timestamptz '2016-01-01' or v_t > now() + interval '2 days' then
    return null;
  end if;
  return v_t;
end $$;

revoke all on function public.social_post_id_time(text) from public, anon, authenticated;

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
  n_ditolak  int := 0;
  v_idt      timestamptz;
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

    -- Penjaga jam: jam tayang harus cocok (maks 2 jam) dengan waktu di ID postingan.
    v_idt := public.social_post_id_time(v_key);
    if v_idt is not null
       and abs(extract(epoch from ((p->>'published_at')::timestamptz - v_idt))) > 7200 then
      n_ditolak := n_ditolak + 1;
      continue;
    end if;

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
       thumbnail_url, avg_watch_seconds, skip_rate, duration_seconds, completion_rate)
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
       case when p->>'skip_rate' is not null then least(greatest((p->>'skip_rate')::numeric, 0), 100) end,
       case when p->>'duration_seconds' is not null
            then least(greatest((p->>'duration_seconds')::numeric, 0), 99999999) end,
       case when p->>'completion_rate' is not null
            then least(greatest((p->>'completion_rate')::numeric, 0), 100) end)
    on conflict (post_key) do update set
      kind = excluded.kind, post_url = excluded.post_url, published_at = excluded.published_at,
      views = excluded.views, reach = excluded.reach,
      likes = excluded.likes, comments = excluded.comments, shares = excluded.shares,
      saves = excluded.saves, content_item_id = excluded.content_item_id, fetched_at = now(),
      caption = coalesce(nullif(excluded.caption, ''), s.caption),
      thumbnail_url = coalesce(excluded.thumbnail_url, s.thumbnail_url),
      avg_watch_seconds = coalesce(excluded.avg_watch_seconds, s.avg_watch_seconds),
      skip_rate = coalesce(excluded.skip_rate, s.skip_rate),
      duration_seconds = coalesce(excluded.duration_seconds, s.duration_seconds),
      completion_rate = coalesce(excluded.completion_rate, s.completion_rate);
    n_posts := n_posts + 1;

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

  for a in select * from jsonb_array_elements(coalesce(payload->'accounts', '[]')) loop
    if coalesce(a->>'platform', '') not in ('instagram', 'tiktok') then
      raise exception 'Platform akun tidak dikenal';
    end if;
    v_date := (a->>'date')::date;
    if v_date is null or v_date > v_today or v_date < date '2026-01-01' then
      raise exception 'Tanggal akun di luar batas: %', v_date;
    end if;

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
                            'daily', n_daily, 'audience', n_audience,
                            'ditolak_jam', n_ditolak);
end $$;

-- Hanya koneksi admin database yang boleh memanggil.
revoke all on function public.ingest_metricool(jsonb) from public, anon, authenticated;
