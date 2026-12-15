-- Creative AI: ruang kerja AI pribadi per user, kuota harian setara, dan anggaran bulanan.
-- ADDITIVE: tidak mengubah KPI, role, policy, atau data bisnis. Memakai ledger ai_usage_events
-- dan ai_settings yang sudah ada (feature 'creative_ai').
-- Prinsip:
--   * Isi percakapan & memory hanya terbaca pemiliknya (RLS). SPV/Leader tidak punya pengecualian.
--   * Pesan, reservasi kuota, dan rekonsiliasi hanya ditulis server (service_role).

-- ---------- Pengaturan ----------
-- user_daily_limit = batas chat harian; monthly_budget_usd = anggaran Creative AI.
insert into public.ai_settings(feature,enabled,monthly_budget_usd,monthly_request_cap,user_hourly_limit,user_daily_limit,cache_ttl_hours)
values ('creative_ai',true,5,null,20,20,0)
on conflict (feature) do nothing;

-- Tarif USD per 1 juta token. Sumber: developers.openai.com/api/docs/models (dicek 15 Des 2026).
create table public.ai_creative_models (
  model text primary key check (length(model) between 1 and 80),
  label text not null,
  input_usd numeric(10,4) not null check (input_usd > 0),
  cached_usd numeric(10,4) not null check (cached_usd >= 0),
  output_usd numeric(10,4) not null check (output_usd > 0),
  enabled boolean not null default true,
  price_verified_at date not null
);
insert into public.ai_creative_models(model,label,input_usd,cached_usd,output_usd,enabled,price_verified_at) values
  ('gpt-5.4-mini-2026-03-17','GPT-5.4 mini',0.75,0.075,4.50,true,'2026-12-15'),
  ('gpt-5.4-nano','GPT-5.4 nano',0.20,0.02,1.25,true,'2026-12-15');

create table public.ai_creative_settings (
  id boolean primary key default true check (id),
  daily_token_limit integer not null default 60000 check (daily_token_limit between 0 and 5000000),
  global_daily_chat_limit integer check (global_daily_chat_limit is null or global_daily_chat_limit between 0 and 100000),
  max_input_chars integer not null default 4000 check (max_input_chars between 200 and 12000),
  max_output_tokens integer not null default 900 check (max_output_tokens between 200 and 4000),
  max_request_tokens integer not null default 12000 check (max_request_tokens between 4000 and 60000),
  main_model text not null default 'gpt-5.4-mini-2026-03-17' references public.ai_creative_models(model),
  light_model text not null default 'gpt-5.4-nano' references public.ai_creative_models(model),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.ai_creative_settings(id) values (true);

-- Kuota khusus per user; null = ikut default seluruh user.
create table public.ai_creative_user_limits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default true,
  daily_chat_limit integer check (daily_chat_limit is null or daily_chat_limit between 0 and 10000),
  daily_token_limit integer check (daily_token_limit is null or daily_token_limit between 0 and 5000000),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.ai_creative_budget_alerts (
  month_start date not null,
  threshold integer not null check (threshold in (70,90,100)),
  created_at timestamptz not null default now(),
  primary key (month_start, threshold)
);

-- ---------- Data pribadi ----------
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Percakapan baru' check (length(btrim(title)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  archived_at timestamptz,
  metadata jsonb not null default '{}',
  unique (id, user_id)
);
create index ai_conversations_owner on public.ai_conversations(user_id, last_message_at desc);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null,
  role text not null check (role in ('user','assistant')),
  content text not null default '' check (length(content) <= 40000),
  blocks jsonb not null default '[]',
  suggestions jsonb not null default '[]',
  context_snapshot jsonb,
  source_references jsonb not null default '[]',
  -- Role & tim saat jawaban dibuat; jawaban di luar akses terkini disembunyikan oleh RLS.
  access_scope text,
  model text,
  request_id uuid,
  generation_status text not null default 'complete'
    check (generation_status in ('streaming','complete','cancelled','error','superseded')),
  error_code text,
  created_at timestamptz not null default clock_timestamp(),
  -- FK gabungan: pesan tidak mungkin menempel pada percakapan milik user lain.
  foreign key (conversation_id, user_id) references public.ai_conversations(id, user_id) on delete cascade,
  check (role = 'user' or access_scope is not null)
);
create index ai_messages_thread on public.ai_messages(conversation_id, created_at);
create index ai_messages_owner on public.ai_messages(user_id);

create table public.ai_conversation_summaries (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null unique,
  user_id uuid not null,
  summary text not null check (length(summary) <= 4000),
  summarized_until timestamptz not null,
  access_scope text not null,
  updated_at timestamptz not null default now(),
  foreign key (conversation_id, user_id) references public.ai_conversations(id, user_id) on delete cascade
);

