-- Rollback 20261208120400 + 20261208120300 (bagikan naskah). Jalankan sekaligus; urutan penting.
-- ad_guard dikembalikan persis ke versi produksi sebelum recovery. Semua tautan bersama ikut hilang.
drop function if exists public.save_shared_script(text, jsonb, timestamptz);
drop function if exists public.get_shared_script(text);
drop function if exists script_share_private.share_of(text);
create or replace function creative_collaboration_private.ad_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if public.my_role() is null or not (public.is_super_admin() or new.team_id=public.my_team_id()) then raise exception 'Akses iklan ditolak' using errcode='42501';end if;
 if not exists(select 1 from public.teams t where t.id=new.team_id and t.slug in ('marketing','sosmed')) then raise exception 'Tim tidak valid';end if;
 if tg_op='INSERT' then new.created_by:=auth.uid();new.created_at:=now();
 elsif not public.can_access(old.created_by,old.team_id) then raise exception 'Akses edit ditolak' using errcode='42501';end if;
 new.updated_at:=clock_timestamp();return new;
end $$;
drop function if exists public.revoke_script_share(text);
drop function if exists public.list_script_shares(text, uuid);
drop function if exists public.create_script_share(text, uuid, text);
drop function if exists script_share_private.can_edit(text, uuid);
drop function if exists script_share_private.can_read(text, uuid);
drop table if exists public.script_shares;
drop schema if exists script_share_private;
