-- Stub minimal Supabase (auth schema + roles + storage) agar migrasi & uji RLS
-- bisa dijalankan di Postgres biasa. TIDAK dijalankan di Supabase.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

-- Ekstensi di schema `extensions` seperti Supabase (dipakai fungsi admin_*).
create schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------- auth ----------
create schema auth;
create table auth.users (
  id                     uuid primary key,
  email                  text,
  instance_id            uuid,
  aud                    text,
  role                   text,
  encrypted_password     text,
  email_confirmed_at     timestamptz,
  raw_app_meta_data      jsonb,
  raw_user_meta_data     jsonb,
  created_at             timestamptz,
  updated_at             timestamptz,
  confirmation_token     text,
  recovery_token         text,
  email_change_token_new text,
  email_change           text,
  banned_until           timestamptz
);
create table auth.identities (
  id              uuid primary key,
  user_id         uuid not null references auth.users(id) on delete cascade,
  provider_id     text not null,
  identity_data   jsonb not null,
  provider        text not null,
  last_sign_in_at timestamptz,
  created_at      timestamptz,
  updated_at      timestamptz
);
create table auth.sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz default now()
);
create table auth.refresh_tokens (
  id          bigserial primary key,
  token       text,
  user_id     varchar(255),
  session_id  uuid references auth.sessions(id) on delete cascade,
  revoked     boolean default false
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;

-- ---------- storage (meniru struktur Supabase Storage seperlunya) ----------
create schema storage;
create table storage.buckets (
  id                 text primary key,
  name               text not null,
  owner              uuid,
  public             boolean default false,
  file_size_limit    bigint,
  allowed_mime_types text[],
  created_at         timestamptz default now(),
  updated_at         timestamptz default now()
);
create table storage.objects (
  id               uuid primary key default gen_random_uuid(),
  bucket_id        text references storage.buckets(id),
  name             text,
  owner            uuid,
  owner_id         text,
  metadata         jsonb,
  created_at       timestamptz default now(),
  updated_at       timestamptz default now(),
  last_accessed_at timestamptz default now(),
  unique (bucket_id, name)
);
create function storage.foldername(name text) returns text[]
language plpgsql immutable as $$
declare _parts text[];
begin
  select string_to_array(name, '/') into _parts;
  return _parts[1:array_length(_parts, 1) - 1];
end $$;
alter table storage.buckets enable row level security;
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;

-- ---------- Hak default Supabase di schema public ----------
-- Supabase memberi anon/authenticated/service_role hak atas objek baru di
-- schema public. Ditiru di sini supaya uji "anon tidak bisa apa-apa" bermakna.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Stub Supabase Vault + auth.sessions.not_after (dipakai migrasi v4_web_push), agar uji RLS lokal bisa jalan.
create schema if not exists vault;
create table if not exists vault.secrets(id uuid primary key default gen_random_uuid(), name text unique, secret text, description text, created_at timestamptz default now(), updated_at timestamptz default now(), not_after timestamptz);
create or replace view vault.decrypted_secrets as select s.*, s.secret as decrypted_secret from vault.secrets s;
create or replace function vault.create_secret(new_secret text, new_name text default null, new_description text default '') returns uuid language sql as $$ insert into vault.secrets(name, secret, description) values (new_name, new_secret, new_description) returning id $$;
create or replace function vault.update_secret(secret_id uuid, new_secret text default null, new_name text default null, new_description text default null) returns void language sql as $$ update vault.secrets set secret = coalesce(new_secret, secret) where id = secret_id $$;
create table if not exists auth.sessions(id uuid primary key default gen_random_uuid(), user_id uuid);
alter table auth.sessions add column if not exists not_after timestamptz;

-- Stub publikasi Supabase Realtime (dipakai migrasi notification_sound).
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;

-- Minimal broadcast storage for SQL integration tests only, not a WebSocket server.
create schema realtime;
create table realtime.messages (
  id uuid primary key default gen_random_uuid(), topic text not null,
  extension text not null, event text, payload jsonb, private boolean default true,
  inserted_at timestamp default (clock_timestamp() at time zone 'UTC')
);
alter table realtime.messages enable row level security;
grant usage on schema realtime to authenticated, anon;
grant select on realtime.messages to authenticated, anon;
create function realtime.topic() returns text language sql stable as $$
  select nullif(current_setting('realtime.topic',true),'')
$$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
returns void language plpgsql as $$
begin
  perform set_config('realtime.topic',topic,true);
  insert into realtime.messages(payload,event,topic,private,extension)
  values(payload,event,topic,private,'broadcast');
end $$;
