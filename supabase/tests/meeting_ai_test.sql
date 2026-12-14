-- Disposable local integration test. All fixture writes roll back.
begin;
select test.login('Mario');
set local role authenticated;
select gen_random_uuid() as mid \gset
insert into public.meetings(id,title,owner_id,organizer_id,team_id,agenda)
values(:'mid','Meeting AI QA',auth.uid(),auth.uid(),public.my_team_id(),'Agenda uji') returning id;
insert into public.meeting_actions(meeting_id,title,pic_id) values(:'mid','Tugas To-do',auth.uid()) returning id as aid_todo \gset
insert into public.meeting_actions(meeting_id,title,pic_id) values(:'mid','Tugas Project',auth.uid()) returning id as aid_project \gset
select test.check('meeting owner sees own meeting',public.can_view_meeting(:'mid'));
insert into storage.objects(bucket_id,name,owner) values('meeting-audio',:'mid'||'/test.webm',auth.uid());
select test.check('owner can read private audio metadata',exists(select 1 from storage.objects where bucket_id='meeting-audio' and name=:'mid'||'/test.webm'));
select test.check('direct task link is blocked',test.fails(format('update public.meeting_actions set todo_id=%L where id=%L',gen_random_uuid(),:'aid_todo')));
select test.check('search finds accessible transcript',exists(select 1 from public.meeting_search('Agenda uji') where id=:'mid'));
select test.check('To-do conversion creates actual linked task',public.meeting_convert_todos(:'mid',array[:'aid_todo']::uuid[])=1);
select test.check('duplicate submission rejected',test.fails(format('select public.meeting_convert_todos(%L,array[%L]::uuid[])',:'mid',:'aid_todo')));
select public.meeting_convert_actions(:'mid',array[:'aid_project']::uuid[],null,'Project dari Meeting AI','Ringkasan project') as pid \gset
select test.check('project task linked to source',exists(select 1 from public.meeting_actions a join public.project_tasks t on t.id=a.project_task_id where a.id=:'aid_project' and t.project_id=:'pid'));
insert into public.meeting_actions(meeting_id,title,pic_id) values(:'mid','  TUGAS   project ',auth.uid()) returning id as aid_duplicate_project \gset
select test.check('normalized project title duplicate rejected',test.fails(format('select public.meeting_convert_actions(%L,array[%L]::uuid[],%L,null,null)',:'mid',:'aid_duplicate_project',:'pid')));
insert into public.meeting_actions(meeting_id,title,pic_id) values(:'mid','TUGAS  To-do',auth.uid()) returning id as aid_duplicate_todo \gset
select test.check('normalized To-do title duplicate rejected',test.fails(format('select public.meeting_convert_todos(%L,array[%L]::uuid[])',:'mid',:'aid_duplicate_todo')));
reset role;
select test.login('Reni');
set local role authenticated;
select test.check('other team cannot read meeting',not exists(select 1 from public.meetings where id=:'mid'));
select test.check('other team cannot search meeting',not exists(select 1 from public.meeting_search('Agenda uji') where id=:'mid'));
select test.check('other team cannot read private audio metadata',not exists(select 1 from storage.objects where bucket_id='meeting-audio' and name=:'mid'||'/test.webm'));
reset role;
select test.login('Dewi');
set local role authenticated;
select test.check('leader sees team meeting',exists(select 1 from public.meetings where id=:'mid'));
reset role;
select test.login('Mario');
set local role authenticated;
update public.meetings set private=true where id=:'mid';
reset role;
select test.login('Dewi');
set local role authenticated;
select test.check('leader excluded from private meeting',not exists(select 1 from public.meetings where id=:'mid'));
reset role;
update public.profiles set qa_only=true,team_id=null,fills_daily=false where id=test.uid('Reni');
select test.login('Reni');
set local role authenticated;
select test.check('meeting QA-only account cannot insert',test.fails(format('insert into public.meetings(title,owner_id,team_id) values(%L,auth.uid(),public.my_team_id())','QA forbidden')));
reset role;
select test.uid('Mario') as mario \gset
select test.login('Mario');
set local role service_role;
update public.ai_settings set enabled=true where feature='meeting_ai';
select public.meeting_ai_reserve(:'mid',:'mario','ask','gpt-5.4-mini-2026-03-17',0.05,5) as rid \gset
reset role;
select test.check('Meeting usage enters shared AI ledger',exists(select 1 from public.ai_usage_events where id=:'rid' and feature='meeting_ai' and meeting_id=:'mid' and status='pending'));
select test.check('Meeting feature budget is five USD',exists(select 1 from public.ai_settings where feature='meeting_ai' and monthly_budget_usd=5));
set local role service_role;
select public.meeting_ai_finish(:'rid',true,10,20,null,null) as finished \gset
reset role;
select test.check('Meeting usage finishes in shared ledger',:'finished'::boolean and exists(select 1 from public.ai_usage_events where id=:'rid' and status='success'));
select test.login('Mario');
set local role authenticated;
update public.meetings set notes='Catatan untuk worker' where id=:'mid';
select public.meeting_ai_enqueue_job(:'mid','analyze') as jid \gset
select test.check('meeting worker job queued transactionally',exists(select 1 from public.meeting_ai_jobs where id=:'jid' and status='queued') and exists(select 1 from public.meetings where id=:'mid' and process_status='queued'));
select test.check('meeting worker enqueue idempotent',public.meeting_ai_enqueue_job(:'mid','analyze')=:'jid');
reset role;
set local role service_role;
select id as claimed_jid,attempts as claimed_attempts from public.meeting_ai_claim_job() \gset
reset role;
select test.check('meeting worker claim creates a lease',:'claimed_jid'=:'jid' and :'claimed_attempts'::integer=1 and exists(select 1 from public.meeting_ai_jobs where id=:'jid' and lease_until>now()));
do $$ begin
  if exists(select 1 from test.results where (name like 'meeting %' or name like 'shared AI %' or name like 'normalized %') and not ok) then raise exception 'Meeting AI RLS checks failed'; end if;
end $$;
rollback;
