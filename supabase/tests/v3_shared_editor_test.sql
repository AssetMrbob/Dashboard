\set ON_ERROR_STOP 1
begin;
select test.logout();
select test.check('shared editor: anon cannot call mention directory',not has_function_privilege('anon','public.ad_script_people(uuid)','EXECUTE'));
select test.check('shared editor: client cannot forge author',not has_column_privilege('authenticated','public.ad_script_comments','author_id','INSERT'));
select test.login('Reni');
set role authenticated;
insert into public.ad_scripts(team_id,title,platform) values(public.my_team_id(),'QA shared ad editor','instagram') returning id as ad_id \gset
select test.check('shared editor: same-team directory contains leader',exists(select 1 from public.ad_script_people(:'ad_id') where id=test.uid('Ilham')));
select test.check('shared editor: directory excludes other team',not exists(select 1 from public.ad_script_people(:'ad_id') where id=test.uid('Mario')));
insert into public.ad_script_comments(script_id,body,block_id,quote,quote_start,mentions) values(:'ad_id','QA inline mention','qa-anchor','QA selected text',3,array[test.uid('Ilham')]) returning id as comment_id \gset
select test.check('shared editor: anchored comment persisted',exists(select 1 from public.ad_script_comments where id=:'comment_id' and block_id='qa-anchor' and quote='QA selected text' and quote_start=3 and author_id=test.uid('Reni')));
select test.check('shared editor: other-team mention denied',test.fails(format('insert into public.ad_script_comments(script_id,body,mentions) values(%L,%L,array[%L::uuid])',:'ad_id','QA forbidden',test.uid('Mario'))));
select test.check('shared editor: blank quote denied',test.fails(format('insert into public.ad_script_comments(script_id,body,block_id) values(%L,%L,%L)',:'ad_id','QA bad anchor','qa-anchor')));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('shared editor: mention notification reaches eligible user',exists(select 1 from public.notifications where kind='konten' and title='Komentar naskah iklan' and link='/naskah/ads/'||:'ad_id'));
insert into public.ad_script_comments(script_id,parent_id,body,block_id,quote,quote_start) values(:'ad_id',:'comment_id','QA reply','forged-block','ignored',0) returning id as reply_id \gset
select test.check('shared editor: replies strip anchor',exists(select 1 from public.ad_script_comments where id=:'reply_id' and parent_id=:'comment_id' and block_id is null and quote='' and quote_start is null));
select test.check('shared editor: nested reply denied',test.fails(format('insert into public.ad_script_comments(script_id,parent_id,body) values(%L,%L,%L)',:'ad_id',:'reply_id','QA nested')));
update public.ad_script_comments set resolved=true where id=:'comment_id';
select test.check('shared editor: leader resolves',exists(select 1 from public.ad_script_comments where id=:'comment_id' and resolved));
reset role;
select test.login('Mario');
set role authenticated;
select test.check('shared editor: cross-team directory returns no rows',not exists(select 1 from public.ad_script_people(:'ad_id')));
select test.check('shared editor: cross-team anchor read denied',not exists(select 1 from public.ad_script_comments where id=:'comment_id'));
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('shared editor: SPV can read directory and comment',exists(select 1 from public.ad_script_people(:'ad_id') where id=test.uid('Reni')) and exists(select 1 from public.ad_script_comments where id=:'comment_id'));
reset role;
select test.logout();
select case when ok then 'LULUS' else 'GAGAL' end as hasil,name as uji from test.results where name like 'shared editor:%' order by n;
do $$begin if exists(select 1 from test.results where not ok) then raise exception 'Shared editor database QA failed';end if;end$$;
rollback;
