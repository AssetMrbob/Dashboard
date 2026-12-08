-- Recovery permintaan 8 Des 2026 (W7). SUDAH DIPASANG DI PRODUKSI (8 Des 2026, persetujuan Owner).
-- Keputusan Owner 8 Des: pemohon cukup mengetik email (tanpa password) untuk mengisi form
-- dan melacak request. Fungsi ini mengembalikan request yang dikirim dengan email itu.
-- Dipanggil server (/api/pemohon) dengan pembatas laju; kolom yang dikembalikan sama
-- dengan my_marketing_requests (tanpa nomor WhatsApp, tanpa id pengguna internal).
create or replace function public.requests_for_email(p_email text)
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
  where p_email is not null
    and length(p_email) between 6 and 200
    and lower(trim(p_email)) ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and length(trim(r.requester_email)) > 0
    and lower(trim(r.requester_email)) = lower(trim(p_email))
  order by r.created_at desc
  limit 300;
$$;
revoke all on function public.requests_for_email(text) from public, anon, authenticated;
grant execute on function public.requests_for_email(text) to anon, authenticated;
