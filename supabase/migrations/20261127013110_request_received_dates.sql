-- Tanggal masuk asli terpisah dari created_at (waktu record diimpor).
alter table public.marketing_requests add column received_on date;

-- Data migration runs as database owner, outside the Marketing user session.
-- Hold the table lock while preserving the original audit/updated_at values.
alter table public.marketing_requests disable trigger user;
update public.marketing_requests
set received_on = case
  when external_source = 'sheet_2026'
    and external_id in ('55', '98', '99', '116', '117', '118', '119') then null
  else (created_at at time zone 'Asia/Jakarta')::date
end;
alter table public.marketing_requests enable trigger user;

create or replace function public.marketing_request_set_received_on() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Untuk form baru, tanggal masuk selalu berasal dari waktu server.
  -- Untuk arsip sheet, importer mengirim tanggal sumber atau NULL.
  if new.external_source is null then
    new.received_on := (coalesce(new.created_at, now()) at time zone 'Asia/Jakarta')::date;
  end if;
  return new;
end $$;

create trigger zz_marketing_request_received_on
  before insert on public.marketing_requests
  for each row execute function public.marketing_request_set_received_on();

create or replace view public.marketing_request_tracking as
select id, division, title, requested_deadline, scheduled_date, status,
  review_status,
  coalesce((select nickname from public.profiles where id = pic_id), nullif(legacy_pic_name, '')) as pic_name,
  created_at, updated_at, completed_at, received_on
from public.marketing_requests;
