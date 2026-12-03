-- B008: tracking publik hanya untuk request milik pemohon (token = id request, UUID v4 acak).
-- Anon tidak lagi dapat membaca daftar; hanya mencari satu baris dengan id yang diketahui.
-- Akun dashboard (authenticated) tetap membaca view seperti sebelumnya.
create or replace function public.track_marketing_request(p_id uuid)
returns table (
  id uuid, division text, title text, requested_deadline date, scheduled_date date,
  status text, review_status text, pic_name text, created_at timestamptz,
  updated_at timestamptz, completed_at timestamptz, received_on date
)
language sql stable security definer set search_path = public as $$
  select v.id, v.division, v.title, v.requested_deadline, v.scheduled_date,
    v.status, v.review_status, v.pic_name, v.created_at, v.updated_at,
    v.completed_at, v.received_on
  from public.marketing_request_tracking v
  where p_id is not null and v.id = p_id
  limit 1
$$;
revoke all on function public.track_marketing_request(uuid) from public;
grant execute on function public.track_marketing_request(uuid) to anon, authenticated;
revoke all on public.marketing_request_tracking from anon;
