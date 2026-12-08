-- Rollback 20261208155000_hapus_todo_produksi: kembalikan pembuatan to-do Produksi otomatis
-- (definisi produksi sebelum 8 Des 2026). To-do yang sudah dihapus tidak dikembalikan.
create or replace function public.content_script_acc_todo() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare
  otype text;
  n int;
  prev text := current_setting('app.jalur_sistem', true);
begin
  perform set_config('app.jalur_sistem', 'on', true);

  if tg_op = 'UPDATE' and old.pic_id is not null and new.pic_id is distinct from old.pic_id then
    if new.pic_id is not null
       and not exists (select 1 from public.todos where content_item_id = new.id and user_id = new.pic_id) then
      update public.todos set user_id = new.pic_id
       where content_item_id = new.id and user_id = old.pic_id and not done;
      get diagnostics n = row_count;
      if n > 0 then
        delete from public.content_todo_history where content_item_id = new.id and user_id = old.pic_id;
        insert into public.content_todo_history (content_item_id, user_id) values (new.id, new.pic_id)
        on conflict do nothing;
        insert into public.notifications (user_id, kind, title, body, link)
        values (new.pic_id, 'konten', 'Tugas produksi dialihkan ke kamu', new.title, '/kalender/' || new.id);
      end if;
    else
      delete from public.todos where content_item_id = new.id and user_id = old.pic_id and not done;
      get diagnostics n = row_count;
      if n > 0 then
        delete from public.content_todo_history where content_item_id = new.id and user_id = old.pic_id;
      end if;
    end if;
  end if;

  if new.script_status = 'naskah_acc' and new.pic_id is not null
     and (tg_op = 'INSERT' or old.script_status is distinct from 'naskah_acc' or old.pic_id is distinct from new.pic_id)
     and not exists (select 1 from public.todos where content_item_id = new.id and user_id = new.pic_id)
     and not exists (select 1 from public.content_todo_history where content_item_id = new.id and user_id = new.pic_id) then
    otype := case new.format
      when 'grafis' then 'Grafis' when 'carousel' then 'Grafis'
      when 'reels_video' then 'Video' when 'story' then 'Story' else null end;
    insert into public.todos (user_id, title, date, deadline, output_type, category, content_item_id)
    values (new.pic_id, left('Produksi: ' || new.title, 300), public.today_wib(),
            (new.publish_at at time zone 'Asia/Jakarta')::date, otype, 'Konten', new.id);
    insert into public.content_todo_history (content_item_id, user_id) values (new.id, new.pic_id)
    on conflict do nothing;
    insert into public.notifications (user_id, kind, title, body, link)
    values (new.pic_id, 'konten', 'Naskah ACC, siap diproduksi', new.title, '/kalender/' || new.id);
  end if;

  perform set_config('app.jalur_sistem', coalesce(prev, ''), true);
  return new;
end $function$;
