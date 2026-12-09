-- Personal Notion-style registry. Preserve every existing category and To-do.
begin;
alter table public.todo_categories add column if not exists label text check(label is null or char_length(btrim(label)) between 1 and 60);
alter table public.todo_categories add column if not exists color text check(color is null or color in ('gray','brown','orange','yellow','green','blue','purple','pink','red'));
alter table public.todo_categories add column if not exists position integer check(position is null or position between 0 and 1000000);
alter table public.todo_categories add column if not exists hidden boolean not null default false;
create or replace function public.save_todo_category_options(p_options jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare o jsonb; n text; l text; col text; pos int; h boolean;
begin
 if auth.uid() is null or public.my_role() is null then raise exception 'Akun tidak aktif atau belum masuk' using errcode='42501'; end if;
 if p_options is null or jsonb_typeof(p_options)<>'array' or jsonb_array_length(p_options)>500 then raise exception 'Daftar kategori tidak valid';end if;
 for o in select value from jsonb_array_elements(p_options) loop
  n:=btrim(o->>'name');l:=btrim(o->>'label');col:=o->>'color';pos:=(o->>'position')::int;h:=coalesce((o->>'hidden')::boolean,false);
  if n is null or char_length(n) not between 1 and 60 or l is null or char_length(l) not between 1 and 60 or col is null or col not in ('gray','brown','orange','yellow','green','blue','purple','pink','red') or pos is null or pos not between 0 and 1000000 then raise exception 'Pengaturan kategori tidak valid';end if;
  insert into public.todo_categories(user_id,name,label,color,position,hidden) values(auth.uid(),n,l,col,pos,h)
  on conflict(user_id,lower(btrim(name))) do update set label=excluded.label,color=excluded.color,position=excluded.position,hidden=excluded.hidden;
 end loop;
 return true;
end $$;
revoke all on function public.save_todo_category_options(jsonb) from public,anon,authenticated;
grant execute on function public.save_todo_category_options(jsonb) to authenticated;
commit;
