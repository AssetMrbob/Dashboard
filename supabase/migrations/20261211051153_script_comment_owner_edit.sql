create or replace function public.change_script_comment(p_kind text, p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.my_role() is null then raise exception 'Akun tidak aktif atau belum masuk'; end if;
  if p_body is not null and (length(btrim(p_body)) < 1 or length(btrim(p_body)) > 5000) then
    raise exception 'Panjang komentar harus 1–5000 karakter';
  end if;
  if p_kind = 'content' then
    if not exists (select 1 from public.script_comments s join public.content_items c on c.id=s.content_id
      where s.id=p_id and s.author_id=auth.uid() and public.is_sosmed_member()
        and public.can_access(c.created_by,c.team_id)) then
      raise exception 'Hanya pembuat komentar yang boleh mengubahnya';
    end if;
    if p_body is null then delete from public.script_comments where id=p_id;
    else update public.script_comments set body=btrim(p_body) where id=p_id; end if;
  elsif p_kind = 'ad' then
    if not exists (select 1 from public.ad_script_comments s join public.ad_scripts a on a.id=s.script_id
      where s.id=p_id and s.author_id=auth.uid() and public.can_access(a.created_by,a.team_id)) then
      raise exception 'Hanya pembuat komentar yang boleh mengubahnya';
    end if;
    if p_body is null then delete from public.ad_script_comments where id=p_id;
    else update public.ad_script_comments set body=btrim(p_body) where id=p_id; end if;
  else raise exception 'Jenis naskah tidak valid'; end if;
end $$;
revoke all on function public.change_script_comment(text,uuid,text) from public, anon;
grant execute on function public.change_script_comment(text,uuid,text) to authenticated;
