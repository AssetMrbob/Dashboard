-- Catat tanggal selesai yang sebenarnya untuk request baru. Arsip sheet lama
-- tetap NULL karena kolom Deal Done di sheet hanya berisi boolean.
alter table public.marketing_requests add column completed_at timestamptz;

create or replace function public.marketing_request_set_completed_at() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.completed_at := case when new.status = 'selesai' and new.external_source is null then now() else null end;
  elsif new.status is distinct from old.status then
    new.completed_at := case when new.status = 'selesai' then now() else null end;
  end if;
  return new;
end $$;

-- Nama zz memastikan guard pemohon berjalan lebih dulu pada INSERT.
create trigger zz_marketing_request_completed_at
  before insert or update of status on public.marketing_requests
  for each row execute function public.marketing_request_set_completed_at();

create or replace view public.marketing_request_tracking as
select id, division, title, requested_deadline, scheduled_date, status,
  review_status,
  coalesce((select nickname from public.profiles where id = pic_id), nullif(legacy_pic_name, '')) as pic_name,
  created_at, updated_at, completed_at
from public.marketing_requests;
