-- Tahap "Revisi" untuk project (board: Belum mulai, Berjalan, Revisi, Selesai).
-- Aditif: nilai enum baru; baris yang ada tidak berubah. Tugas project memakai tipe yang sama tetapi UI tugas tetap 3 tahap.
alter type public.project_status add value if not exists 'revisi' after 'berjalan';

-- Sinkron project dari request Marketing: project Revisi ↔ request Revisi (sebelumnya request Revisi
-- hanya "ditahan" saat project Berjalan karena project belum punya tahap Revisi).
create or replace function public.sync_marketing_request_project() returns trigger
language plpgsql security definer set search_path = public as $$
declare target text;
begin
  if new.request_id is null then return new; end if;
  if tg_op = 'UPDATE' then
    if new.status is not distinct from old.status then return new; end if;
  end if;
  target := case new.status::text
    when 'selesai' then 'selesai'
    when 'revisi' then 'revisi'
    when 'berjalan' then 'dikerjakan'
    else 'dijadwalkan' end;
  update public.marketing_requests set status = target
    where id = new.request_id and review_status = 'disetujui' and status is distinct from target;
  return new;
end $$;

create or replace function public.sync_marketing_request_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare target public.project_status;
begin
  if new.status is distinct from old.status and new.scheduled_date is not null then
    target := (case new.status::text
      when 'selesai' then 'selesai'
      when 'dijadwalkan' then 'belum_mulai'
      when 'revisi' then 'revisi'
      else 'berjalan' end)::public.project_status;
    update public.projects set status = target
      where request_id = new.id and status is distinct from target;
  end if;
  return new;
end $$;