create table public.ai_user_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('format','bahasa','pekerjaan','kendala','workflow','tujuan','strategi','lainnya')),
  content text not null check (length(btrim(content)) between 3 and 300),
  content_hash text not null default '',
  origin text not null default 'manual' check (origin in ('manual','auto')),
  relevance smallint not null default 80 check (relevance between 0 and 100),
  status text not null default 'active' check (status in ('active','paused')),
  source_conversation_id uuid references public.ai_conversations(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, content_hash)
);
create index ai_user_memories_source on public.ai_user_memories(source_conversation_id) where source_conversation_id is not null;

-- Sidik (hash) memory yang dihapus: mencegah penyimpanan otomatis ulang. Tidak menyimpan isinya.
create table public.ai_memory_tombstones (
  user_id uuid not null references public.profiles(id) on delete cascade,
  content_hash text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, content_hash)
);

create table public.ai_user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  memory_enabled boolean not null default true,
  preferences jsonb not null default '{}' check (octet_length(preferences::text) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Ledger (kolom tambahan, nullable) ----------
alter table public.ai_usage_events
  add column request_id uuid,
  add column conversation_id uuid references public.ai_conversations(id) on delete set null,
  add column day_wib date,
  add column reserved_tokens integer check (reserved_tokens is null or reserved_tokens >= 0),
  add column reserved_usd numeric(12,6) check (reserved_usd is null or reserved_usd >= 0),
  add column api_calls integer,
  add column latency_ms integer,
  add column usage_detail jsonb,
  add column usage_source text check (usage_source is null or usage_source in ('provider','estimated','reserved')),
  add column counts_quota boolean not null default true,
  add column cancel_requested_at timestamptz;
create unique index ai_usage_events_request on public.ai_usage_events(feature, user_id, request_id) where request_id is not null;
create index ai_usage_events_creative_day on public.ai_usage_events(user_id, day_wib) where feature = 'creative_ai';
create index ai_usage_events_conversation on public.ai_usage_events(conversation_id) where conversation_id is not null;

-- ---------- Fungsi bantu ----------
create or replace function public.creative_ai_day(p_at timestamptz default now()) returns date
language sql stable set search_path = '' as $$ select (p_at at time zone 'Asia/Jakarta')::date $$;
create or replace function public.creative_ai_month(p_at timestamptz default now()) returns date
language sql stable set search_path = '' as $$ select date_trunc('month', p_at at time zone 'Asia/Jakarta')::date $$;

-- Akun internal aktif, bukan QA-only.
create or replace function public.creative_ai_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active and not coalesce(p.qa_only,false))
$$;
create or replace function public.creative_ai_spv() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active and not coalesce(p.qa_only,false) and p.role::text='super_admin')
$$;
create or replace function public.creative_ai_scope_for(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select p.role::text||':'||coalesce(p.team_id::text,'-') from public.profiles p where p.id=p_user and p.active and not coalesce(p.qa_only,false)
$$;
-- Jawaban lama hanya terlihat bila cakupannya masih tercakup oleh role & tim saat ini.
create or replace function public.creative_ai_scope_visible(p_scope text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
      when p_scope is null then true
      when p.role::text='super_admin' then true
      when p.role::text='leader' then p_scope in ('leader:'||coalesce(p.team_id::text,'-'), 'member:'||coalesce(p.team_id::text,'-'))
      else p_scope = 'member:'||coalesce(p.team_id::text,'-') end
    from public.profiles p where p.id=(select auth.uid()) and p.active and not coalesce(p.qa_only,false)), false)
$$;
create or replace function public.creative_ai_memory_hash(p_text text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(btrim(regexp_replace(lower(p_text),'[^[:alnum:]]+',' ','g')),'UTF8')),'hex')
$$;

-- ---------- Trigger ----------
create or replace function public.creative_ai_memory_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.content := btrim(regexp_replace(new.content,'\s+',' ','g'));
  new.content_hash := public.creative_ai_memory_hash(new.content);
  new.updated_at := now();
  if tg_op='INSERT' then
    if (select count(*) from public.ai_user_memories m where m.user_id=new.user_id) >= 100 then
      raise exception 'Batas 100 memory tercapai';
    end if;
  elsif new.user_id<>old.user_id then
    raise exception 'Pemilik memory tidak dapat diubah';
  end if;
  if new.origin='manual' then
    delete from public.ai_memory_tombstones t where t.user_id=new.user_id and t.content_hash=new.content_hash;
  end if;
  return new;
end $$;
create trigger ai_user_memories_before before insert or update on public.ai_user_memories
  for each row execute function public.creative_ai_memory_before();

