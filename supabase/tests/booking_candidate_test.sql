-- Runs only in the existing temporary PostgreSQL cluster after baseline tests.
create function test.fails_state(stmt text, expected text) returns boolean
language plpgsql as $$
begin execute stmt; return false;
exception when others then return sqlstate=expected;
end $$;
grant execute on function test.fails_state(text,text) to authenticated;
select test.login('Mario');
set role authenticated;
select test.check('booking: create Sony + mic 1',
 public.save_take_booking(null,null,'Studio','QA Sony',((public.today_wib()+2)::text||'T09:00:00+07:00')::timestamptz,((public.today_wib()+2)::text||'T09:30:00+07:00')::timestamptz,array['sony','saramonic-1'],array[test.uid('Mario')],'booked') is not null);
reset role;
select test.login('Reni');
set role authenticated;
select test.check('booking: cross-team read schedule',exists(select 1 from public.take_bookings where purpose='QA Sony'));
select test.check('booking: Sony overlap denied',test.fails_state($$select public.save_take_booking(null,null,'Studio','QA conflict',starts_at,ends_at,array['sony'],array[test.uid('Reni')],'booked') from public.take_bookings where purpose='QA Sony'$$,'23P01'));
select test.check('booking: second Saramonic allowed', (select public.save_take_booking(null,null,'Other','QA Mic2',starts_at,ends_at,array['saramonic-2'],array[test.uid('Reni')],'booked') is not null from public.take_bookings where purpose='QA Sony'));
select test.check('booking: person conflict denied',test.fails_state($$select public.save_take_booking(null,null,'Other','QA person conflict',starts_at,ends_at,array['canon'],array[test.uid('Mario')],'booked') from public.take_bookings where purpose='QA Sony'$$,'23P01'));
select test.check('booking: no direct insert',test.fails_state($$insert into public.take_bookings(location,purpose,starts_at,ends_at) values('QA','bypass',now(),now()+interval '1 minute')$$,'42501'));
select test.check('booking: cross-team edit denied',test.fails_state($$select public.save_take_booking(id,updated_at,location,purpose,starts_at,ends_at,resource_units,person_ids,'cancelled') from public.take_bookings where purpose='QA Sony'$$,'42501'));
reset role;
select test.login('Mario');
set role authenticated;
select test.check('booking: owner can cancel',(select public.save_take_booking(id,updated_at,location,purpose,starts_at,ends_at,resource_units,person_ids,'cancelled') is not null from public.take_bookings where purpose='QA Sony'));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('booking: cancelled device available',(select public.save_take_booking(null,null,'Other','QA reuse',starts_at,ends_at,array['sony'],array[test.uid('Ilham')],'booked') is not null from public.take_bookings where purpose='QA Sony'));
reset role;
select test.login('Mario');
set role authenticated;
select test.check('booking: QC submission succeeds',public.qc_submit('QA Notification QC','desain','Feed',test.uid('Dewi'),'https://example.invalid/qa','') is not null);
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('booking: initial QC does not reach unassigned SPV',not exists(select 1 from public.notifications where kind='qc_submission' and title='Pengajuan QC: QA Notification QC'));
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('booking: initial QC reaches Leader',exists(select 1 from public.notifications where kind='qc_submission' and title='Pengajuan QC: QA Notification QC'));
reset role;
select test.login('Reni');
set role authenticated;
select test.check('booking: QC notification does not leak across teams',not exists(select 1 from public.notifications where title='Pengajuan QC: QA Notification QC'));
reset role;
select test.logout();
-- Additional regression cases on the shared schedule.
select test.login('Ilham');
set role authenticated;
select test.check('booking: adjacent Sony slot allowed', (select public.save_take_booking(null,null,'Other','QA Adjacent',ends_at,ends_at+interval '30 minutes',array['sony'],array[test.uid('Ilham')],'booked') is not null from public.take_bookings where purpose='QA reuse'));
select test.check('booking: duplicate physical unit rejected',test.fails_state($$select public.save_take_booking(null,null,'Other','QA Duplicate',starts_at,ends_at,array['saramonic-2','saramonic-2'],array[test.uid('Ilham')],'booked') from public.take_bookings where purpose='QA reuse'$$,'22023'));
select test.check('booking: stale edit rejected',test.fails_state($$select public.save_take_booking(id,updated_at-interval '1 second',location,purpose,starts_at,ends_at,resource_units,person_ids,'cancelled') from public.take_bookings where purpose='QA reuse'$$,'40001'));
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('booking: SPV gets booking event',exists(select 1 from public.notifications where kind='booking' and body like 'QA Sony%'));
reset role;
select test.login('Reni');
set role authenticated;
select test.check('booking: failed booking not persisted',not exists(select 1 from public.take_bookings where purpose in ('QA conflict','QA person conflict')));
with deleted as (delete from public.notifications where kind='booking' and user_id=test.uid('Bayu') returning id)
select test.check('booking: cannot delete another account notifications',(select count(*)=0 from deleted));
reset role;
select test.login('Bayu');
set role authenticated;
with deleted as (delete from public.notifications where kind='booking' and body like 'QA Sony%' returning id)
select test.check('booking: can delete own notifications',(select count(*)>0 from deleted));
reset role;
select test.logout();
do $$begin if exists(select 1 from test.results where not ok) then raise exception 'Booking candidate tests failed';end if;end$$;
select case when ok then 'LULUS' else 'GAGAL' end as hasil,name as uji from test.results where name like 'booking:%' order by n;
