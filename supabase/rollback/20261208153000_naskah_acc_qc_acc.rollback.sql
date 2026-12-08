-- Rollback 20261208153000_naskah_acc_qc_acc. Status QC yang sudah di-ACC otomatis tidak dikembalikan.
drop trigger if exists content_items_naskah_acc_qc on public.content_items;
drop schema if exists naskah_qc_private cascade;
