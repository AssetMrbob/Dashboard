-- Recovery permintaan 8 Des 2026 (W9). SUDAH DIPASANG DI PRODUKSI (8 Des 2026, persetujuan Owner).
-- Tombol Bagikan untuk naskah konten (content_items) dan naskah iklan (ad_scripts).
-- Tautan berisi token acak 64 karakter; akses "lihat" atau "edit". Bisa dicabut kapan saja.
-- Tabel tidak bisa dibaca/ditulis langsung; semua lewat fungsi di bawah.

create table if not exists public.script_shares (
  id uuid primary key default gen_random_uuid(),
  token text not null unique check (token ~ '^[0-9a-f]{64}$'),
  script_kind text not null check (script_kind in ('content', 'ad')),
  script_id uuid not null,
  access text not null check (access in ('view', 'edit')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists script_shares_script_idx on public.script_shares(script_kind, script_id) where revoked_at is null;
alter table public.script_shares enable row level security;
revoke all on public.script_shares from public, anon, authenticated;

create schema if not exists script_share_private;
revoke all on schema script_share_private from public, anon, authenticated;
grant usage on schema script_share_private to anon, authenticated;

-- Boleh membaca naskah ini (dasar untuk melihat daftar tautan).
create or replace function script_share_private.can_read(p_kind text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() is not null and public.my_role() is not null and case p_kind
    when 'content' then public.is_sosmed_member() and exists (select 1 from public.content_items c where c.id = p_id)
    when 'ad' then exists (select 1 from public.ad_scripts a where a.id = p_id and (public.is_super_admin() or a.team_id = public.my_team_id()))
    else false end, false)
$$;
-- Boleh mengedit naskah ini (dasar untuk membuat tautan dan mencabutnya).
create or replace function script_share_private.can_edit(p_kind text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() is not null and public.my_role() is not null and case p_kind
    when 'content' then public.is_sosmed_member() and exists (select 1 from public.content_items c where c.id = p_id)
    when 'ad' then exists (select 1 from public.ad_scripts a where a.id = p_id and public.can_access(a.created_by, a.team_id))
    else false end, false)
$$;
revoke all on function script_share_private.can_read(text, uuid), script_share_private.can_edit(text, uuid) from public, anon, authenticated;

create or replace function public.create_script_share(p_kind text, p_id uuid, p_access text)
returns text language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if p_access is null or p_access not in ('view', 'edit') then raise exception 'Akses tidak valid' using errcode = '22023'; end if;
  if not script_share_private.can_edit(p_kind, p_id) then raise exception 'Kamu tidak dapat membagikan naskah ini' using errcode = '42501'; end if;
  select s.token into t from public.script_shares s
    where s.script_kind = p_kind and s.script_id = p_id and s.access = p_access and s.revoked_at is null
    order by s.created_at desc limit 1;
  if t is not null then return t; end if;
  t := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.script_shares(token, script_kind, script_id, access, created_by) values (t, p_kind, p_id, p_access, auth.uid());
  return t;
end $$;

create or replace function public.list_script_shares(p_kind text, p_id uuid)
returns table(token text, access text, created_at timestamptz, created_by_name text)
language sql stable security definer set search_path = '' as $$
  select s.token, s.access, s.created_at, p.nickname
  from public.script_shares s left join public.profiles p on p.id = s.created_by
  where s.script_kind = p_kind and s.script_id = p_id and s.revoked_at is null
    and script_share_private.can_read(p_kind, p_id)
  order by s.created_at desc
$$;

create or replace function public.revoke_script_share(p_token text)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.script_shares;
begin
  select * into s from public.script_shares where token = p_token and revoked_at is null for update;
  if not found then return; end if;
  if not coalesce(s.created_by = auth.uid() or script_share_private.can_edit(s.script_kind, s.script_id), false) then
    raise exception 'Kamu tidak dapat mencabut tautan ini' using errcode = '42501';
  end if;
  update public.script_shares set revoked_at = now() where id = s.id;
end $$;

revoke all on function public.create_script_share(text, uuid, text), public.list_script_shares(text, uuid), public.revoke_script_share(text) from public, anon, authenticated;
grant execute on function public.create_script_share(text, uuid, text), public.list_script_shares(text, uuid), public.revoke_script_share(text) to authenticated;
