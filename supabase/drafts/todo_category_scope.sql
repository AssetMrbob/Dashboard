-- Category registry remains per member. Managers can change only members in their existing To-do scope.
begin;
create or replace function public.save_todo_category_options_for_user(p_owner uuid,p_options jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare o jsonb; n text; l text; col text; pos int; h boolean;
begin
 if auth.uid() is null or public.my_role() is null then raise exception 'Akun tidak aktif atau belum masuk' using errcode='42501'; end if;
 if p_owner is null or not exists(select 1 from public.profiles p where p.id=p_owner and p.active and (p.id=auth.uid() or public.can_manage_team(p.team_id))) then raise exception 'Tidak memiliki akses kategori anggota ini' using errcode='42501'; end if;
 if p_options is null or jsonb_typeof(p_options)<>'array' or jsonb_array_length(p_options)>500 then raise exception 'Daftar kategori tidak valid';end if;
 for o in select value from jsonb_array_elements(p_options) loop
  n:=btrim(o->>'name');l:=btrim(o->>'label');col:=o->>'color';pos:=(o->>'position')::int;h:=coalesce((o->>'hidden')::boolean,false);
  if n is null or char_length(n) not between 1 and 60 or l is null or char_length(l) not between 1 and 60 or col is null or col not in ('gray','brown','orange','yellow','green','blue','purple','pink','red') or pos is null or pos not between 0 and 1000000 then raise exception 'Pengaturan kategori tidak valid';end if;
  insert into public.todo_categories(user_id,name,label,color,position,hidden) values(p_owner,n,l,col,pos,h)
  on conflict(user_id,lower(btrim(name))) do update set label=excluded.label,color=excluded.color,position=excluded.position,hidden=excluded.hidden;
 end loop;
 return true;
end $$;
revoke all on function public.save_todo_category_options_for_user(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_todo_category_options_for_user(uuid,jsonb) to authenticated;
-- Keep the existing owner-only RPC compatible with previously deployed clients.
create or replace function public.save_todo_category_options(p_options jsonb) returns boolean
language sql security invoker set search_path='' as $$ select public.save_todo_category_options_for_user(auth.uid(),p_options) $$;
revoke all on function public.save_todo_category_options(jsonb) from public,anon,authenticated;
grant execute on function public.save_todo_category_options(jsonb) to authenticated;
commit;
