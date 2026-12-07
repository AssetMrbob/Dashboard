-- Rollback migrasi pemohon_request_saya (aman: tidak menyentuh data).
drop function if exists public.my_marketing_requests();
drop index if exists public.marketing_requests_requester_email_lower_idx;
