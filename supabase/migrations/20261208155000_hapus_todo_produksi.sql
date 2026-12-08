-- To-do "Produksi: ..." otomatis dihapus dan tidak dibuat lagi (keputusan Owner 8 Des 2026):
-- produksi pasti dikerjakan mengikuti tanggal tayang di kalender konten.
-- Yang dipertahankan: notifikasi ke PIC saat naskah di-ACC.
create or replace function public.content_script_acc_todo() returns trigger
language plpgsql security definer set search_path = 'public' as $$
begin
  if new.script_status = 'naskah_acc' and new.pic_id is not null
     and (tg_op = 'INSERT' or old.script_status is distinct from 'naskah_acc') then
    insert into public.notifications (user_id, kind, title, body, link)
    values (new.pic_id, 'konten', 'Naskah ACC, siap diproduksi', new.title, '/kalender/' || new.id);
  end if;
  return new;
end $$;

-- Bersihkan to-do Produksi otomatis yang sudah terlanjur dibuat (hanya yang belum selesai).
select set_config('app.jalur_sistem', 'on', true);
delete from public.content_todo_history h
 where exists (select 1 from public.todos t where t.content_item_id = h.content_item_id and t.user_id = h.user_id and not t.done);
delete from public.todos where content_item_id is not null and not done;
