-- Phase 7: Quality Control (QC) dengan putaran revisi.
-- Hanya MENAMBAH tabel, tipe, dan fungsi baru; tabel dan data yang sudah ada tidak diubah.
--
-- Alur: anggota mengajukan karya (putaran 1) -> leader menilai:
--   ACC, atau Minta Revisi (pilih Minor/Major + kategori + keterangan), atau Tolak.
-- Kalau Minta Revisi, anggota mengirim link baru di card yang sama (putaran berikutnya).
-- Dihitung sampai ACC. Total revisi = jumlah putaran yang dikembalikan.
-- Jenis akhir project (saat ACC): No Revisi bila ACC di putaran 1; selain itu Major bila ada
-- satu putaran Major, kalau tidak Minor. Nilai revisi dihitung di aplikasi (lib/qc.ts).
--
-- Dua lapis: lapis 1 = leader, lapis 2 = SPV (super admin). Setelah ACC leader, leader boleh
-- meneruskan ke SPV (qc_forward); siklus lalu mengulang dari awal di lapis 2 (putaran mulai 1 lagi).
-- Nilai revisi tim dihitung dari lapis 1 (kolom jenis/total_revisi/acc_at); lapis 2 dicatat terpisah
-- (spv_*) dan tidak mengubah nilai tim.

create type public.qc_type   as enum ('desain', 'video', 'naskah');
create type public.qc_status as enum ('menunggu', 'revisi', 'acc', 'ditolak');
create type public.qc_jenis  as enum ('no_revisi', 'minor', 'major');

