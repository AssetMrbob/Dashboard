-- =====================================================================
-- Phase 1 (lanjutan) — Kelola akun lewat fungsi database.
-- Halaman Anggota memanggil fungsi ini dengan sesi Bayu, jadi aplikasi
-- tidak butuh service_role key. Semua fungsi menolak selain super admin.
-- =====================================================================

create or replace function public.admin_guard() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  -- auth.uid() null = dijalankan dari SQL Editor / migrasi (bukan lewat API,
  -- karena role anon tidak diberi hak eksekusi).
  if auth.uid() is not null and not public.is_super_admin() then
    raise exception 'Hanya Bayu yang bisa mengelola akun';
  end if;
end $$;

create or replace function public.admin_create_user(
  p_email text, p_password text, p_full_name text, p_nickname text,
  p_job_title text, p_role public.app_role, p_team_id uuid, p_fills_daily boolean
) returns uuid
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  uid uuid := gen_random_uuid();
  em  text := lower(trim(p_email));
begin
  perform public.admin_guard();
  if length(p_password) < 8 then raise exception 'Password minimal 8 karakter'; end if;
  if exists (select 1 from auth.users where email = em) then
    raise exception 'Email % sudah terdaftar', em;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
          jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true),
          'email', now(), now(), now());

  insert into public.profiles (id, full_name, nickname, email, job_title, role, team_id, fills_daily)
  values (uid, trim(p_full_name), trim(p_nickname), em, coalesce(p_job_title, ''), p_role,
          case when p_role = 'super_admin' then null else p_team_id end, p_fills_daily);

  if p_role = 'leader' then
    update public.teams set leader_id = uid where id = p_team_id;
  end if;
  return uid;
end $$;

create or replace function public.admin_update_user(
  p_id uuid, p_email text, p_full_name text, p_nickname text,
  p_job_title text, p_role public.app_role, p_team_id uuid, p_fills_daily boolean
) returns void
language plpgsql security definer set search_path = public, auth as $$
declare em text := lower(trim(p_email));
begin
  perform public.admin_guard();
  update auth.users set email = em, updated_at = now() where id = p_id;
  update auth.identities
     set identity_data = identity_data || jsonb_build_object('email', em)
   where user_id = p_id and provider = 'email';
  update public.profiles set
    email = em, full_name = trim(p_full_name), nickname = trim(p_nickname),
    job_title = coalesce(p_job_title, ''), role = p_role,
    team_id = case when p_role = 'super_admin' then null else p_team_id end,
    fills_daily = p_fills_daily
  where id = p_id;
  update public.teams set leader_id = null where leader_id = p_id;
  if p_role = 'leader' then
    update public.teams set leader_id = p_id where id = p_team_id;
  end if;
end $$;

create or replace function public.admin_set_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
begin
  perform public.admin_guard();
  if length(p_password) < 8 then raise exception 'Password minimal 8 karakter'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_id;
end $$;

create or replace function public.admin_set_active(p_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  perform public.admin_guard();
  if p_id = auth.uid() then raise exception 'Tidak bisa menonaktifkan akun sendiri'; end if;
  update auth.users
     set banned_until = case when p_active then null else now() + interval '100 years' end
   where id = p_id;
  if not p_active then
    delete from auth.sessions where user_id = p_id;
  end if;
  update public.profiles set active = p_active where id = p_id;
end $$;

create or replace function public.admin_delete_user(p_id uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  perform public.admin_guard();
  if p_id = auth.uid() then raise exception 'Tidak bisa menghapus akun sendiri'; end if;
  delete from auth.users where id = p_id;   -- profil & data ikut terhapus (cascade)
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'admin_guard()',
    'admin_create_user(text,text,text,text,text,public.app_role,uuid,boolean)',
    'admin_update_user(uuid,text,text,text,text,public.app_role,uuid,boolean)',
    'admin_set_password(uuid,text)',
    'admin_set_active(uuid,boolean)',
    'admin_delete_user(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke execute on function public.%s from anon', f);
    end if;
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
