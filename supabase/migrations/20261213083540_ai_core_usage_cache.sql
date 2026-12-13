-- AI core: pengaturan fitur, pencatatan pemakaian, cache hasil bersama, dan
-- penjaga anggaran untuk semua fitur AI server-side (Deep Insight, Meeting AI, berikutnya).
-- Additive: tidak mengubah tabel/fungsi existing. Tabel hanya dapat ditulis lewat RPC
-- SECURITY DEFINER yang memakai auth.uid() pemanggil; tidak butuh service role key.

create table public.ai_settings (
  feature text primary key check (feature ~ '^[a-z][a-z0-9_]{1,40}$'),
  enabled boolean not null default true,
  monthly_budget_usd numeric(10,4) check (monthly_budget_usd is null or monthly_budget_usd >= 0),
  monthly_request_cap integer check (monthly_request_cap is null or monthly_request_cap >= 0),
  user_hourly_limit integer not null default 6 check (user_hourly_limit between 0 and 1000),
  user_daily_limit integer not null default 20 check (user_daily_limit between 0 and 10000),
  cache_ttl_hours integer not null default 168 check (cache_ttl_hours between 0 and 2160),
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
-- 'global' = saklar & anggaran gabungan semua fitur. Anggaran USD sengaja NULL sampai owner menetapkan.
-- deep_insight memakai batas 100 permintaan berbayar/bulan yang sebelumnya disetujui untuk uji lokal.
insert into public.ai_settings(feature,enabled,monthly_budget_usd,monthly_request_cap,user_hourly_limit,user_daily_limit,cache_ttl_hours)
values ('global',true,null,null,1000,10000,168),('deep_insight',true,null,100,6,20,168)
on conflict (feature) do nothing;

create table public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  feature text not null,
  user_id uuid not null references public.profiles(id),
  role text not null,
  team_id uuid references public.teams(id),
  scope_key text not null,
  request_hash text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  model text not null,
  status text not null check (status in ('pending','success','error','cache_hit')),
  error_code text,
  input_tokens integer,
  output_tokens integer,
  estimated_usd numeric(12,6) not null default 0 check (estimated_usd >= 0),
  actual_usd numeric(12,6) check (actual_usd is null or actual_usd >= 0),
  month_start date not null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index ai_usage_events_month on public.ai_usage_events(month_start, feature);
create index ai_usage_events_user on public.ai_usage_events(user_id, created_at desc);
create index ai_usage_events_inflight on public.ai_usage_events(feature, scope_key, request_hash) where status='pending';

create table public.ai_response_cache (
  feature text not null,
  scope_key text not null,
  request_hash text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  model text not null,
  result jsonb not null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (feature, scope_key, request_hash)
);

alter table public.ai_settings enable row level security;
alter table public.ai_usage_events enable row level security;
alter table public.ai_response_cache enable row level security;
revoke all on public.ai_settings, public.ai_usage_events, public.ai_response_cache from public, anon, authenticated;
grant select on public.ai_settings, public.ai_usage_events to authenticated;
-- Cache tidak pernah dibaca langsung: hanya lewat ai_begin yang memeriksa scope.
create policy ai_settings_read on public.ai_settings for select to authenticated using (public.is_super_admin());
create policy ai_usage_read on public.ai_usage_events for select to authenticated using (user_id=(select auth.uid()) or public.is_super_admin());

-- Bulan anggaran mengikuti WIB (sama dengan periode laporan).
create or replace function public.ai_month_start() returns date
language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'Asia/Jakarta')::date
$$;

