-- Runs only in the existing temporary PostgreSQL cluster after baseline tests.
select test.login('Mario');
set role authenticated;
select test.check('booking: create Sony + mic 1',
 public.save_take_booking(null,null,'Studio','QA Sony',((public.today_wib()+2)::text||'T09:00:00+07:00')::timestamptz,((public.today_wib()+2)::text||'T09:30:00+07:00')::timestamptz,array['sony','saramonic-1'],array[test.uid('Mario')],'booked') is not null);
reset role;
select test.login('Reni');
set role authenticated;
select test.check('booking: cross-team read schedule',exists(select 1 from public.take_bookings where purpose='QA Sony'));
select test.check('booking: Sony overlap denied',test.fails($$select public.save_take_booking(null,null,'Studio','QA conflict',starts_at,ends_at,array['sony'],array[test.uid('Reni')],'booked') from public.take_bookings where purpose='QA Sony'$$));
select test.check('booking: second Saramonic allowed', (select public.save_take_booking(null,null,'Other','QA Mic2',starts_at,ends_at,array['saramonic-2'],array[test.uid('Reni')],'booked') is not null from public.take_bookings where purpose='QA Sony'));
select test.check('booking: person conflict denied',test.fails($$select public.save_take_booking(null,null,'Other','QA person conflict',starts_at,ends_at,array['canon'],array[test.uid('Mario')],'booked') from public.take_bookings where purpose='QA Sony'$$));
select test.check('booking: no direct insert',test.fails($$insert into public.take_bookings(location,purpose,starts_at,ends_at) values('QA','bypass',now(),now()+interval '1 minute')$$));
select test.check('booking: cross-team edit denied',test.fails($$select public.save_take_booking(id,updated_at,location,purpose,starts_at,ends_at,resource_units,person_ids,'cancelled') from public.take_bookings where purpose='QA Sony'$$));
reset role;
select test.login('Mario');
set role authenticated;
select test.check('booking: owner can cancel',(select public.save_take_booking(id,updated_at,location,purpose,starts_at,ends_at,resource_units,person_ids,'cancelled') is not null from public.take_bookings where purpose='QA Sony'));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('booking: cancelled device available',(select public.save_take_booking(null,null,'Other','QA reuse',starts_at,ends_at,array['sony'],array[test.uid('Ilham')],'booked') is not null from public.take_bookings where purpose='QA Sony'));
reset role;
select test.logout();
do $$begin if exists(select 1 from test.results where not ok) then raise exception 'Booking candidate tests failed';end if;end$$;
select case when ok then 'LULUS' else 'GAGAL' end as hasil,name as uji from test.results where name like 'booking:%' order by n;
