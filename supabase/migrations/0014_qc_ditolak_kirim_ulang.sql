-- 0014: Karya Ditolak boleh dikirim ulang (seperti revisi), dan karya yang tujuannya sudah SPV
-- (Bayu) tidak bisa diteruskan ke SPV lagi. Hanya mengganti dua fungsi; tabel dan data tidak berubah.
-- Permintaan Owner 24 Nov 2026.

create or replace function public.qc_resubmit(p_item uuid, p_url text, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  it public.qc_items;
  n int;
begin
  select * into it from public.qc_items where id = p_item for update;
  if not found then raise exception 'Karya tidak ditemukan'; end if;
  if public.my_role() is null then raise exception 'Akun tidak aktif atau belum masuk'; end if;
  if it.creator_id <> auth.uid() and not public.is_super_admin() then
    raise exception 'Hanya pembuat karya yang bisa mengirim revisi';
  end if;
  if it.status not in ('revisi', 'ditolak') then raise exception 'Karya ini tidak sedang diminta revisi atau ditolak'; end if;

  select coalesce(max(round_no), 0) + 1 into n from public.qc_rounds where item_id = it.id and layer = it.layer;
  insert into public.qc_rounds (item_id, layer, round_no, file_url, note, submitted_by)
  values (it.id, it.layer, n, btrim(p_url), coalesce(p_note, ''), auth.uid());

  update public.qc_items set status = 'menunggu' where id = it.id;

  if it.layer = 1 then
    insert into public.notifications (user_id, kind, title, body, link)
    values (it.target_leader_id, 'qc_resubmit', 'Revisi dikirim ulang: ' || left(it.title, 120),
            it.creator_name || ' mengirim link baru (putaran ' || n || ').', '/qc');
  else
    insert into public.notifications (user_id, kind, title, body, link)
    select p.id, 'qc_resubmit', 'Revisi dikirim ulang (SPV): ' || left(it.title, 110),
           it.creator_name || ' mengirim link baru (putaran ' || n || ').', '/qc'
      from public.profiles p where p.role = 'super_admin' and p.active;
  end if;
end $$;

create or replace function public.qc_forward(p_item uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  it public.qc_items;
  link text;
begin
  select * into it from public.qc_items where id = p_item for update;
  if not found then raise exception 'Karya tidak ditemukan'; end if;
  if public.my_role() is null then raise exception 'Akun tidak aktif atau belum masuk'; end if;
  if not (it.target_leader_id = auth.uid() or public.is_super_admin()
          or (it.team_id is not null and public.can_manage_team(it.team_id))) then
    raise exception 'Hanya leader tujuan yang bisa meneruskan ke SPV';
  end if;
  if it.creator_id = auth.uid() and not public.is_super_admin() then
    raise exception 'Tidak bisa meneruskan karya sendiri';
  end if;
  if exists (select 1 from public.profiles where id = it.target_leader_id and role = 'super_admin') then
    raise exception 'Karya ini sudah dinilai oleh SPV (Bayu), tidak perlu diteruskan';
  end if;
  if it.layer <> 1 or it.status <> 'acc' or it.forwarded_at is not null then
    raise exception 'Hanya karya yang sudah ACC leader dan belum diteruskan yang bisa dikirim ke SPV';
  end if;

  select file_url into link from public.qc_rounds
   where item_id = it.id and layer = 1 order by round_no desc limit 1;

  update public.qc_items set layer = 2, status = 'menunggu', forwarded_at = now() where id = it.id;
  insert into public.qc_rounds (item_id, layer, round_no, file_url, note, submitted_by)
  values (it.id, 2, 1, link, 'Diteruskan oleh leader setelah ACC.', auth.uid());

  insert into public.notifications (user_id, kind, title, body, link)
  select p.id, 'qc_forward', 'QC untuk SPV: ' || left(it.title, 110),
         it.creator_name || ' · sudah ACC leader (' || it.target_leader_name || '), menunggu penilaian SPV.', '/qc'
    from public.profiles p where p.role = 'super_admin' and p.active;
  insert into public.notifications (user_id, kind, title, body, link)
  values (it.creator_id, 'qc_forward', 'Diteruskan ke SPV: ' || left(it.title, 110),
          'Karya sudah ACC leader dan sekarang dinilai SPV.', '/qc');
end $$;
