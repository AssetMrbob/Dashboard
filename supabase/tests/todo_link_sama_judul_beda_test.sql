\set ON_ERROR_STOP 1
begin;
select test.login('Alin');
set role authenticated;
do $$declare a uuid; b uuid; c uuid; tag text:=gen_random_uuid()::text; url text:='https://drive.google.com/file/d/'||tag||'/view'; begin
 insert into public.todos(user_id,title,output_type,work_url) values(auth.uid(),'Konten A '||tag,'Desain',url) returning id into a;
 update public.todos set progress=100 where id=a;
 insert into public.todos(user_id,title,output_type,work_url) values(auth.uid(),'Konten B '||tag,'Desain',url) returning id into b;
 update public.todos set progress=100 where id=b;
 if not exists(select 1 from public.todos where id=b and progress=100) then raise exception 'same link, different title blocked';end if;
 insert into public.todos(user_id,title,output_type,work_url) values(auth.uid(),'konten  a '||tag,'Desain',url) returning id into c;
 begin update public.todos set progress=100 where id=c;raise exception 'same link and title accepted';exception when check_violation then if sqlerrm not like 'Link karya sudah%' then raise;end if;end;
end $$;
reset role;
rollback;
\echo PASS: link karya sama boleh bila judul beda; link + judul sama ditolak.
