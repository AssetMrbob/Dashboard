-- Naskah YouTube ditangani tim Marketing (permintaan Owner 9 Des 2026).
-- Konten Instagram/TikTok/IG Story tetap hanya Sosmed. Baris konten berplatform 'youtube' boleh dibaca dan
-- ditulis anggota Marketing juga: konten, komentar naskah, tautan bagikan, dan daftar PIC. Sosmed tetap
-- bisa membaca/mengubah semuanya (is_sosmed_member tidak diubah). Data lama tidak dipindah.
-- Rollback: supabase/rollback/20261209100000_youtube_marketing.rollback.sql
-- Bergantung pada v3_final_collaboration (comment_guard) dan script_shares; dipasang setelahnya.

create or replace function public.marketing_team_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.teams where slug = 'marketing'
$$;
revoke execute on function public.marketing_team_id() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke execute on function public.marketing_team_id() from anon; end if;
end $$;
revoke execute on function public.marketing_team_id() from authenticated;

-- Boleh membaca/menulis baris konten berplatform ini? Sosmed & Super Admin: semua. Marketing: hanya YouTube.
create or replace function public.can_access_content(p_platform text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_sosmed_member()
    or (p_platform = 'youtube' and public.my_team_id() = public.marketing_team_id()), false)
$$;
revoke execute on function public.can_access_content(text) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke execute on function public.can_access_content(text) from anon; end if;
end $$;
grant execute on function public.can_access_content(text) to authenticated;

-- ---------- Konten ----------
drop policy if exists content_read on public.content_items;
create policy content_read on public.content_items
  for select to authenticated using (public.can_access_content(platform::text));
drop policy if exists content_insert on public.content_items;
create policy content_insert on public.content_items
  for insert to authenticated with check (public.can_access_content(platform::text));
drop policy if exists content_update on public.content_items;
create policy content_update on public.content_items
  for update to authenticated using (public.can_access_content(platform::text)) with check (public.can_access_content(platform::text));

-- Tim pemilik baris: YouTube = Marketing, lainnya = Sosmed. Ditentukan saat dibuat atau saat platform berubah;
-- selain itu tim tidak berubah (baris YouTube lama milik Sosmed tidak ikut pindah). PIC harus anggota aktif tim baris itu.
create or replace function public.content_items_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.platform is distinct from old.platform then
    new.team_id := case when new.platform::text = 'youtube' then public.marketing_team_id() else public.sosmed_team_id() end;
  else
    new.team_id := old.team_id;
  end if;

  if new.pic_id is not null and (tg_op = 'INSERT' or new.pic_id is distinct from old.pic_id)
     and not exists (select 1 from public.profiles p
                     where p.id = new.pic_id and p.active and p.team_id = new.team_id) then
    raise exception 'PIC Eksekutor harus anggota aktif tim pemilik naskah (YouTube: Marketing, lainnya: Sosmed)';
  end if;

  if public.is_system_context() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.created_by    := auth.uid();
    new.script_acc_at := null;       -- diisi content_items_normalize
    new.published_at  := null;
    new.created_at    := now();
  else
    -- created_by boleh menjadi null (profil pembuat dihapus: on delete set null)
    if new.created_by is not null then new.created_by := old.created_by; end if;
    new.script_acc_at := old.script_acc_at;
    new.published_at  := old.published_at;
    new.created_at    := old.created_at;
  end if;
  return new;
end $$;
revoke execute on function public.content_items_guard() from public, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke execute on function public.content_items_guard() from anon; end if;
end $$;

-- ---------- Komentar naskah ----------
create or replace function creative_collaboration_private.comment_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare team uuid; plat text; actor text;
begin
 select c.team_id, c.platform::text into team, plat from public.content_items c where c.id=new.content_id;
 select p.nickname into actor from public.profiles p where p.id=auth.uid() and p.active;
 if actor is null or team is null or not public.can_access_content(plat) then raise exception 'Akses naskah ditolak' using errcode='42501'; end if;
 if tg_op='UPDATE' then return new;end if;
 new.author_id:=auth.uid();new.author_name:=actor;new.created_at:=now();new.resolved:=false;
 if new.parent_id is not null then
  if not exists(select 1 from public.script_comments p where p.id=new.parent_id and p.content_id=new.content_id and p.parent_id is null) then raise exception 'Balasan tidak sesuai naskah';end if;
  new.block_id:=null;new.quote:='';new.quote_start:=null;
 end if;
 if exists(select 1 from unnest(new.mentions) m where not exists(select 1 from public.profiles p where p.id=m and p.active and (p.team_id=team or p.role='super_admin'))) then raise exception 'Mention tidak valid';end if;
 return new;
end $$;

-- ---------- Tautan bagikan naskah ----------
create or replace function script_share_private.can_read(p_kind text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() is not null and public.my_role() is not null and case p_kind
    when 'content' then exists (select 1 from public.content_items c where c.id = p_id and public.can_access_content(c.platform::text))
    when 'ad' then exists (select 1 from public.ad_scripts a where a.id = p_id and (public.is_super_admin() or a.team_id = public.my_team_id()))
    else false end, false)
$$;
create or replace function script_share_private.can_edit(p_kind text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() is not null and public.my_role() is not null and case p_kind
    when 'content' then exists (select 1 from public.content_items c where c.id = p_id and public.can_access_content(c.platform::text))
    when 'ad' then exists (select 1 from public.ad_scripts a where a.id = p_id and public.can_access(a.created_by, a.team_id))
    else false end, false)
$$;
revoke all on function script_share_private.can_read(text, uuid), script_share_private.can_edit(text, uuid) from public, anon, authenticated;

-- ---------- Daftar PIC ----------
-- Seperti sosmed_people(): member biasa tidak bisa membaca profil rekan lewat RLS, jadi fungsi ini hanya membuka
-- nama, jabatan, avatar anggota Marketing untuk Marketing dan Super Admin.
create or replace function public.marketing_people()
returns table (id uuid, nickname text, job_title text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nickname, p.job_title, p.avatar_url
  from public.profiles p
  where (public.is_super_admin() or public.my_team_id() = public.marketing_team_id())
    and p.active
    and p.team_id = public.marketing_team_id()
  order by p.nickname
$$;
revoke execute on function public.marketing_people() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke execute on function public.marketing_people() from anon; end if;
end $$;
grant execute on function public.marketing_people() to authenticated;
