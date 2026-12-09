\set ON_ERROR_STOP 1
begin;
select test.login('Bayu');
set role authenticated;
insert into public.projects(user_id,title,status,progress) values(auth.uid(),'QA task tree','berjalan',20) returning id as pid \gset
insert into public.project_tasks(project_id,title,pic_id,progress) values(:'pid','A',auth.uid(),100) returning id as a \gset
insert into public.project_tasks(project_id,title,pic_id,progress) values(:'pid','B',auth.uid(),0) returning id as b \gset
insert into public.project_tasks(project_id,parent_id,title,pic_id,progress) values(:'pid',:'b','B1',auth.uid(),100) returning id as b1 \gset
insert into public.project_tasks(project_id,parent_id,title,pic_id,progress) values(:'pid',:'b','B2',auth.uid(),0) returning id as b2 \gset
insert into public.project_tasks(project_id,parent_id,title,pic_id,progress) values(:'pid',:'b2','B2a',auth.uid(),50) returning id as leaf \gset
select test.check('task71: recursive equal-weight rollup',(select progress=88 and status='berjalan' from public.projects where id=:'pid'));
update public.project_tasks set progress=100 where id=:'leaf';
select test.check('task71: all tasks done does not auto-close project',(select progress=100 and status='berjalan' from public.projects where id=:'pid'));
update public.projects set progress=10 where id=:'pid';
select test.check('task71: manual percentage cannot override derived progress',(select progress=100 from public.projects where id=:'pid'));
insert into public.projects(user_id,title,status,progress) values(auth.uid(),'QA optional tasks','berjalan',20) returning id as empty \gset
select test.check('task71: without tasks manual progress retained',(select progress=20 from public.projects where id=:'empty'));
select test.check('task71: cross-project parent denied',test.fails(format('insert into public.project_tasks(project_id,parent_id,title,pic_id) values(%L,%L,%L,auth.uid())',:'empty',:'b','Invalid')));
delete from public.project_tasks where project_id=:'pid';
select test.check('task71: deleting last task preserves previous percentage',(select progress=100 from public.projects where id=:'pid'));
reset role;
do $$begin if exists(select 1 from test.results where name like 'task71:%' and not ok) then raise exception 'Task tree QA failed';end if;end$$;
rollback;
