-- Rollback B008 (hanya jika tracking publik terbuka harus dipulihkan sementara).
grant select on public.marketing_request_tracking to anon;
drop function if exists public.track_marketing_request(uuid);