-- Hapus/koreksi: catat hash lama dan buang ringkasan percakapan asal agar tidak muncul kembali.
create or replace function public.creative_ai_memory_after() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' and new.content_hash=old.content_hash then return null; end if;
  insert into public.ai_memory_tombstones(user_id,content_hash)
    select old.user_id, old.content_hash where exists(select 1 from public.profiles p where p.id=old.user_id)
    on conflict do nothing;
  delete from public.ai_conversation_summaries s where s.user_id=old.user_id and s.conversation_id=old.source_conversation_id;
  return null;
end $$;
create trigger ai_user_memories_after after update or delete on public.ai_user_memories
  for each row execute function public.creative_ai_memory_after();

create or replace function public.creative_ai_touch() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger ai_conversations_touch before update on public.ai_conversations for each row execute function public.creative_ai_touch();
create trigger ai_user_settings_touch before update on public.ai_user_settings for each row execute function public.creative_ai_touch();

-- Baris ledger Creative AI hanya boleh diubah server. Tanpa ini RPC ai_finish (dapat dipanggil
-- user) bisa dipakai memalsukan token reservasi miliknya sendiri.
create or replace function public.creative_ai_ledger_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.feature='creative_ai' and current_user<>'service_role' then
    -- Satu-satunya perubahan lain yang sah: FK ON DELETE SET NULL saat percakapan dihapus.
    if new.conversation_id is null and (to_jsonb(new)-'conversation_id')=(to_jsonb(old)-'conversation_id') then return new; end if;
    raise exception 'Catatan pemakaian Creative AI hanya dapat diubah server';
  end if;
  return new;
end $$;
create trigger ai_usage_events_creative_guard before update on public.ai_usage_events
  for each row execute function public.creative_ai_ledger_guard();

-- ---------- RLS ----------
do $$ declare t text; begin
  foreach t in array array['ai_creative_models','ai_creative_settings','ai_creative_user_limits','ai_creative_budget_alerts',
    'ai_conversations','ai_messages','ai_conversation_summaries','ai_user_memories','ai_memory_tombstones','ai_user_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select,insert,update,delete on public.%I to service_role', t);
  end loop;
end $$;
grant select,insert,update on public.ai_usage_events to service_role;
grant select on public.ai_settings to service_role;

grant select, delete on public.ai_conversations to authenticated;
grant update(title, archived_at) on public.ai_conversations to authenticated;
grant select on public.ai_messages, public.ai_conversation_summaries to authenticated;
grant select, delete on public.ai_user_memories to authenticated;
grant insert(user_id, category, content), update(category, content, status) on public.ai_user_memories to authenticated;
grant select on public.ai_user_settings to authenticated;
-- user_id ikut karena upsert PostgREST menulis ulang kolom kunci; policy WITH CHECK tetap mengunci pemilik.
grant insert(user_id, memory_enabled, preferences), update(user_id, memory_enabled, preferences) on public.ai_user_settings to authenticated;
grant select on public.ai_creative_models, public.ai_creative_settings, public.ai_creative_user_limits, public.ai_creative_budget_alerts to authenticated;

create policy ai_conversations_own_read on public.ai_conversations for select to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member()));
create policy ai_conversations_own_update on public.ai_conversations for update to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member())) with check (user_id=(select auth.uid()));
create policy ai_conversations_own_delete on public.ai_conversations for delete to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member()));
create policy ai_messages_own_read on public.ai_messages for select to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member()) and public.creative_ai_scope_visible(access_scope));
create policy ai_summaries_own_read on public.ai_conversation_summaries for select to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member()) and public.creative_ai_scope_visible(access_scope));
create policy ai_memories_own_read on public.ai_user_memories for select to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member()));
create policy ai_memories_own_insert on public.ai_user_memories for insert to authenticated
  with check (user_id=(select auth.uid()) and (select public.creative_ai_member()) and origin='manual');
create policy ai_memories_own_update on public.ai_user_memories for update to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member())) with check (user_id=(select auth.uid()));
create policy ai_memories_own_delete on public.ai_user_memories for delete to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member()));
create policy ai_user_settings_own_read on public.ai_user_settings for select to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member()));
create policy ai_user_settings_own_insert on public.ai_user_settings for insert to authenticated
  with check (user_id=(select auth.uid()) and (select public.creative_ai_member()));
create policy ai_user_settings_own_update on public.ai_user_settings for update to authenticated
  using (user_id=(select auth.uid()) and (select public.creative_ai_member())) with check (user_id=(select auth.uid()));
create policy ai_creative_models_spv on public.ai_creative_models for select to authenticated using ((select public.creative_ai_spv()));
create policy ai_creative_settings_spv on public.ai_creative_settings for select to authenticated using ((select public.creative_ai_spv()));
create policy ai_creative_limits_spv on public.ai_creative_user_limits for select to authenticated using ((select public.creative_ai_spv()));
create policy ai_creative_alerts_spv on public.ai_creative_budget_alerts for select to authenticated using ((select public.creative_ai_spv()));
-- Biaya & token Creative AI tidak terbaca Staff/Leader, termasuk lewat REST langsung.
create policy ai_usage_creative_spv_only on public.ai_usage_events as restrictive for select to authenticated
  using (feature<>'creative_ai' or (select public.creative_ai_spv()));

