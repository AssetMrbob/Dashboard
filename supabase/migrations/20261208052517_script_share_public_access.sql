-- Recovery permintaan 8 Des 2026 (W9, bagian 2). SUDAH DIPASANG DI PRODUKSI (8 Des 2026, persetujuan Owner).
-- Halaman /naskah-bersama/<token>: siapa pun yang memegang tautan bisa membaca naskah;
-- tautan "edit" juga bisa mengubah ISI naskah saja (judul, status, PIC, tim tidak bisa diubah).
-- Dipanggil lewat server (/api/naskah-bersama) dengan pembatas laju.

create or replace function script_share_private.share_of(p_token text) returns public.script_shares
language sql stable security definer set search_path = '' as $$
  select s.* from public.script_shares s
  where p_token ~ '^[0-9a-f]{64}$' and s.token = p_token and s.revoked_at is null
$$;
revoke all on function script_share_private.share_of(text) from public, anon, authenticated;

create or replace function public.get_shared_script(p_token text)
returns table(script_kind text, access text, title text, subtitle text, content jsonb, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare s public.script_shares;
begin
  s := script_share_private.share_of(p_token);
  if s.id is null then return; end if;
  if s.script_kind = 'content' then
    return query select s.script_kind, s.access, c.title, c.platform::text, coalesce(c.content, '[]'::jsonb), c.updated_at
      from public.content_items c where c.id = s.script_id;
  else
    return query select s.script_kind, s.access, a.title, a.platform, coalesce(a.content, '[]'::jsonb), a.updated_at
      from public.ad_scripts a where a.id = s.script_id;
  end if;
end $$;

-- Simpan isi naskah lewat tautan edit. p_expected = updated_at yang terakhir dibaca (cegah menimpa).
create or replace function public.save_shared_script(p_token text, p_content jsonb, p_expected timestamptz)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare s public.script_shares; saved timestamptz;
begin
  s := script_share_private.share_of(p_token);
  if s.id is null then raise exception 'Tautan tidak berlaku' using errcode = '42501'; end if;
  if s.access <> 'edit' then raise exception 'Tautan ini hanya untuk melihat' using errcode = '42501'; end if;
  if p_content is null or jsonb_typeof(p_content) <> 'array' or octet_length(p_content::text) > 1500000 then
    raise exception 'Isi naskah tidak valid' using errcode = '22023';
  end if;
  if s.script_kind = 'content' then
    update public.content_items set content = p_content
      where id = s.script_id and updated_at = p_expected returning updated_at into saved;
  else
    perform set_config('creative.share_edit', s.script_id::text, true);
    update public.ad_scripts set content = p_content
      where id = s.script_id and updated_at = p_expected returning updated_at into saved;
    perform set_config('creative.share_edit', '', true);
  end if;
  if saved is null then raise exception 'Naskah sudah diubah orang lain. Muat ulang.' using errcode = '40001'; end if;
  return saved;
end $$;

revoke all on function public.get_shared_script(text), public.save_shared_script(text, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.get_shared_script(text), public.save_shared_script(text, jsonb, timestamptz) to anon, authenticated;

-- ad_guard: pengecualian sempit hanya untuk save_shared_script (penanda transaksi berisi id naskah),
-- dan hanya kolom content yang boleh berubah. Selain itu isi fungsi sama persis dengan produksi.
create or replace function creative_collaboration_private.ad_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and current_setting('creative.share_edit', true) = old.id::text then
   if row(new.id,new.team_id,new.created_by,new.title,new.platform,new.created_at)
      is distinct from row(old.id,old.team_id,old.created_by,old.title,old.platform,old.created_at) then
     raise exception 'Tautan bersama hanya dapat mengubah isi naskah' using errcode='42501';
   end if;
   new.updated_at:=clock_timestamp();return new;
 end if;
 if public.my_role() is null or not (public.is_super_admin() or new.team_id=public.my_team_id()) then raise exception 'Akses iklan ditolak' using errcode='42501';end if;
 if not exists(select 1 from public.teams t where t.id=new.team_id and t.slug in ('marketing','sosmed')) then raise exception 'Tim tidak valid';end if;
 if tg_op='INSERT' then new.created_by:=auth.uid();new.created_at:=now();
 elsif not public.can_access(old.created_by,old.team_id) then raise exception 'Akses edit ditolak' using errcode='42501';end if;
 new.updated_at:=clock_timestamp();return new;
end $$;
revoke all on function creative_collaboration_private.ad_guard() from public,anon,authenticated;
