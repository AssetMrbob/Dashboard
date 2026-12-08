-- Rollback 20261208151000_notify_assignments.
drop trigger if exists take_bookings_people_notify on public.take_bookings;
drop trigger if exists content_items_pic_notify on public.content_items;
drop trigger if exists marketing_requests_pic_insert_notify on public.marketing_requests;
drop schema if exists assign_notify_private cascade;