-- ---------- Kuota ----------
create or replace function public.creative_ai_state(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s public.ai_settings; c public.ai_creative_settings; l public.ai_creative_user_limits; g public.ai_settings;
  chats int; tokens bigint; spent numeric; hour_chats int; all_chats int; d date := public.creative_ai_day();
begin
  select * into s from public.ai_settings where feature='creative_ai';
  select * into g from public.ai_settings where feature='global';
  select * into c from public.ai_creative_settings where id;
  select * into l from public.ai_creative_user_limits where user_id=p_user;
  select count(*) filter (where counts_quota), coalesce(sum(coalesce(input_tokens+output_tokens,reserved_tokens,0)),0)
    into chats, tokens from public.ai_usage_events where feature='creative_ai' and user_id=p_user and day_wib=d;
  select count(*) into hour_chats from public.ai_usage_events
    where feature='creative_ai' and user_id=p_user and created_at>now()-interval '1 hour';
  select count(*) into all_chats from public.ai_usage_events where feature='creative_ai' and day_wib=d and counts_quota;
  select coalesce(sum(estimated_usd),0) into spent from public.ai_usage_events where feature='creative_ai' and month_start=public.creative_ai_month();
  return jsonb_build_object(
    'enabled', coalesce(s.enabled,false) and coalesce(g.enabled,true), 'user_enabled', coalesce(l.enabled,true),
    'chats', chats, 'chat_limit', coalesce(l.daily_chat_limit,s.user_daily_limit,0),
    'tokens', tokens, 'token_limit', coalesce(l.daily_token_limit,c.daily_token_limit,0),
    'hour_chats', hour_chats, 'hour_limit', coalesce(s.user_hourly_limit,0),
    'all_chats', all_chats, 'all_limit', c.global_daily_chat_limit,
    'spent', spent, 'budget', s.monthly_budget_usd);
end $$;

-- Ringkasan kuota untuk user sendiri: tanpa biaya dan tanpa angka token.
create or replace function public.creative_ai_quota() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q jsonb; tl numeric; reason text;
begin
  if not public.creative_ai_member() then return null; end if;
  q := public.creative_ai_state((select auth.uid()));
  tl := (q->>'token_limit')::numeric;
  reason := case
    when not (q->>'enabled')::boolean then 'paused'
    when not (q->>'user_enabled')::boolean then 'user_disabled'
    when (q->>'chats')::int >= (q->>'chat_limit')::int then 'daily_chat'
    when (q->>'tokens')::numeric + 3000 > tl then 'daily_token'
    when (q->>'all_limit') is not null and (q->>'all_chats')::int >= (q->>'all_limit')::int then 'global_daily'
    when (q->>'budget') is null or (q->>'spent')::numeric >= (q->>'budget')::numeric then 'budget' end;
  return jsonb_build_object('used',(q->>'chats')::int,'limit',(q->>'chat_limit')::int,
    'remaining',greatest(0,(q->>'chat_limit')::int-(q->>'chats')::int),
    'capacity_pct', case when tl>0 then least(100,round((q->>'tokens')::numeric/tl*100)) else 100 end,
    'blocked',reason);
end $$;

create or replace function public.creative_ai_alert(p_month date, p_threshold int, p_spent numeric, p_budget numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ai_creative_budget_alerts(month_start,threshold) values (p_month,p_threshold) on conflict do nothing;
  if found then
    insert into public.notifications(user_id,kind,title,body,link)
    select p.id,'ai_budget', case p_threshold when 70 then 'Anggaran Creative AI terpakai 70%' when 90 then 'Anggaran Creative AI terpakai 90%' else 'Anggaran Creative AI bulan ini habis' end,
      'Estimasi terpakai $'||to_char(p_spent,'FM999990.00')||' dari $'||to_char(p_budget,'FM999990.00')||'.', '/preview-dashboard/creative-ai-management'
    from public.profiles p where p.role::text='super_admin' and p.active and not coalesce(p.qa_only,false);
  end if;
end $$;

-- Reservasi atomik sebelum panggilan OpenAI. Satu kunci untuk seluruh Creative AI, jadi request
-- bersamaan (banyak tab/user) tidak dapat melewati batas user maupun anggaran bersama.
create or replace function public.creative_ai_reserve(p_user uuid, p_request uuid, p_conversation uuid, p_model text, p_operation text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare prof record; c public.ai_creative_settings; mdl public.ai_creative_models; light public.ai_creative_models; g public.ai_settings; q jsonb;
  m date := public.creative_ai_month(); remaining bigint; grant_tokens int; out_max int; est numeric; in_rate numeric; out_rate numeric;
  spent numeric; budget numeric; total_spent numeric; new_id uuid;
begin
  if current_user<>'service_role' then raise exception 'Tidak berwenang'; end if;
  if p_request is null or p_operation not in ('chat','regenerate') then return jsonb_build_object('status','invalid'); end if;
  perform pg_advisory_xact_lock(hashtext('ai-budget:creative_ai'), 0);
  select p.role::text as role, p.team_id into prof from public.profiles p where p.id=p_user and p.active and not coalesce(p.qa_only,false);
  if prof.role is null then return jsonb_build_object('status','forbidden'); end if;
  if p_conversation is not null and not exists(select 1 from public.ai_conversations x where x.id=p_conversation and x.user_id=p_user) then
    return jsonb_build_object('status','forbidden');
  end if;
  if exists(select 1 from public.ai_usage_events where feature='creative_ai' and user_id=p_user and request_id=p_request) then
    return jsonb_build_object('status','duplicate');
  end if;
  -- Reservasi yatim (server mati di tengah jalan): tutup, biaya & token reservasi tetap dihitung.
  update public.ai_usage_events set status='error', error_code='stale', usage_source='reserved', finished_at=now()
    where feature='creative_ai' and user_id=p_user and status='pending' and created_at<now()-interval '2 minutes';
  if exists(select 1 from public.ai_usage_events where feature='creative_ai' and user_id=p_user and status='pending') then
    return jsonb_build_object('status','in_progress');
  end if;

  select * into c from public.ai_creative_settings where id;
  select * into g from public.ai_settings where feature='global';
  select * into mdl from public.ai_creative_models where model=p_model and enabled;
  select * into light from public.ai_creative_models where model=c.light_model;
  if mdl.model is null then return jsonb_build_object('status','model_unavailable'); end if;
  q := public.creative_ai_state(p_user);
  if not (q->>'enabled')::boolean then return jsonb_build_object('status','paused'); end if;
  if not (q->>'user_enabled')::boolean then return jsonb_build_object('status','user_disabled'); end if;
  if (q->>'chats')::int >= (q->>'chat_limit')::int then return jsonb_build_object('status','daily_chat'); end if;
  if (q->>'hour_chats')::int >= (q->>'hour_limit')::int then return jsonb_build_object('status','hourly'); end if;
  if (q->>'all_limit') is not null and (q->>'all_chats')::int >= (q->>'all_limit')::int then return jsonb_build_object('status','global_daily'); end if;
  remaining := (q->>'token_limit')::bigint-(q->>'tokens')::bigint;
  if remaining < 3000 then return jsonb_build_object('status','daily_token'); end if;
  grant_tokens := least(remaining, c.max_request_tokens);

  -- Estimasi terburuk: dua putaran output penuh, sisanya input tanpa diskon cache.
  in_rate := greatest(mdl.input_usd, light.input_usd); out_rate := greatest(mdl.output_usd, light.output_usd);
  out_max := least(grant_tokens, c.max_output_tokens*2);
  est := ((grant_tokens-out_max)*in_rate + out_max*out_rate)/1000000;
  spent := (q->>'spent')::numeric; budget := (q->>'budget')::numeric;
  if budget is null then return jsonb_build_object('status','budget'); end if;   -- tanpa anggaran = berhenti, bukan tanpa batas
  if spent+est > budget then
    if budget>0 then perform public.creative_ai_alert(m,100,spent,budget); end if;
    return jsonb_build_object('status','budget');
  end if;
  if g.monthly_budget_usd is not null then
    select coalesce(sum(greatest(estimated_usd,coalesce(actual_usd,0))),0) into total_spent from public.ai_usage_events
      where month_start=m and status in ('pending','success','error');
    if total_spent+est > g.monthly_budget_usd then return jsonb_build_object('status','budget'); end if;
  end if;

  insert into public.ai_usage_events(feature,user_id,role,team_id,scope_key,request_hash,model,status,estimated_usd,reserved_usd,reserved_tokens,
    month_start,day_wib,request_id,conversation_id,operation)
  values ('creative_ai',p_user,prof.role,prof.team_id,'user:'||p_user::text,encode(sha256(convert_to(p_request::text,'UTF8')),'hex'),
    p_model,'pending',est,est,grant_tokens,m,public.creative_ai_day(),p_request,p_conversation,p_operation)
  returning id into new_id;
  return jsonb_build_object('status','reserved','id',new_id,'grant_tokens',grant_tokens,'max_output_tokens',c.max_output_tokens,
    'scope',public.creative_ai_scope_for(p_user));
end $$;

-- Rekonsiliasi: biaya dihitung database dari tarif tersimpan. p_detail = [{model,input,cached,output,estimated}].
create or replace function public.creative_ai_finish(p_id uuid, p_success boolean, p_error_code text, p_detail jsonb, p_latency_ms integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare e public.ai_usage_events; tin bigint; tout bigint; cost numeric; calls int; guessed boolean; spent numeric; budget numeric; t int;
begin
  if current_user<>'service_role' then raise exception 'Tidak berwenang'; end if;
  perform pg_advisory_xact_lock(hashtext('ai-budget:creative_ai'), 0);
  select * into e from public.ai_usage_events where id=p_id and feature='creative_ai' and (status='pending' or error_code='stale') for update;
  if e.id is null then return false; end if;
  select coalesce(sum(greatest(d.input,0)),0), coalesce(sum(greatest(d.output,0)),0), count(*), coalesce(bool_or(d.estimated),false),
    coalesce(sum((greatest(d.input-least(coalesce(d.cached,0),d.input),0)*coalesce(x.input_usd,mx.i)
      + least(greatest(coalesce(d.cached,0),0),d.input)*coalesce(x.cached_usd,mx.i) + greatest(d.output,0)*coalesce(x.output_usd,mx.o))/1000000),0)
    into tin,tout,calls,guessed,cost
  from jsonb_to_recordset(coalesce(p_detail,'[]')) as d(model text,input bigint,cached bigint,output bigint,estimated boolean)
  left join public.ai_creative_models x on x.model=d.model
  cross join (select max(input_usd) i, max(output_usd) o from public.ai_creative_models) mx;
  update public.ai_usage_events set status=case when p_success then 'success' else 'error' end, error_code=left(p_error_code,60),
    input_tokens=tin, output_tokens=tout, actual_usd=cost, estimated_usd=cost, api_calls=calls, latency_ms=greatest(p_latency_ms,0),
    usage_detail=p_detail, usage_source=case when guessed then 'estimated' else 'provider' end,
    counts_quota=p_success or tin+tout>0, finished_at=now()
  where id=e.id;
  select coalesce(sum(estimated_usd),0) into spent from public.ai_usage_events where feature='creative_ai' and month_start=e.month_start;
  select monthly_budget_usd into budget from public.ai_settings where feature='creative_ai';
  if budget>0 then
    foreach t in array array[70,90,100] loop
      if spent >= budget*t/100 then perform public.creative_ai_alert(e.month_start,t,spent,budget); end if;
    end loop;
  end if;
  return true;
end $$;

-- Memory otomatis: hormati saklar, batas, duplikat, dan memory yang pernah dihapus.
create or replace function public.creative_ai_memory_save(p_user uuid, p_conversation uuid, p_category text, p_content text, p_replace uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare h text := public.creative_ai_memory_hash(p_content); r public.ai_user_memories;
begin
  if current_user<>'service_role' then raise exception 'Tidak berwenang'; end if;
  perform pg_advisory_xact_lock(hashtext('creative-ai-memory'), hashtext(p_user::text));
  if not coalesce((select memory_enabled from public.ai_user_settings where user_id=p_user),true) then return jsonb_build_object('status','disabled'); end if;
  if not exists(select 1 from public.ai_conversations where id=p_conversation and user_id=p_user and archived_at is null) then return jsonb_build_object('status','invalid'); end if;
  if exists(select 1 from public.ai_memory_tombstones where user_id=p_user and content_hash=h) then return jsonb_build_object('status','deleted_before'); end if;
  if exists(select 1 from public.ai_user_memories where user_id=p_user and content_hash=h) then return jsonb_build_object('status','duplicate'); end if;
  if p_replace is not null then
    update public.ai_user_memories set content=p_content, category=p_category, source_conversation_id=p_conversation
      where id=p_replace and user_id=p_user returning * into r;
    if r.id is not null then return jsonb_build_object('status','updated','id',r.id,'content',r.content); end if;
  end if;
  if (select count(*) from public.ai_user_memories where user_id=p_user)>=100 then return jsonb_build_object('status','full'); end if;
  insert into public.ai_user_memories(user_id,category,content,origin,relevance,source_conversation_id)
    values (p_user,p_category,p_content,'auto',50,p_conversation) returning * into r;
  return jsonb_build_object('status','saved','id',r.id,'content',r.content);
end $$;

-- Pencarian judul & isi pesan; SECURITY INVOKER sehingga RLS pemilik tetap berlaku.
create or replace function public.creative_ai_search(p_query text, p_archived boolean default false)
returns table(id uuid, title text, last_message_at timestamptz, archived_at timestamptz, snippet text)
language sql stable security invoker set search_path = '' as $$
  with q as (select '%'||replace(replace(replace(left(btrim(p_query),100),'\','\\'),'%','\%'),'_','\_')||'%' as pat)
  select c.id, c.title, c.last_message_at, c.archived_at,
    (select substr(m.content, greatest(1,position(lower(left(btrim(p_query),100)) in lower(m.content))-30), 110)
       from public.ai_messages m, q where m.conversation_id=c.id and m.generation_status<>'superseded' and m.content ilike q.pat
       order by m.created_at desc limit 1)
  from public.ai_conversations c, q
  where length(btrim(p_query))>=2 and (c.archived_at is not null)=p_archived and c.user_id=(select auth.uid())
    and (c.title ilike q.pat or exists(select 1 from public.ai_messages m where m.conversation_id=c.id and m.generation_status<>'superseded' and m.content ilike q.pat))
  order by c.last_message_at desc limit 40
$$;

-- ---------- Manajemen SPV (tanpa isi percakapan/memory) ----------
create or replace function public.creative_ai_settings_update(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.creative_ai_spv() then raise exception 'Hanya SPV yang dapat mengubah pengaturan Creative AI'; end if;
  if (p->>'monthly_budget_usd')::numeric is null or (p->>'monthly_budget_usd')::numeric not between 0 and 1000 then raise exception 'Anggaran tidak valid'; end if;
  if exists(select 1 from unnest(array[p->>'main_model',p->>'light_model']) x(m) where not exists(select 1 from public.ai_creative_models a where a.model=x.m and a.enabled)) then
    raise exception 'Model tidak diizinkan';
  end if;
  update public.ai_settings set enabled=(p->>'enabled')::boolean, monthly_budget_usd=(p->>'monthly_budget_usd')::numeric,
    user_daily_limit=(p->>'daily_chat_limit')::int, user_hourly_limit=(p->>'hourly_chat_limit')::int, updated_by=(select auth.uid()), updated_at=now()
    where feature='creative_ai';
  update public.ai_creative_settings set daily_token_limit=(p->>'daily_token_limit')::int, global_daily_chat_limit=(p->>'global_daily_chat_limit')::int,
    max_input_chars=(p->>'max_input_chars')::int, max_output_tokens=(p->>'max_output_tokens')::int, max_request_tokens=(p->>'max_request_tokens')::int,
    main_model=p->>'main_model', light_model=p->>'light_model', updated_by=(select auth.uid()), updated_at=now() where id;
  -- Anggaran dinaikkan: peringatan yang belum relevan boleh terkirim lagi.
  delete from public.ai_creative_budget_alerts a where a.month_start=public.creative_ai_month()
    and (p->>'monthly_budget_usd')::numeric*a.threshold/100 > (select coalesce(sum(e.estimated_usd),0) from public.ai_usage_events e where e.feature='creative_ai' and e.month_start=a.month_start);
end $$;

create or replace function public.creative_ai_user_limit_set(p_user uuid, p_enabled boolean, p_chat integer, p_token integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.creative_ai_spv() then raise exception 'Hanya SPV yang dapat mengubah kuota'; end if;
  insert into public.ai_creative_user_limits(user_id,enabled,daily_chat_limit,daily_token_limit,updated_by)
    values (p_user,p_enabled,p_chat,p_token,(select auth.uid()))
  on conflict (user_id) do update set enabled=excluded.enabled,daily_chat_limit=excluded.daily_chat_limit,
    daily_token_limit=excluded.daily_token_limit,updated_by=excluded.updated_by,updated_at=now();
end $$;

create or replace function public.creative_ai_model_set(p_model text, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.creative_ai_spv() then raise exception 'Hanya SPV yang dapat mengatur model'; end if;
  if not p_enabled and exists(select 1 from public.ai_creative_settings where p_model in (main_model,light_model)) then
    raise exception 'Model sedang dipakai sebagai model utama atau ringan';
  end if;
  update public.ai_creative_models set enabled=p_enabled where model=p_model;
  if not found then raise exception 'Model tidak dikenal'; end if;
end $$;

create or replace function public.creative_ai_admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m date := public.creative_ai_month(); d date := public.creative_ai_day(); res jsonb;
begin
  if not public.creative_ai_spv() then raise exception 'Hanya SPV yang dapat melihat pemakaian Creative AI'; end if;
  with ev as (
    select e.*, coalesce(e.input_tokens+e.output_tokens,e.reserved_tokens,0) as tok from public.ai_usage_events e where e.feature='creative_ai'
  ), mon as (select * from ev where month_start=m)
  select jsonb_build_object(
    'month', m, 'day', d,
    'totals', (select jsonb_build_object('requests',count(*),'success',count(*) filter (where status='success'),
       'cancelled',count(*) filter (where error_code='cancelled'),'failed',count(*) filter (where status='error' and error_code is distinct from 'cancelled'),
       'pending',count(*) filter (where status='pending'),'api_calls',coalesce(sum(api_calls),0),'input',coalesce(sum(input_tokens),0),'output',coalesce(sum(output_tokens),0),
       'cost',coalesce(sum(estimated_usd),0),'avg_latency_ms',round(avg(latency_ms))) from mon),
    'today', (select jsonb_build_object('requests',count(*) filter (where counts_quota),'tokens',coalesce(sum(tok),0),'cost',coalesce(sum(estimated_usd),0)) from mon where day_wib=d),
    'users', (select coalesce(jsonb_agg(u order by (u->>'cost')::numeric desc, u->>'name'),'[]') from (
       select jsonb_build_object('id',p.id,'name',coalesce(nullif(p.nickname,''),p.full_name),'role',p.role::text,'team',t.slug,
         'enabled',coalesce(l.enabled,true),'chat_limit',l.daily_chat_limit,'token_limit',l.daily_token_limit,
         'today_chats',(select count(*) from mon x where x.user_id=p.id and x.day_wib=d and x.counts_quota),
         'today_tokens',(select coalesce(sum(x.tok),0) from mon x where x.user_id=p.id and x.day_wib=d),
         'requests',(select count(*) from mon x where x.user_id=p.id),'tokens',(select coalesce(sum(x.tok),0) from mon x where x.user_id=p.id),
         'cost',(select coalesce(sum(x.estimated_usd),0) from mon x where x.user_id=p.id)) u
       from public.profiles p left join public.teams t on t.id=p.team_id left join public.ai_creative_user_limits l on l.user_id=p.id
       where p.active and not coalesce(p.qa_only,false)) s),
    'roles', (select coalesce(jsonb_agg(jsonb_build_object('role',role,'requests',n,'tokens',tk,'cost',c) order by c desc),'[]') from (select role,count(*) n,sum(tok) tk,sum(estimated_usd) c from mon group by role) s),
    'models', (select coalesce(jsonb_agg(jsonb_build_object('model',model,'calls',n,'input',i,'output',o) order by n desc),'[]') from (
       select x.model,count(*) n,sum(x.input) i,sum(x.output) o from mon, jsonb_to_recordset(coalesce(mon.usage_detail,'[]')) as x(model text,input bigint,output bigint) group by x.model) s),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day',day_wib,'requests',n,'tokens',tk,'cost',c) order by day_wib),'[]') from (select day_wib,count(*) filter (where counts_quota) n,sum(tok) tk,sum(estimated_usd) c from ev where day_wib>d-30 group by day_wib) s),
    'monthly', (select coalesce(jsonb_agg(jsonb_build_object('month',month_start,'requests',n,'tokens',tk,'cost',c) order by month_start),'[]') from (select month_start,count(*) filter (where counts_quota) n,sum(tok) tk,sum(estimated_usd) c from ev where month_start>m-interval '12 months' group by month_start) s)
  ) into res;
  return res;
end $$;

-- ---------- Hak eksekusi ----------
revoke all on function public.creative_ai_day(timestamptz), public.creative_ai_month(timestamptz), public.creative_ai_member(), public.creative_ai_spv(),
  public.creative_ai_scope_for(uuid), public.creative_ai_scope_visible(text), public.creative_ai_memory_hash(text), public.creative_ai_memory_before(),
  public.creative_ai_memory_after(), public.creative_ai_touch(), public.creative_ai_ledger_guard(), public.creative_ai_state(uuid), public.creative_ai_quota(),
  public.creative_ai_alert(date,int,numeric,numeric), public.creative_ai_reserve(uuid,uuid,uuid,text,text),
  public.creative_ai_finish(uuid,boolean,text,jsonb,integer), public.creative_ai_memory_save(uuid,uuid,text,text,uuid), public.creative_ai_search(text,boolean),
  public.creative_ai_settings_update(jsonb), public.creative_ai_user_limit_set(uuid,boolean,integer,integer), public.creative_ai_model_set(text,boolean),
  public.creative_ai_admin_overview() from public, anon, authenticated;
grant execute on function public.creative_ai_member(), public.creative_ai_spv(), public.creative_ai_scope_visible(text), public.creative_ai_quota(),
  public.creative_ai_search(text,boolean), public.creative_ai_settings_update(jsonb), public.creative_ai_user_limit_set(uuid,boolean,integer,integer),
  public.creative_ai_model_set(text,boolean), public.creative_ai_admin_overview() to authenticated;
grant execute on function public.creative_ai_day(timestamptz), public.creative_ai_month(timestamptz), public.creative_ai_scope_for(uuid),
  public.creative_ai_memory_hash(text), public.creative_ai_state(uuid), public.creative_ai_alert(date,int,numeric,numeric),
  public.creative_ai_reserve(uuid,uuid,uuid,text,text), public.creative_ai_finish(uuid,boolean,text,jsonb,integer),
  public.creative_ai_memory_save(uuid,uuid,text,text,uuid) to service_role;
