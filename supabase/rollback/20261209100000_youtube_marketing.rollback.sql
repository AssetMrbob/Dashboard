-- Kembalikan akses konten ke Sosmed saja. Baris YouTube yang dibuat Marketing (team_id Marketing) tetap ada
-- tetapi hanya terbaca Sosmed/Super Admin; pindahkan atau hapus dulu bila perlu.
create or replace function script_share_private.can_read(p_kind text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() is not null and public.my_role() is not null and case p_kind
    when 'content' then public.is_sosmed_member() and exists (select 1 from public.content_items c where c.id = p_id)
    when 'ad' then exists (select 1 from public.ad_scripts a where a.id = p_id and (public.is_super_admin() or a.team_id = public.my_team_id()))
    else false end, false)
$$;
create or replace function script_share_private.can_edit(p_kind text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() is not null and public.my_role() is not null and case p_kind
    when 'content' then public.is_sosmed_member() and exists (select 1 from public.content_items c where c.id = p_id)
    when 'ad' then exists (select 1 from public.ad_scripts a where a.id = p_id and public.can_access(a.created_by, a.team_id))
    else false end, false)
$$;
create or replace function creative_collaboration_private.comment_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare team uuid; actor text;
begin
 select c.team_id into team from public.content_items c where c.id=new.content_id;
 select p.nickname into actor from public.profiles p where p.id=auth.uid() and p.active;
 if actor is null or team is null or not public.is_sosmed_member() then raise exception 'Akses naskah ditolak' using errcode='42501'; end if;
 if tg_op='UPDATE' then return new;end if;
 new.author_id:=auth.uid();new.author_name:=actor;new.created_at:=now();new.resolved:=false;
 if new.parent_id is not null then
  if not exists(select 1 from public.script_comments p where p.id=new.parent_id and p.content_id=new.content_id and p.parent_id is null) then raise exception 'Balasan tidak sesuai naskah';end if;
  new.block_id:=null;new.quote:='';new.quote_start:=null;
 end if;
 if exists(select 1 from unnest(new.mentions) m where not exists(select 1 from public.profiles p where p.id=m and p.active and (p.team_id=team or p.role='super_admin'))) then raise exception 'Mention tidak valid';end if;
 return new;
end $$;
create or replace function public.content_items_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.team_id := public.sosmed_team_id();   -- kalender selalu milik tim Sosmed
  if new.pic_id is not null and (tg_op = 'INSERT' or new.pic_id is distinct from old.pic_id)
     and not exists (select 1 from public.profiles p
                     where p.id = new.pic_id and p.active and p.team_id = public.sosmed_team_id()) then
    raise exception 'PIC Eksekutor harus anggota aktif tim Sosmed';
  end if;
  if public.is_system_context() then return new; end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.script_acc_at := null; new.published_at := null; new.created_at := now();
  else
    if new.created_by is not null then new.created_by := old.created_by; end if;
    new.script_acc_at := old.script_acc_at; new.published_at := old.published_at; new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop policy if exists content_read on public.content_items;
create policy content_read on public.content_items for select to authenticated using (public.is_sosmed_member());
drop policy if exists content_insert on public.content_items;
create policy content_insert on public.content_items for insert to authenticated with check (public.is_sosmed_member());
drop policy if exists content_update on public.content_items;
create policy content_update on public.content_items for update to authenticated using (public.is_sosmed_member()) with check (public.is_sosmed_member());
drop function if exists public.marketing_people();
drop function if exists public.can_access_content(text);
drop function if exists public.marketing_team_id();
