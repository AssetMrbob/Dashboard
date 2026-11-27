-- Riwayat dari sheet boleh berstatus berjalan/selesai tanpa tanggal penjadwalan
-- karena sheet lama tidak menyimpan tanggal kalender yang dapat dipercaya.
alter table public.marketing_requests
  add column legacy_pic_name text not null default '';

alter table public.marketing_requests
  drop constraint request_status_schedule;

alter table public.marketing_requests
  add constraint request_status_schedule check (
    status = 'antrian'
    or (scheduled_date is not null and pic_id is not null)
    or (external_source = 'sheet_2026' and scheduled_date is null and status in ('dikerjakan', 'selesai'))
  );

-- View publik tetap hanya menampilkan ringkasan, termasuk PIC dari arsip lama.
create or replace view public.marketing_request_tracking as
select id, division, title, requested_deadline, scheduled_date, status,
  review_status,
  coalesce((select nickname from public.profiles where id = pic_id), nullif(legacy_pic_name, '')) as pic_name,
  created_at, updated_at
from public.marketing_requests;
