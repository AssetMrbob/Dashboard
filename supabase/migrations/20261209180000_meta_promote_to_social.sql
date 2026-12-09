-- Meta (API resmi Instagram) menggantikan Metricool sebagai sumber data Instagram untuk dashboard.
-- Fungsi ini menyalin payload Meta ke tabel yang dibaca dashboard (social_posts, social_daily, social_audience, follower_metrics).
-- Aturan: nilai yang tidak tersedia dari Meta = NULL dan TIDAK menimpa isi yang sudah ada (coalesce); tidak ada nilai karangan (gained/lost/durasi/completion dikosongkan).
-- Keamanan sama dengan ingest_meta_instagram: wrapper hanya untuk uid ingestion terdaftar, inti memeriksa hash secret + akun in_scope; anon tidak punya EXECUTE.
-- Rollback: supabase/rollback/20261209180000_meta_promote_to_social.rollback.sql

alter table public.social_posts drop constraint if exists social_posts_sumber_check;
alter table public.social_posts add constraint social_posts_sumber_check check (sumber in ('metricool', 'meta'));

create function public.meta_promote_instagram_core(p_secret text, payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare
  v_hash text; v_ig text; v_plat text;
  p jsonb; v_url text; v_key text; v_idt timestamptz; v_thumb text; v_item uuid; v_date date; v_prev int;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_views int; v_reach int; v_likes int; v_comments int; v_shares int; v_saves int;
  v_watch numeric; v_skip numeric;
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
    v_watch    := case when p->>'avg_watch_seconds' is not null then greatest((p->>'avg_watch_seconds')::numeric, 0) end;
    v_skip     := case when p->>'skip_rate' is not null then least(greatest((p->>'skip_rate')::numeric, 0), 100) end;

    insert into public.social_posts as s
      (post_key, platform, kind, post_url, published_at, caption, views, reach, likes, comments, shares, saves,
       content_item_id, fetched_at, thumbnail_url, avg_watch_seconds, skip_rate, sumber)
    values
      (v_key, 'instagram', p->>'kind', v_url, (p->>'published_at')::timestamptz, left(coalesce(p->>'caption', ''), 2200),
       coalesce(v_views, 0), coalesce(v_reach, 0), coalesce(v_likes, 0), coalesce(v_comments, 0), coalesce(v_shares, 0), coalesce(v_saves, 0),
       v_item, now(), v_thumb, v_watch, v_skip, 'meta')
    on conflict (post_key) do update set
      kind = excluded.kind, post_url = excluded.post_url, published_at = excluded.published_at,
      views = coalesce(v_views, s.views), reach = coalesce(v_reach, s.reach), likes = coalesce(v_likes, s.likes),
      comments = coalesce(v_comments, s.comments), shares = coalesce(v_shares, s.shares), saves = coalesce(v_saves, s.saves),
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
            is distinct from (excluded.views, excluded.reach, excluded.likes, excluded.comments, excluded.shares, excluded.saves, 'api');
    end if;
  end loop;

  for p in select * from jsonb_array_elements(coalesce(payload->'accounts', '[]')) loop
    if jsonb_typeof(p) <> 'object' then raise exception 'Item accounts harus objek'; end if;
    v_date := (p->>'date')::date;
    if v_date is null or v_date > v_today or v_date < date '2026-01-01' then raise exception 'Tanggal akun di luar batas: %', v_date; end if;
    insert into public.social_daily as d (platform, metric_date, followers, following, views, reach, accounts_engaged, fetched_at)
    values ('instagram', v_date,
      case when p->>'followers' is not null then greatest(round((p->>'followers')::numeric), 0)::int end,
      case when p->>'following' is not null then greatest(round((p->>'following')::numeric), 0)::int end,
      case when p->>'views' is not null then greatest(round((p->>'views')::numeric), 0)::int end,
      case when p->>'reach' is not null then greatest(round((p->>'reach')::numeric), 0)::int end,
      case when p->>'engaged' is not null then greatest(round((p->>'engaged')::numeric), 0)::int end, now())
    on conflict (platform, metric_date) do update set
      followers = coalesce(excluded.followers, d.followers), following = coalesce(excluded.following, d.following),
      views = coalesce(excluded.views, d.views), reach = coalesce(excluded.reach, d.reach),
      accounts_engaged = coalesce(excluded.accounts_engaged, d.accounts_engaged), fetched_at = now();
    n_daily := n_daily + 1;

    if p->>'followers' is not null then
      select followers_count into v_prev from public.follower_metrics
       where platform = 'instagram' and recorded_date < v_date order by recorded_date desc limit 1;
      insert into public.follower_metrics as f (platform, recorded_date, followers_count, net_growth, sumber, catatan)
      values ('instagram', v_date, greatest(round((p->>'followers')::numeric), 0)::int,
              case when v_prev is not null then round((p->>'followers')::numeric)::int - v_prev else 0 end, 'api', 'Meta')
      on conflict (platform, recorded_date) do update set
        followers_count = excluded.followers_count,
        net_growth = case when v_prev is not null then excluded.net_growth else f.net_growth end,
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

  return jsonb_build_object('posts', n_posts, 'ditolak_jam', n_ditolak, 'daily', n_daily, 'audience', n_aud);
end $fn$;

revoke execute on function public.meta_promote_instagram_core(text, jsonb) from public, anon, authenticated;
grant execute on function public.meta_promote_instagram_core(text, jsonb) to service_role;

create function public.meta_promote_instagram(p_secret text, payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.ingest_secrets where name = 'meta_instagram_ingest' and allowed_uid = v_uid) then
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  return public.meta_promote_instagram_core(p_secret, payload);
end $fn$;

revoke execute on function public.meta_promote_instagram(text, jsonb) from public, anon;
grant execute on function public.meta_promote_instagram(text, jsonb) to authenticated, service_role;
