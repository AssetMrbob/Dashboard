\set ON_ERROR_STOP 1
begin;
select test.uid('Cindy') as owner_id, test.uid('Dewi') as other_id, test.uid('Bayu') as admin_id \gset
-- Run on synthetic local QA accounts only. No real user data.
select test.login('Cindy');
set local role authenticated;
insert into public.content_items(title,platform,script_status,content)
values('Realtime regression','instagram','draft','[{"id":"sync-a","type":"paragraph","content":[{"type":"text","text":"Before"}]}]') returning id as cid \gset
select public.qc_submit('Realtime regression','naskah','grafis',test.uid('Dewi'),'https://creative.lkbimrbob.com/preview-dashboard/scripts-v3/'||:'cid','') as qid \gset
reset role;
select test.login('Dewi'); set local role authenticated;
select public.qc_review(:'qid','revisi','minor','{}','QA revise','[]'::jsonb);
reset role;
select test.login('Cindy'); set local role authenticated;
update public.content_items set content='[{"id":"sync-a","type":"paragraph","content":[{"type":"text","text":"After"}]}]' where id=:'cid';
select updated_at as dv from public.content_items where id=:'cid' \gset
select updated_at as qv from public.qc_items where id=:'qid' \gset
reset role;
select test.login('Dewi'); set local role authenticated;
select public.qc_review_script_revision(:'qid',:'qv',:'cid','content',:'dv','acc',null,'{}','');
reset role;
select test.check('sync: approved script emits one transaction invalidation', (select count(*)=1 from realtime.messages where topic='dashboard:invalidate' and event='invalidate' and payload->>'scope'='workflow'));
select test.check('sync: approved script stored latest text', (select script_status='naskah_acc' and content->0->'content'->0->>'text'='After' from public.content_items where id=:'cid'));
select test.login('Zakki'); set local role authenticated;
select test.check('sync: graphic designer reads approved latest script', (select script_status='naskah_acc' and content->0->'content'->0->>'text'='After' from public.content_items where id=:'cid'));
reset role;

-- Verify user-specific routing independently of application mutation rules.
create temp table meetings(id uuid,owner_id uuid,team_id uuid,private boolean);
create trigger sync_test after insert or update or delete on meetings for each row execute function dashboard_sync_internal.invalidate_user('meetings');
insert into pg_temp.meetings values(gen_random_uuid(),:'owner_id',(select team_id from public.profiles where id=:'owner_id'),true);
select test.check('sync: private meeting only owner', (select count(*)=1 from realtime.messages where event='invalidate' and payload->>'scope'='meetings' and topic='dashboard:user:'||:'owner_id') and (select count(*)=1 from realtime.messages where event='invalidate' and payload->>'scope'='meetings'));
create temp table notifications(user_id uuid);
create trigger sync_test after insert or update or delete on notifications for each row execute function dashboard_sync_internal.invalidate_user('notifications');
-- Separate scope/recipient from the real QC notifications emitted above.
insert into pg_temp.notifications values(:'owner_id'),(:'owner_id');
select test.check('sync: notification dedup per recipient', (select count(*)=1 from realtime.messages where topic='dashboard:user:'||:'owner_id' and event='invalidate' and payload->>'scope'='notifications'));
create temp table ai_settings(id int);
create trigger sync_test after insert or update or delete on ai_settings for each row execute function dashboard_sync_internal.invalidate_user('admin');
insert into pg_temp.ai_settings values(1);
select test.check('sync: admin scope only SPV', (select count(*)=1 from realtime.messages where topic='dashboard:user:'||:'admin_id' and payload->>'scope'='admin') and (select count(*)=1 from realtime.messages where payload->>'scope'='admin'));
select test.check('sync: trigger functions not directly executable',not has_function_privilege('authenticated','dashboard_sync_internal.invalidate()','EXECUTE') and not has_function_privilege('anon','dashboard_sync_internal.invalidate_user()','EXECUTE'));

select test.login('Cindy'); set local role authenticated;
select set_config('realtime.topic','dashboard:user:'||:'owner_id',true);
select test.check('sync: own topic accessible',exists(select 1 from realtime.messages where payload->>'scope'='meetings'));
select set_config('realtime.topic','dashboard:user:'||:'other_id',true);
select test.check('sync: other topic denied',not exists(select 1 from realtime.messages));
select set_config('realtime.topic','dashboard:invalidate',true);
select test.check('sync: shared topic only shared rows',exists(select 1 from realtime.messages where payload->>'scope'='workflow') and not exists(select 1 from realtime.messages where topic<>'dashboard:invalidate'));
reset role;
set local role anon;
do $$ begin if exists(select 1 from realtime.messages) then raise exception 'Anonymous realtime read'; end if; end $$;
reset role;
do $$ begin if exists(select 1 from test.results where name like 'sync:%' and not ok) then raise exception 'Dashboard realtime SQL regression failed: %',(select string_agg(name,', ') from test.results where name like 'sync:%' and not ok);end if;end $$;
rollback;
