\set ON_ERROR_STOP 1
begin;
select test.login('Alin');
set role authenticated;
do $$declare a uuid; b uuid; c uuid; z uuid; tag text:=gen_random_uuid()::text; begin
 insert into public.todos(user_id,title,output_type) values(auth.uid(),'QA '||tag,'Desain') returning id into a;
 begin update public.todos set progress=100 where id=a;raise exception 'missing link accepted';exception when check_violation then if sqlerrm not like 'Isi link karya%' then raise;end if;end;
 update public.todos set work_url='https://drive.google.com/file/d/'||tag||'/view',progress=100 where id=a;
 if not exists(select 1 from public.todos where id=a and progress=100 and done) then raise exception 'valid work not saved';end if;
 insert into public.todos(user_id,title,output_type,work_url) values(auth.uid(),'Other '||tag,'Desain','https://drive.google.com/open?id='||tag) returning id into b;
 begin update public.todos set done=true where id=b;raise exception 'duplicate link accepted';exception when check_violation then if sqlerrm not like 'Link karya sudah%' then raise;end if;end;
 insert into public.todos(user_id,title,output_type,work_url) values(auth.uid(),'  qa  '||tag,'Desain','https://example.com/'||tag) returning id into c;
 begin update public.todos set progress=100 where id=c;raise exception 'duplicate title accepted';exception when check_violation then if sqlerrm not like 'Judul pekerjaan%' then raise;end if;end;
 insert into public.todos(user_id,title) values(auth.uid(),'Non-output '||tag) returning id into z;
 update public.todos set progress=100 where id=z;
 if not exists(select 1 from public.todos where id=z and progress=100) then raise exception 'ordinary task blocked';end if;
 if exists(select 1 from public.kpi_todo_production(public.current_period_id(),auth.uid()) where duplicate_count<>0 or decision<>'counted') then raise exception 'old gate retained';end if;
end $$;
reset role;
select test.login('Dewi');set role authenticated;
do $$begin if exists(select 1 from public.kpi_todo_production(public.current_period_id(),test.uid('Alin'))) then raise exception 'Cross-team production access';end if;end $$;
reset role;
rollback;
\echo PASS: prospective output guard, no retrospective duplicate review, role scope.
