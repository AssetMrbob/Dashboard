-- Naskah konten berstatus ACC = QC naskahnya ACC dan selesai (keputusan Owner 8 Des 2026).
-- QC naskah dikenali dari link putaran QC ke halaman naskah (/scripts-v3/<id>), sama seperti lib/naskah-qc.ts.
create schema if not exists naskah_qc_private;
revoke all on schema naskah_qc_private from public, anon, authenticated;

create or replace function naskah_qc_private.acc_qc_for_content(p_content uuid, p_title text) returns void
language plpgsql security definer set search_path = '' as $$
declare it public.qc_items; revisi_n int; hasil public.qc_jenis;
begin
  for it in
    select i.* from public.qc_items i
    where i.status in ('menunggu', 'revisi')
      and exists (select 1 from public.qc_rounds r where r.item_id = i.id and r.file_url ilike '%/scripts-v3/' || p_content::text || '%')
    for update
  loop
    -- Putaran yang masih menunggu dinilai ditutup sebagai ACC.
    update public.qc_rounds set decision = 'acc', jenis = null, kategori = '{}', reviewed_by = auth.uid(), reviewed_at = now(),
           keterangan = case when btrim(keterangan) = '' then 'ACC otomatis: naskah sudah di-ACC.' else keterangan end
     where item_id = it.id and layer = it.layer and decision is null;
    select count(*) into revisi_n from public.qc_rounds where item_id = it.id and layer = it.layer and decision = 'revisi';
    hasil := case
      when revisi_n = 0 then 'no_revisi'
      when exists (select 1 from public.qc_rounds where item_id = it.id and layer = it.layer and decision = 'revisi' and jenis = 'major') then 'major'
      else 'minor' end;
    if it.layer = 1 then
      update public.qc_items set status = 'acc', jenis = hasil, total_revisi = revisi_n, acc_at = now() where id = it.id;
    else
      update public.qc_items set status = 'acc', spv_jenis = hasil, spv_total_revisi = revisi_n, spv_acc_at = now() where id = it.id;
    end if;
    insert into public.notifications (user_id, kind, title, body, link)
    values (it.creator_id, 'qc_acc', 'ACC: ' || left(it.title, 110),
            'Naskah sudah di-ACC, QC selesai' || case when revisi_n > 0 then ' setelah ' || revisi_n || ' kali revisi.' else '.' end, '/qc');
  end loop;
end $$;

create or replace function naskah_qc_private.on_naskah_acc() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.script_status = 'naskah_acc' and (tg_op = 'INSERT' or old.script_status is distinct from 'naskah_acc') then
    perform naskah_qc_private.acc_qc_for_content(new.id, new.title);
  end if;
  return new;
end $$;
drop trigger if exists content_items_naskah_acc_qc on public.content_items;
create trigger content_items_naskah_acc_qc after insert or update of script_status on public.content_items
  for each row execute function naskah_qc_private.on_naskah_acc();

-- Data lama: naskah yang sudah ACC tetapi QC-nya belum.
select naskah_qc_private.acc_qc_for_content(c.id, c.title) from public.content_items c where c.script_status = 'naskah_acc';
