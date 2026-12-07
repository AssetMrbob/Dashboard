-- SUDAH DIPASANG DI PRODUKSI (7 Des 2026, lewat Supabase MCP, nama migrasi: pemohon_request_saya).
-- Simpan di supabase/migrations/ agar repo sama dengan database.
create or replace function public.my_marketing_requests()
returns table (
  id uuid, title text, division text, request_type text, deliverable text, quantity text,
  purpose text, priority text, brief text, reference_url text, reference_file_url text,
  result_url text, requested_deadline date, scheduled_date date, status text,
  review_status text, review_note text, pic_name text, received_on date,
  created_at timestamptz, updated_at timestamptz, completed_at timestamptz
)
language sql stable security definer set search_path = public
as $$
  select r.id, r.title, r.division, r.request_type, r.deliverable, r.quantity,
         r.purpose, r.priority, r.brief, r.reference_url, r.reference_file_url,
         r.result_url, r.requested_deadline, r.scheduled_date, r.status,
         r.review_status, r.review_note,
         coalesce((select p.nickname from public.profiles p where p.id = r.pic_id), nullif(r.legacy_pic_name, '')) as pic_name,
         r.received_on, r.created_at, r.updated_at, r.completed_at
  from public.marketing_requests r
  join auth.users u on u.id = auth.uid()
  where u.email_confirmed_at is not null
    and length(trim(r.requester_email)) > 0
    and lower(trim(r.requester_email)) = lower(trim(u.email))
  order by r.created_at desc
  limit 500;
$$;
revoke all on function public.my_marketing_requests() from public, anon;
grant execute on function public.my_marketing_requests() to authenticated;
create index if not exists marketing_requests_requester_email_lower_idx
  on public.marketing_requests (lower(trim(requester_email)));