create table public.qc_items (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null check (length(btrim(title)) between 1 and 200),
  type                public.qc_type not null,
  format              text not null default 'Request' check (length(format) between 1 and 60),
  creator_id          uuid not null references public.profiles(id) on delete cascade,
  creator_name        text not null default '',
  team_id             uuid references public.teams(id),
  target_leader_id    uuid not null references public.profiles(id),
  target_leader_name  text not null default '',
  status              public.qc_status not null default 'menunggu',
  jenis               public.qc_jenis,                       -- hasil akhir, terisi saat ACC
  total_revisi        int not null default 0 check (total_revisi between 0 and 1000),
  acc_at              timestamptz,                           -- ACC lapis 1 (leader)
  layer               smallint not null default 1 check (layer in (1, 2)),
  forwarded_at        timestamptz,
  spv_jenis           public.qc_jenis,
  spv_total_revisi    int not null default 0 check (spv_total_revisi between 0 and 1000),
  spv_acc_at          timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index qc_items_creator_idx on public.qc_items(creator_id, created_at desc);
create index qc_items_leader_idx  on public.qc_items(target_leader_id, status);
create index qc_items_acc_idx     on public.qc_items(creator_id, acc_at) where status = 'acc';

create table public.qc_rounds (
  id            uuid primary key default gen_random_uuid(),
  item_id       uuid not null references public.qc_items(id) on delete cascade,
  layer         smallint not null default 1 check (layer in (1, 2)),
  round_no      int not null check (round_no between 1 and 1000),
  file_url      text not null check (length(file_url) <= 1000 and file_url ~* '^https?://[^[:space:]]+$'),
  note          text not null default '' check (length(note) <= 2000),
  submitted_by  uuid references public.profiles(id),
  submitted_at  timestamptz not null default now(),
  decision      public.qc_status check (decision in ('revisi', 'acc', 'ditolak')),  -- null = menunggu dinilai
  jenis         public.qc_jenis check (jenis in ('minor', 'major')),                -- hanya untuk putaran revisi
  kategori      text[] not null default '{}' check (cardinality(kategori) <= 20),
  keterangan    text not null default '' check (length(keterangan) <= 4000),
  annotations   jsonb not null default '[]' check (jsonb_typeof(annotations) = 'array' and length(annotations::text) <= 200000),
  reviewed_by   uuid references public.profiles(id),
  reviewed_at   timestamptz,
  unique (item_id, layer, round_no),
  check ((decision = 'revisi') = (jenis is not null))
);
-- Paling banyak satu putaran terbuka (belum dinilai) per karya.
create unique index qc_rounds_open_idx on public.qc_rounds(item_id) where decision is null;

create trigger qc_items_touch before update on public.qc_items
  for each row execute function public.touch_updated_at();
create trigger qc_items_audit after insert or update or delete on public.qc_items
  for each row execute function public.audit_trigger();
create trigger qc_rounds_audit after insert or update or delete on public.qc_rounds
  for each row execute function public.audit_trigger();

-- ---------- RLS: hanya baca. Semua perubahan lewat fungsi di bawah ----------
alter table public.qc_items  enable row level security;
alter table public.qc_rounds enable row level security;

create policy qc_items_read on public.qc_items
  for select to authenticated
  using (public.my_role() is not null
         and (creator_id = auth.uid() or target_leader_id = auth.uid()
              or public.can_access(creator_id, team_id)));
-- Subquery ke qc_items ikut kena RLS qc_items, jadi putaran hanya terlihat oleh yang boleh melihat karyanya.
create policy qc_rounds_read on public.qc_rounds
  for select to authenticated
  using (exists (select 1 from public.qc_items i where i.id = item_id));

-- ---------- Daftar leader tujuan (anggota biasa tidak boleh membaca profil leader) ----------
create or replace function public.qc_leader_options()
returns table (id uuid, nickname text, job_title text, role public.app_role, team_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nickname, p.job_title, p.role, t.name
    from public.profiles p
    left join public.teams t on t.id = p.team_id
   where public.my_role() is not null
     and p.active and p.role in ('leader', 'super_admin')
   order by case p.role when 'leader' then 0 else 1 end, p.nickname
$$;

-- ---------- Ajukan karya (putaran 1) ----------
create or replace function public.qc_submit(
  p_title text, p_type public.qc_type, p_format text, p_leader uuid, p_url text, p_note text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
  lead public.profiles;
  new_id uuid;
begin
  select * into me from public.profiles where id = auth.uid() and active;
  if not found then raise exception 'Akun tidak aktif atau belum masuk'; end if;
  select * into lead from public.profiles
   where id = p_leader and active and role in ('leader', 'super_admin');
  if not found then raise exception 'Leader tujuan tidak valid'; end if;
  if lead.id = me.id and me.role <> 'super_admin' then
    raise exception 'Tidak bisa mengajukan QC ke diri sendiri';
  end if;

  insert into public.qc_items (title, type, format, creator_id, creator_name, team_id,
                               target_leader_id, target_leader_name)
  values (btrim(p_title), p_type, btrim(p_format), me.id, me.nickname, me.team_id, lead.id, lead.nickname)
  returning id into new_id;

  insert into public.qc_rounds (item_id, round_no, file_url, note, submitted_by)
  values (new_id, 1, btrim(p_url), coalesce(p_note, ''), me.id);

  insert into public.notifications (user_id, kind, title, body, link)
  values (lead.id, 'qc_submission', 'Pengajuan QC: ' || left(btrim(p_title), 120),
          me.nickname || ' mengajukan karya untuk dinilai.', '/qc');
  return new_id;
end $$;

-- ---------- Kirim ulang dengan link baru (putaran berikutnya, card yang sama) ----------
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
  if it.status <> 'revisi' then raise exception 'Karya ini tidak sedang diminta revisi'; end if;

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

-- ---------- Menilai putaran terbuka (lapis 1: leader tujuan; lapis 2: SPV/super admin) ----------
create or replace function public.qc_review(
  p_item uuid, p_decision public.qc_status, p_jenis public.qc_jenis,
  p_kategori text[], p_keterangan text, p_annotations jsonb
) returns public.qc_items
language plpgsql security definer set search_path = public as $$
declare
  it public.qc_items;
  rd public.qc_rounds;
  revisi_n int;
  hasil public.qc_jenis;
  teks text;
  lapis text;
begin
  select * into it from public.qc_items where id = p_item for update;
  if not found then raise exception 'Karya tidak ditemukan'; end if;
  if public.my_role() is null then raise exception 'Akun tidak aktif atau belum masuk'; end if;
  if it.layer = 1 then
    if not (it.target_leader_id = auth.uid() or public.is_super_admin()
            or (it.team_id is not null and public.can_manage_team(it.team_id))) then
      raise exception 'Hanya leader tujuan atau Bayu yang bisa menilai';
    end if;
  elsif not public.is_super_admin() then
    raise exception 'Lapis SPV hanya bisa dinilai oleh Bayu';
  end if;
  if it.creator_id = auth.uid() and not public.is_super_admin() then
    raise exception 'Tidak bisa menilai karya sendiri';
  end if;
  if it.status <> 'menunggu' then raise exception 'Karya ini tidak sedang menunggu penilaian'; end if;
  if p_decision not in ('revisi', 'acc', 'ditolak') then raise exception 'Keputusan tidak valid'; end if;
  lapis := case it.layer when 1 then '' else ' (SPV)' end;

  select * into rd from public.qc_rounds
   where item_id = it.id and layer = it.layer and decision is null order by round_no desc limit 1 for update;
  if not found then raise exception 'Tidak ada putaran yang menunggu penilaian'; end if;

  if p_decision = 'revisi' then
    if p_jenis not in ('minor', 'major') then raise exception 'Pilih jenis revisi: Minor atau Major'; end if;
    if btrim(coalesce(p_keterangan, '')) = ''
       and coalesce(cardinality(p_kategori), 0) = 0
       and jsonb_array_length(coalesce(p_annotations, '[]'::jsonb)) = 0 then
      raise exception 'Isi daftar revisi: kategori, keterangan, atau koreksi di gambar';
    end if;
  end if;

  update public.qc_rounds set
    decision    = p_decision,
    jenis       = case when p_decision = 'revisi' then p_jenis end,
    kategori    = case when p_decision = 'revisi' then coalesce(p_kategori, '{}') else '{}' end,
    keterangan  = btrim(coalesce(p_keterangan, '')),
    annotations = coalesce(p_annotations, '[]'::jsonb),
    reviewed_by = auth.uid(),
    reviewed_at = now()
  where id = rd.id;

  select count(*) into revisi_n from public.qc_rounds
   where item_id = it.id and layer = it.layer and decision = 'revisi';

  if p_decision = 'acc' then
    hasil := case
      when revisi_n = 0 then 'no_revisi'
      when exists (select 1 from public.qc_rounds
                    where item_id = it.id and layer = it.layer and decision = 'revisi' and jenis = 'major') then 'major'
      else 'minor' end;
    if it.layer = 1 then
      update public.qc_items set status = 'acc', jenis = hasil, total_revisi = revisi_n, acc_at = now()
       where id = it.id returning * into it;
    else
      update public.qc_items set status = 'acc', spv_jenis = hasil, spv_total_revisi = revisi_n, spv_acc_at = now()
       where id = it.id returning * into it;
    end if;
    insert into public.notifications (user_id, kind, title, body, link)
    values (it.creator_id, 'qc_acc', 'ACC' || lapis || ': ' || left(it.title, 110),
            case hasil when 'no_revisi' then 'Disetujui tanpa revisi.'
                       else 'Disetujui setelah ' || revisi_n || ' kali revisi (' ||
                            case hasil when 'major' then 'Major' else 'Minor' end || ').' end,
            '/qc');
    if it.layer = 2 then
      insert into public.notifications (user_id, kind, title, body, link)
      values (it.target_leader_id, 'qc_acc', 'ACC SPV: ' || left(it.title, 110), 'Karya disetujui oleh SPV.', '/qc');
    end if;
  elsif p_decision = 'revisi' then
    if it.layer = 1 then
      update public.qc_items set status = 'revisi', total_revisi = revisi_n
       where id = it.id returning * into it;
    else
      update public.qc_items set status = 'revisi', spv_total_revisi = revisi_n
       where id = it.id returning * into it;
    end if;
    teks := (case p_jenis when 'major' then 'Revisi Major' else 'Revisi Minor' end)
            || case when coalesce(cardinality(p_kategori), 0) > 0
                    then ': ' || array_to_string(p_kategori, ', ') else '' end
            || case when btrim(coalesce(p_keterangan, '')) <> ''
                    then '. ' || left(btrim(p_keterangan), 300) else '' end;
    insert into public.notifications (user_id, kind, title, body, link)
    values (it.creator_id, 'qc_revisi', 'Revisi' || lapis || ' ke-' || revisi_n || ': ' || left(it.title, 100), teks, '/qc');
  else
    if it.layer = 1 then
      update public.qc_items set status = 'ditolak', total_revisi = revisi_n
       where id = it.id returning * into it;
    else
      update public.qc_items set status = 'ditolak', spv_total_revisi = revisi_n
       where id = it.id returning * into it;
    end if;
    insert into public.notifications (user_id, kind, title, body, link)
    values (it.creator_id, 'qc_ditolak', 'Ditolak' || lapis || ': ' || left(it.title, 110),
            case when btrim(coalesce(p_keterangan, '')) <> '' then left(btrim(p_keterangan), 300)
                 else 'Karya ditolak.' end, '/qc');
  end if;
  return it;
end $$;

-- ---------- Leader meneruskan karya yang sudah ACC ke SPV: siklus mengulang dari awal (lapis 2) ----------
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

revoke all on function public.qc_leader_options() from public, anon;
revoke all on function public.qc_submit(text, public.qc_type, text, uuid, text, text) from public, anon;
revoke all on function public.qc_resubmit(uuid, text, text) from public, anon;
revoke all on function public.qc_forward(uuid) from public, anon;
revoke all on function public.qc_review(uuid, public.qc_status, public.qc_jenis, text[], text, jsonb) from public, anon;
grant execute on function public.qc_leader_options() to authenticated;
grant execute on function public.qc_submit(text, public.qc_type, text, uuid, text, text) to authenticated;
grant execute on function public.qc_resubmit(uuid, text, text) to authenticated;
grant execute on function public.qc_review(uuid, public.qc_status, public.qc_jenis, text[], text, jsonb) to authenticated;
grant execute on function public.qc_forward(uuid) to authenticated;
