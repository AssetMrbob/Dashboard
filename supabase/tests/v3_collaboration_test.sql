\set ON_ERROR_STOP 1
begin;
select test.logout();
select test.check('v3 collaboration: RLS enabled on all new tables', (select count(*)=5 and bool_and(relrowsecurity) from pg_class where oid in ('public.team_issues'::regclass,'public.team_issue_history'::regclass,'public.script_comments'::regclass,'public.ad_scripts'::regclass,'public.ad_script_comments'::regclass)));
select test.check('v3 collaboration: anonymous cannot read new tables', not exists(select 1 from unnest(array['team_issues','team_issue_history','script_comments','ad_scripts','ad_script_comments']) t where has_table_privilege('anon','public.'||t,'SELECT')));
select test.check('v3 collaboration: client cannot write history or fake comment author',not has_table_privilege('authenticated','public.team_issue_history','INSERT') and not has_column_privilege('authenticated','public.script_comments','author_id','INSERT') and not has_column_privilege('authenticated','public.script_comments','body','UPDATE'));
select test.login('Dewi');
set role authenticated;
insert into public.team_issues(team_id,pic_id,title,category,description) values(public.my_team_id(),test.uid('Mario'),'QA V3 issue','Internal','Synthetic test') returning id as issue_id \gset
select test.check('v3 collaboration: leader creates issue and automatic history', (select count(*)=1 from public.team_issue_history where issue_id=:'issue_id'::uuid and actor_id=test.uid('Dewi') and status='Open'));
select test.check('v3 collaboration: cross-team PIC rejected', test.fails(format('update public.team_issues set pic_id=%L where id=%L',test.uid('Reni'),:'issue_id')));
select test.check('v3 collaboration: status note required',test.fails(format('update public.team_issues set status=''Solved'' where id=%L',:'issue_id')));
update public.team_issues set status='Solved',change_note='QA resolved' where id=:'issue_id';
select test.check('v3 collaboration: solved timestamp and history persisted',exists(select 1 from public.team_issues where id=:'issue_id' and solved_at is not null) and (select count(*)=2 from public.team_issue_history where issue_id=:'issue_id'));
reset role;
select test.login('Mario');
set role authenticated;
select test.check('v3 collaboration: PIC reads assigned issue and notification',exists(select 1 from public.team_issues where id=:'issue_id') and exists(select 1 from public.notifications where kind='team_issue' and title like '%QA V3 issue%'));
with changed as (update public.team_issues set status='Open',change_note='QA unauthorized' where id=:'issue_id' returning id) select test.check('v3 collaboration: member cannot change issue status',not exists(select 1 from changed));
insert into public.content_items(title,platform) values('QA V3 script','instagram') returning id as script_id \gset
insert into public.script_comments(content_id,body,block_id,quote,mentions) values(:'script_id','QA comment','qa-block','QA anchor',array[test.uid('Cindy')]) returning id as comment_id \gset
select test.check('v3 collaboration: comment author server assigned',exists(select 1 from public.script_comments where id=:'comment_id' and author_id=test.uid('Mario') and author_name='Mario'));
select test.check('v3 collaboration: cross-team mention rejected',test.fails(format('insert into public.script_comments(content_id,body,mentions) values(%L,''bad mention'',array[%L::uuid])',:'script_id',test.uid('Reni'))));
reset role;
select test.login('Cindy');
set role authenticated;
select test.check('v3 collaboration: mention recipient receives notification',exists(select 1 from public.notifications where kind='konten' and title='Komentar naskah' and body like '%QA V3 script%'));
insert into public.script_comments(content_id,parent_id,body) values(:'script_id',:'comment_id','QA reply');
select test.check('v3 collaboration: same-team reply stored independently',(select count(*)=1 from public.script_comments where parent_id=:'comment_id' and author_id=test.uid('Cindy')));
with changed as (update public.script_comments set resolved=true where id=:'comment_id' returning id) select test.check('v3 collaboration: unauthorized resolve denied',not exists(select 1 from changed));
reset role;
select test.login('Mario');
set role authenticated;
update public.script_comments set resolved=true where id=:'comment_id';
select test.check('v3 collaboration: comment author resolves',exists(select 1 from public.script_comments where id=:'comment_id' and resolved));
reset role;
select test.login('Reni');
set role authenticated;
select test.check('v3 collaboration: Marketing cannot read Sosmed issues and comments',not exists(select 1 from public.team_issues where id=:'issue_id') and not exists(select 1 from public.script_comments where content_id=:'script_id'));
select test.check('v3 collaboration: Marketing cannot comment on Sosmed content',test.fails(format('insert into public.script_comments(content_id,body) values(%L,''QA forbidden'')',:'script_id')));
insert into public.ad_scripts(team_id,title,platform) values(public.my_team_id(),'QA V3 advertisement','instagram') returning id as ad_id \gset
insert into public.ad_script_comments(script_id,body) values(:'ad_id','QA ad comment') returning id as ad_comment_id \gset
select test.check('v3 collaboration: Marketing ad create and comment succeed',exists(select 1 from public.ad_scripts where id=:'ad_id' and created_by=test.uid('Reni')) and exists(select 1 from public.ad_script_comments where id=:'ad_comment_id' and author_id=test.uid('Reni')));
reset role;
select test.login('Mario');
set role authenticated;
select test.check('v3 collaboration: Sosmed cannot read Marketing ads',not exists(select 1 from public.ad_scripts where id=:'ad_id') and not exists(select 1 from public.ad_script_comments where script_id=:'ad_id'));
select test.check('v3 collaboration: Sosmed cannot comment on Marketing ads',test.fails(format('insert into public.ad_script_comments(script_id,body) values(%L,''QA forbidden'')',:'ad_id')));
reset role;
select test.login('Ilham');
set role authenticated;
insert into public.ad_script_comments(script_id,parent_id,body) values(:'ad_id',:'ad_comment_id','QA ad reply');
update public.ad_script_comments set resolved=true where id=:'ad_comment_id';
select test.check('v3 collaboration: Marketing leader replies and resolves',exists(select 1 from public.ad_script_comments where parent_id=:'ad_comment_id' and author_id=test.uid('Ilham')) and exists(select 1 from public.ad_script_comments where id=:'ad_comment_id' and resolved));
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('v3 collaboration: SPV can read both teams',exists(select 1 from public.ad_scripts where id=:'ad_id') and exists(select 1 from public.team_issues where id=:'issue_id') and exists(select 1 from public.script_comments where content_id=:'script_id'));
select test.check('v3 collaboration: ad excluded from organic content',not exists(select 1 from public.content_items where title='QA V3 advertisement'));
reset role;
select test.logout();
select case when ok then 'LULUS' else 'GAGAL' end as hasil,name as uji from test.results where name like 'v3 collaboration:%' order by n;
do $$begin if exists(select 1 from test.results where not ok) then raise exception 'V3 collaboration tests failed';end if;end$$;
rollback;
