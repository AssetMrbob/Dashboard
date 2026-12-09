\set ON_ERROR_STOP 1
begin;
select test.login('Cindy');
set role authenticated;
insert into public.content_items(title,platform,script_status,content) values('QA revision tracking','instagram','draft','[{"id":"qa-a","type":"paragraph","content":[{"type":"text","text":"Before"}]},{"id":"qa-b","type":"paragraph","content":[{"type":"text","text":"Next"}]}]') returning id as cid \gset
select public.qc_submit('QA revision tracking','naskah','grafis',test.uid('Dewi'),'https://creative.lkbimrbob.com/preview-dashboard/scripts-v3/'||:'cid','') as qid \gset
reset role;
select test.login('Dewi');
set role authenticated;
insert into public.script_comments(content_id,block_id,quote,body) values(:'cid','qa-a','Before','Please revise') returning id as cm \gset
select test.check('tracking: snapshot saved',(select revision_before->0->'content'->0->>'text'='Before' and revision_next_id='qa-b' from public.script_comments where id=:'cm'));
select public.qc_review(:'qid','revisi','minor','{}','QA revise','[]'::jsonb);
reset role;
select test.login('Cindy');
set role authenticated;
update public.content_items set content='[{"id":"qa-a","type":"paragraph","content":[{"type":"text","text":"After"}]},{"id":"qa-extra","type":"paragraph","content":[{"type":"text","text":"Added"}]},{"id":"qa-b","type":"paragraph","content":[{"type":"text","text":"Next"}]}]' where id=:'cid';
update public.script_comments set revision_ready=true where id=:'cm';
select test.check('tracking: captures changed and inserted adjacent block',(select revision_ready and jsonb_array_length(revision_after)=2 and revision_after->0->'content'->0->>'text'='After' from public.script_comments where id=:'cm'));
select test.check('tracking: editor cannot approve reviewers comment',test.fails(format('update public.script_comments set resolved=true where id=%L',:'cm')));
select updated_at as dv from public.content_items where id=:'cid' \gset
select updated_at as qv from public.qc_items where id=:'qid' \gset
select test.check('tracking: staff direct review denied',test.fails(format('select public.qc_review_script_revision(%L,%L,%L,%L,%L,%L,null,%L,%L)',:'qid',:'qv',:'cid','content',:'dv','acc','{}','')));
reset role;
select test.login('Dewi');
set role authenticated;
update public.script_comments set resolved=true where id=:'cm';
select test.check('tracking: reviewer approves and preserves history',(select resolved and not revision_ready and jsonb_array_length(revision_history)=2 from public.script_comments where id=:'cm'));
select public.qc_review_script_revision(:'qid',:'qv',:'cid','content',:'dv','acc',null,'{}','');
select test.check('tracking: direct ACC retains revision count and creates next round',(select status='acc' and total_revisi=1 from public.qc_items where id=:'qid') and (select count(*)=2 from public.qc_rounds where item_id=:'qid'));
select test.check('tracking: direct ACC syncs content',(select script_status='naskah_acc' and revision_count=1 from public.content_items where id=:'cid'));
reset role;
-- Advertising uses the same revision lifecycle, including deleted anchors and stale submissions.
select test.login('Reni');
set role authenticated;
insert into public.ad_scripts(team_id,title,platform,content) values(public.my_team_id(),'QA tracking ad','instagram','[{"id":"ad-a","type":"paragraph","content":[{"type":"text","text":"Old ad text"}]},{"id":"ad-b","type":"paragraph","content":[{"type":"text","text":"Remaining"}]}]') returning id as aid \gset
select public.qc_submit('QA tracking ad','naskah','video',test.uid('Ilham'),'https://creative.lkbimrbob.com/preview-dashboard/scripts-v3/ads/'||:'aid','') as aqid \gset
reset role;
select test.login('Ilham');
set role authenticated;
insert into public.ad_script_comments(script_id,block_id,quote,body) values(:'aid','ad-a','Old ad text','Delete this paragraph') returning id as acm \gset
select test.check('tracking: ad snapshot saved',(select revision_before->0->'content'->0->>'text'='Old ad text' from public.ad_script_comments where id=:'acm'));
select public.qc_review(:'aqid','revisi','major','{}','QA ad revise','[]'::jsonb);
reset role;
select test.login('Reni');
set role authenticated;
update public.ad_scripts set content='[{"id":"ad-b","type":"paragraph","content":[{"type":"text","text":"Remaining"}]}]' where id=:'aid';
update public.ad_script_comments set revision_ready=true where id=:'acm';
select test.check('tracking: deleted ad anchor is empty, not reattached',(select revision_ready and revision_after='[]'::jsonb from public.ad_script_comments where id=:'acm'));
select updated_at as adv from public.ad_scripts where id=:'aid' \gset
select updated_at as aqv from public.qc_items where id=:'aqid' \gset
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('tracking: cross-team leader direct review denied',test.fails(format('select public.qc_review_script_revision(%L,%L,%L,%L,%L,%L,null,%L,%L)',:'aqid',:'aqv',:'aid','ad',:'adv','acc','{}','')));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('tracking: stale ad version denied',test.fails(format('select public.qc_review_script_revision(%L,%L,%L,%L,%L,%L,null,%L,%L)',:'aqid',:'aqv',:'aid','ad','2000-01-01T00:00:00Z','acc','{}','')));
update public.ad_script_comments set resolved=true where id=:'acm';
select test.check('tracking: deleted ad block approval saved',(select resolved and revision_after='[]'::jsonb from public.ad_script_comments where id=:'acm'));
select public.qc_review_script_revision(:'aqid',:'aqv',:'aid','ad',:'adv','acc',null,'{}','');
select test.check('tracking: direct ad ACC preserves major score',(select status='acc' and total_revisi=1 and jenis='major' from public.qc_items where id=:'aqid'));
reset role;
do $ begin if exists(select 1 from test.results where name like 'tracking:%' and not ok) then raise exception 'Revision tracking QA failed';end if;end $$;
rollback;
