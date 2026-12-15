\set ON_ERROR_STOP 1
begin;
select test.login('Mario');
set role authenticated;
insert into public.content_items(title,platform,publish_at)
 values('QA bulk A','instagram','2026-12-15 09:00:00+07') returning id as a \gset
insert into public.content_items(title,platform,publish_at)
 values('QA bulk B','instagram','2026-12-16 15:30:00+07') returning id as b \gset
select test.check('bulk: both dates change', public.move_content_calendar_group(jsonb_build_array(
 jsonb_build_object('id',:'a','before_at','2026-12-15 09:00:00+07','after_at','2026-12-22 09:00:00+07'),
 jsonb_build_object('id',:'b','before_at','2026-12-16 15:30:00+07','after_at','2026-12-23 15:30:00+07'))) = 2);
select test.check('bulk: stale date rolls entire group back',test.fails(format($q$
 select public.move_content_calendar_group(jsonb_build_array(
 jsonb_build_object('id',%L,'before_at','2026-12-22 09:00:00+07','after_at','2026-12-24 09:00:00+07'),
 jsonb_build_object('id',%L,'before_at','2026-12-16 15:30:00+07','after_at','2026-12-25 15:30:00+07')))$q$,:'a',:'b')));
select test.check('bulk: first card unchanged after rejected group',exists(select 1 from public.content_items where id=:'a' and publish_at='2026-12-22 09:00:00+07'));
select test.check('bulk: undo restores both dates',public.move_content_calendar_group(jsonb_build_array(
 jsonb_build_object('id',:'a','before_at','2026-12-22 09:00:00+07','after_at','2026-12-15 09:00:00+07'),
 jsonb_build_object('id',:'b','before_at','2026-12-23 15:30:00+07','after_at','2026-12-16 15:30:00+07'))) = 2);
reset role;
select test.login('Reni');
set role authenticated;
insert into public.content_items(title,platform,publish_at)
 values('QA bulk YouTube','youtube','2026-12-15 10:00:00+07') returning id as yt \gset
select test.check('bulk: Marketing cannot move Instagram even in a mixed group',test.fails(format($q$
 select public.move_content_calendar_group(jsonb_build_array(
 jsonb_build_object('id',%L,'before_at','2026-12-15 10:00:00+07','after_at','2026-12-20 10:00:00+07'),
 jsonb_build_object('id',%L,'before_at','2026-12-15 09:00:00+07','after_at','2026-12-20 09:00:00+07')))$q$,:'yt',:'a')));
select test.check('bulk: authorized YouTube row unchanged on mixed denial',exists(select 1 from public.content_items where id=:'yt' and publish_at='2026-12-15 10:00:00+07'));
reset role;
select test.check('bulk: anonymous RPC denied',not has_function_privilege('anon','public.move_content_calendar_group(jsonb)','execute'));
rollback;
