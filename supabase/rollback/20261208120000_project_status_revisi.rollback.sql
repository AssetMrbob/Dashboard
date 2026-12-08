-- Rollback 20261208120000_project_status_revisi.
-- Nilai enum 'revisi' tidak bisa dihapus dari tipe Postgres; pindahkan dulu project/tugas berstatus revisi ke 'berjalan'.
update public.projects set status = 'berjalan' where status::text = 'revisi';
update public.project_tasks set status = 'berjalan' where status::text = 'revisi';

create or replace function public.sync_marketing_request_project() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.request_id is null then return new; end if;
  if tg_op = 'UPDATE' then
    if new.status is not distinct from old.status then return new; end if;
  end if;
  update public.marketing_requests set
      status = case
        when status = 'revisi' and new.status = 'berjalan' then 'revisi'
        else case new.status
        when 'selesai' then 'selesai'
        when 'berjalan' then 'dikerjakan'
        else 'dijadwalkan' end end
    where id = new.request_id and review_status = 'disetujui'
      and status is distinct from case
        when status = 'revisi' and new.status = 'berjalan' then 'revisi'
        else case new.status when 'selesai' then 'selesai' when 'berjalan' then 'dikerjakan' else 'dijadwalkan' end end;
  return new;
end $$;

create or replace function public.sync_marketing_request_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.scheduled_date is not null then
    update public.projects set status = case new.status
      when 'selesai' then 'selesai'::public.project_status
      when 'dijadwalkan' then 'belum_mulai'::public.project_status
      else 'berjalan'::public.project_status end
    where request_id = new.id and status is distinct from case new.status
      when 'selesai' then 'selesai'::public.project_status
      when 'dijadwalkan' then 'belum_mulai'::public.project_status
      else 'berjalan'::public.project_status end;
  end if;
  return new;
end $$;