-- Scope yang boleh dipakai pemanggil untuk satu fitur. Sumber kebenaran role & tim = profiles/teams.
-- deep_insight (data akun sosial tim Sosmed):
--   super_admin (SPV) -> 'division'; leader tim Sosmed -> 'team:<team_id>'; lainnya ditolak.
-- Fitur baru menambah cabang di sini (migration terpisah) dengan aturan least privilege.
create or replace function public.ai_allowed_scope(p_feature text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare r text; t uuid; slug text;
begin
  select p.role::text, p.team_id into r, t from public.profiles p where p.id=(select auth.uid()) and p.active and not coalesce(p.qa_only,false);
  if r is null then return null; end if;
  if p_feature='deep_insight' then
    if r='super_admin' then return 'division'; end if;
    if r='leader' and t is not null then
      select tm.slug into slug from public.teams tm where tm.id=t;
      if slug='sosmed' then return 'team:'||t::text; end if;
    end if;
    return null;
  end if;
  return null;
end $$;

create or replace function public.ai_begin(p_feature text, p_scope_key text, p_request_hash text, p_model text, p_estimated_usd numeric)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  allowed text; prof record; s public.ai_settings; g public.ai_settings;
  m date := public.ai_month_start();
  c public.ai_response_cache; n int; spent numeric; new_id uuid;
begin
  allowed := public.ai_allowed_scope(p_feature);
  if uid is null or allowed is null or allowed <> p_scope_key then
    return jsonb_build_object('status','forbidden');
  end if;
  if p_request_hash !~ '^[0-9a-f]{64}$' or p_estimated_usd is null or p_estimated_usd < 0 or p_estimated_usd > 5
     or length(coalesce(p_model,'')) not between 1 and 80 then
    return jsonb_build_object('status','invalid');
  end if;
  select * into g from public.ai_settings where feature='global';
  select * into s from public.ai_settings where feature=p_feature;
  if s.feature is null or not s.enabled or (g.feature is not null and not g.enabled) then
    return jsonb_build_object('status','disabled');
  end if;
  select p.role::text as role, p.team_id into prof from public.profiles p where p.id=uid;

  -- Cache bersama: hanya untuk scope, data, dan periode yang identik (request_hash).
  select * into c from public.ai_response_cache
   where feature=p_feature and scope_key=p_scope_key and request_hash=p_request_hash and expires_at>now();
  if c.feature is not null then
    insert into public.ai_usage_events(feature,user_id,role,team_id,scope_key,request_hash,model,status,month_start,finished_at)
    values (p_feature,uid,prof.role,prof.team_id,p_scope_key,p_request_hash,c.model,'cache_hit',m,now());
    return jsonb_build_object('status','cached','result',c.result,'model',c.model,'created_at',c.created_at);
  end if;

  -- Serialisasi per fitur+bulan agar cek anggaran dan reservasi atomik.
  perform pg_advisory_xact_lock(hashtext('ai-budget:'||p_feature), (extract(year from m)*100+extract(month from m))::int);

  if exists (select 1 from public.ai_usage_events where feature=p_feature and scope_key=p_scope_key
             and request_hash=p_request_hash and status='pending' and created_at>now()-interval '2 minutes') then
    return jsonb_build_object('status','in_progress');
  end if;

  select count(*) into n from public.ai_usage_events where user_id=uid and feature=p_feature
    and status in ('pending','success','error') and created_at>now()-interval '1 hour';
  if n >= s.user_hourly_limit then return jsonb_build_object('status','rate_limited','window','hour'); end if;
  select count(*) into n from public.ai_usage_events where user_id=uid and feature=p_feature
    and status in ('pending','success','error') and created_at>now()-interval '24 hours';
  if n >= s.user_daily_limit then return jsonb_build_object('status','rate_limited','window','day'); end if;

  select count(*) into n from public.ai_usage_events where feature=p_feature and month_start=m and status in ('pending','success','error');
  if s.monthly_request_cap is not null and n >= s.monthly_request_cap then
    return jsonb_build_object('status','budget_exceeded','reason','request_cap');
  end if;
  -- Biaya dihitung konservatif: max(estimasi reservasi, biaya terhitung). Tanpa refund untuk error/timeout.
  if s.monthly_budget_usd is not null then
    select coalesce(sum(greatest(estimated_usd, coalesce(actual_usd,0))),0) into spent from public.ai_usage_events
      where feature=p_feature and month_start=m and status in ('pending','success','error');
    if spent + p_estimated_usd > s.monthly_budget_usd then
      return jsonb_build_object('status','budget_exceeded','reason','feature_budget');
    end if;
  end if;
  if g.monthly_budget_usd is not null then
    select coalesce(sum(greatest(estimated_usd, coalesce(actual_usd,0))),0) into spent from public.ai_usage_events
      where month_start=m and status in ('pending','success','error');
    if spent + p_estimated_usd > g.monthly_budget_usd then
      return jsonb_build_object('status','budget_exceeded','reason','global_budget');
    end if;
  end if;

  insert into public.ai_usage_events(feature,user_id,role,team_id,scope_key,request_hash,model,status,estimated_usd,month_start)
  values (p_feature,uid,prof.role,prof.team_id,p_scope_key,p_request_hash,p_model,'pending',p_estimated_usd,m)
  returning id into new_id;
  return jsonb_build_object('status','reserved','id',new_id);
end $$;

create or replace function public.ai_finish(p_id uuid, p_success boolean, p_error_code text, p_input_tokens integer,
  p_output_tokens integer, p_actual_usd numeric, p_result jsonb)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare e public.ai_usage_events; ttl int;
begin
  select * into e from public.ai_usage_events where id=p_id and user_id=(select auth.uid()) and status='pending'
    and created_at>now()-interval '10 minutes' for update;
  if e.id is null then return false; end if;
  update public.ai_usage_events set
    status=case when p_success then 'success' else 'error' end,
    error_code=left(p_error_code,60),
    input_tokens=greatest(p_input_tokens,0), output_tokens=greatest(p_output_tokens,0),
    actual_usd=case when p_actual_usd is null or p_actual_usd<0 then null else least(p_actual_usd,5) end,
    finished_at=now()
  where id=e.id;
  if p_success and p_result is not null and octet_length(p_result::text) <= 64000 then
    select cache_ttl_hours into ttl from public.ai_settings where feature=e.feature;
    if coalesce(ttl,0) > 0 then
      insert into public.ai_response_cache(feature,scope_key,request_hash,model,result,created_by,expires_at)
      values (e.feature,e.scope_key,e.request_hash,e.model,p_result,e.user_id,now()+make_interval(hours=>ttl))
      on conflict (feature,scope_key,request_hash) do update
        set model=excluded.model,result=excluded.result,created_by=excluded.created_by,created_at=now(),expires_at=excluded.expires_at;
    end if;
  end if;
  return true;
end $$;

-- Pengaturan & monitoring hanya SPV (super_admin).
create or replace function public.ai_settings_update(p_feature text, p_enabled boolean, p_monthly_budget_usd numeric,
  p_monthly_request_cap integer, p_user_hourly_limit integer, p_user_daily_limit integer)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Hanya SPV yang dapat mengubah pengaturan AI'; end if;
  update public.ai_settings set enabled=p_enabled, monthly_budget_usd=p_monthly_budget_usd,
    monthly_request_cap=p_monthly_request_cap, user_hourly_limit=p_user_hourly_limit, user_daily_limit=p_user_daily_limit,
    updated_by=(select auth.uid()), updated_at=now()
  where feature=p_feature;
  if not found then raise exception 'Fitur AI tidak dikenal'; end if;
end $$;

create or replace function public.ai_usage_summary(p_month date default null)
returns table(feature text, user_id uuid, nickname text, role text, team_slug text, paid_requests bigint,
  cache_hits bigint, errors bigint, input_tokens bigint, output_tokens bigint, cost_usd numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Hanya SPV yang dapat melihat pemakaian AI'; end if;
  return query
  select e.feature, e.user_id, coalesce(p.nickname,p.full_name)::text, e.role, t.slug::text,
    count(*) filter (where e.status in ('pending','success','error')),
    count(*) filter (where e.status='cache_hit'),
    count(*) filter (where e.status='error'),
    coalesce(sum(e.input_tokens),0)::bigint, coalesce(sum(e.output_tokens),0)::bigint,
    coalesce(sum(greatest(e.estimated_usd,coalesce(e.actual_usd,0))) filter (where e.status in ('pending','success','error')),0)
  from public.ai_usage_events e
  left join public.profiles p on p.id=e.user_id
  left join public.teams t on t.id=e.team_id
  where e.month_start=coalesce(p_month, public.ai_month_start())
  group by e.feature, e.user_id, p.nickname, p.full_name, e.role, t.slug
  order by 11 desc;
end $$;

revoke all on function public.ai_month_start(), public.ai_allowed_scope(text),
  public.ai_begin(text,text,text,text,numeric), public.ai_finish(uuid,boolean,text,integer,integer,numeric,jsonb),
  public.ai_settings_update(text,boolean,numeric,integer,integer,integer), public.ai_usage_summary(date) from public, anon;
grant execute on function public.ai_month_start(), public.ai_allowed_scope(text),
  public.ai_begin(text,text,text,text,numeric), public.ai_finish(uuid,boolean,text,integer,integer,numeric,jsonb),
  public.ai_settings_update(text,boolean,numeric,integer,integer,integer), public.ai_usage_summary(date) to authenticated;
