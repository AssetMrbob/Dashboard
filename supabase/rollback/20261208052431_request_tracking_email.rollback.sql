-- Rollback 20261208052431_request_tracking_email (tidak menyentuh data).
drop function if exists public.requests_for_email(text);
