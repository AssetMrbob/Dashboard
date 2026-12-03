-- =====================================================================
-- Phase 1 — Fondasi: tim, profil, role, audit log, storage upload.
-- Akses data ditegakkan di database (RLS). Jangan edit file ini;
-- perubahan berikutnya selalu lewat migrasi baru (additive).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tipe ----------
create type public.app_role as enum ('member', 'leader', 'super_admin');

-- ---------- Tim ----------
create table public.teams (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,          -- 'sosmed' | 'marketing'
  name        text not null,
  leader_id   uuid,                          -- diisi setelah profil dibuat
  created_at  timestamptz not null default now()
);

insert into public.teams (slug, name) values
  ('sosmed', 'Sosmed'),
  ('marketing', 'Marketing');

-- ---------- Profil (tabel `users` di blueprint) ----------
-- 1 baris per akun auth.users. team_id null hanya untuk super admin.
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  full_name     text not null,
  nickname      text not null unique,        -- nama panggilan: Bayu, Dewi, ...
  email         text not null unique,
  job_title     text not null default '',
  role          public.app_role not null default 'member',
  team_id       uuid references public.teams(id),
  fills_daily   boolean not null default true,   -- isi to-do & daily report
  active        boolean not null default true,
  avatar_url    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint team_required_unless_admin
    check (role = 'super_admin' or team_id is not null)
);

alter table public.teams
  add constraint teams_leader_fk foreign key (leader_id)
  references public.profiles(id) on delete set null;

create index profiles_team_idx on public.profiles(team_id);

-- ---------- Fungsi bantu akses (security definer, tanpa rekursi RLS) ----------
create or replace function public.my_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.my_team_id() returns uuid
language sql stable security definer set search_path = public as $$
  select team_id from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'super_admin', false)
$$;

-- Boleh melihat / mengubah data milik (owner, team)?
-- Member: miliknya. Leader: seluruh timnya. Super admin: semua.
create or replace function public.can_access(owner uuid, team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then false
    when public.my_role() is null then false            -- akun nonaktif
    when public.my_role() = 'super_admin' then true
    when owner = auth.uid() then true
    when public.my_role() = 'leader' and team = public.my_team_id() then true
    else false
  end
$$;

-- Leader tim tertentu atau super admin (untuk aksi pengaturan: target KPI, approval).
create or replace function public.can_manage_team(team uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    public.my_role() = 'super_admin'
    or (public.my_role() = 'leader' and team = public.my_team_id()),
    false)
$$;

-- Hari ini menurut WIB.
create or replace function public.today_wib() returns date
language sql stable as $$
  select (now() at time zone 'Asia/Jakarta')::date
$$;

-- ---------- updated_at otomatis ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- RLS: teams ----------
alter table public.teams enable row level security;

create policy teams_read on public.teams
  for select to authenticated using (true);

create policy teams_admin_write on public.teams
  for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- ---------- RLS: profiles ----------
alter table public.profiles enable row level security;

create policy profiles_read on public.profiles
  for select to authenticated
  using (public.can_access(id, team_id));

-- Hanya Bayu (super admin) yang menambah / mengubah / menghapus akun.
-- Member tidak bisa mengubah role/tim dirinya sendiri.
create policy profiles_admin_insert on public.profiles
  for insert to authenticated with check (public.is_super_admin());
create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
create policy profiles_admin_delete on public.profiles
  for delete to authenticated using (public.is_super_admin());

-- Pengguna boleh mengganti foto profilnya sendiri lewat fungsi ini.
create or replace function public.set_my_avatar(url text) returns void
language sql security definer set search_path = public as $$
  update public.profiles set avatar_url = url where id = auth.uid()
$$;

-- ---------- Audit log ----------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor_id    uuid,
  table_name  text not null,
  row_id      text,
  action      text not null,          -- INSERT | UPDATE | DELETE
  old_data    jsonb,
  new_data    jsonb
);
create index audit_log_table_idx on public.audit_log(table_name, at desc);

alter table public.audit_log enable row level security;
create policy audit_admin_read on public.audit_log
  for select to authenticated using (public.is_super_admin());
-- Tidak ada policy insert/update/delete: hanya trigger (security definer) yang menulis.

create or replace function public.audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log(actor_id, table_name, row_id, action, old_data, new_data)
  values (
    auth.uid(),
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id', null),
    tg_op,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function public.audit_trigger();

-- ---------- Storage: gambar maks 2 MB ----------
-- Hanya dijalankan bila skema storage Supabase ada (tidak ada di DB uji lokal).
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('uploads', 'uploads', true, 2097152,
            array['image/jpeg','image/png','image/webp','image/gif'])
    on conflict (id) do update
      set file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;

    execute $p$
      create policy uploads_read on storage.objects for select to authenticated
        using (bucket_id = 'uploads')
    $p$;
    -- Tiap orang hanya menulis ke foldernya sendiri: uploads/<user_id>/...
    execute $p$
      create policy uploads_write_own on storage.objects for insert to authenticated
        with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text)
    $p$;
    execute $p$
      create policy uploads_delete_own on storage.objects for delete to authenticated
        using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text)
    $p$;
  end if;
end $$;
