\set ON_ERROR_STOP 1
begin;
select test.login('Alin');set local role authenticated;
do $$declare a uuid; tag text:=gen_random_uuid()::text;begin
 insert into public.todos(user_id,title,output_type) values(auth.uid(),'QA approval '||tag,'Desain') returning id into a;
 if not exists(select 1 from public.todos where id=a and approval='tidak_perlu' and progress=0) then raise exception 'new task requests approval';end if;
 begin update public.todos set done=true where id=a;raise exception 'missing link accepted';exception when check_violation then if sqlerrm not like 'Isi link karya%' then raise;end if;end;
 update public.todos set work_url='https://example.com/'||tag,done=true where id=a;
 if not exists(select 1 from public.todos where id=a and approval='tidak_perlu' and done and progress=100 and approved_by is null) then raise exception 'completion still requests approval';end if;
end $$;
reset role;
do $$begin if exists(select 1 from public.notifications n join public.todos t on n.link like '%'||t.id::text||'%' where t.title like 'QA approval %' and n.kind='approval') then raise exception 'extra approval notification';end if;end $$;
rollback;
\echo PASS: To-do completes without separate manual approval; link remains required.
