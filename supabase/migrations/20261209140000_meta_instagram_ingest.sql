-- Jalur masuk data Instagram dari Meta Graph API (cron Vercel), menggantikan tarikan Metricool khusus Instagram.
-- Vercel tidak memegang kunci service_role. Route memakai kunci anon + secret; fungsi di bawah memeriksa hash secret,
-- hanya menerima platform instagram, lalu memanggil ingest_metricool (format payload sama).
-- Setelah migrasi: simpan hash secret (lihat docs/meta-instagram-sync.md), tanpa itu fungsi menolak semua panggilan.
-- Rollback: supabase/rollback/20261209140000_meta_instagram_ingest.rollback.sql

create table if not exists public.ingest_secrets (
  name text primary key,
  secret_sha256 text not null check (secret_sha256 ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default now()
);
alter table public.ingest_secrets enable row level security;
revoke all on public.ingest_secrets from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on public.ingest_secrets from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on public.ingest_secrets from authenticated; end if;
end $$;

create or replace function public.ingest_instagram_api(p_secret text, payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_hash text;
  v_res  jsonb;
  a      jsonb;
  v_date date;
begin
  select secret_sha256 into v_hash from public.ingest_secrets where name = 'meta_instagram';
  if v_hash is null or p_secret is null or length(p_secret) < 16
     or encode(sha256(convert_to(p_secret, 'utf8')), 'hex') <> v_hash then
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'Payload harus objek JSON';
  end if;
  if exists (select 1 from jsonb_object_keys(payload) k where k not in ('posts', 'accounts', 'audience')) then
    raise exception 'Payload memuat kunci yang tidak dikenal';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(payload->'posts', '[]')) e where e->>'platform' is distinct from 'instagram')
     or exists (select 1 from jsonb_array_elements(coalesce(payload->'accounts', '[]')) e where e->>'platform' is distinct from 'instagram')
     or exists (select 1 from jsonb_array_elements(coalesce(payload->'audience', '[]')) e where e->>'platform' is distinct from 'instagram') then
    raise exception 'Jalur ini hanya untuk platform instagram';
  end if;
  -- Meta tidak memberi tambah/kurang pengikut kotor per hari, jadi gained/lost tidak dikirim.
  if exists (select 1 from jsonb_array_elements(coalesce(payload->'accounts', '[]')) e where e ? 'gained' or e ? 'lost') then
    raise exception 'gained/lost tidak diterima dari jalur ini';
  end if;

  v_res := public.ingest_metricool(payload);

  -- ingest_metricool menghitung net_growth dari gained/lost dan menulis catatan "Metricool".
  -- Untuk baris dari Meta: net_growth = selisih pengikut dengan snapshot sebelumnya, catatan = "Meta API".
  for a in select * from jsonb_array_elements(coalesce(payload->'accounts', '[]')) loop
    if a->>'followers' is null then continue; end if;
    v_date := (a->>'date')::date;
    update public.follower_metrics f
       set catatan = 'Meta API',
           net_growth = coalesce(
             f.followers_count - (select p.followers_count from public.follower_metrics p
                                   where p.platform = 'instagram' and p.recorded_date < v_date
                                   order by p.recorded_date desc limit 1),
             f.net_growth)
     where f.platform = 'instagram' and f.recorded_date = v_date;
  end loop;

  return v_res;
end $$;

revoke execute on function public.ingest_instagram_api(text, jsonb) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then grant execute on function public.ingest_instagram_api(text, jsonb) to anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke execute on function public.ingest_instagram_api(text, jsonb) from authenticated; end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.ingest_instagram_api(text, jsonb) to service_role; end if;
end $$;
