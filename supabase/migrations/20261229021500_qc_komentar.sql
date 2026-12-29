-- Komentar QC video & desain ala naskah: balasan, foto, catatan umum, dan ACC per komentar.
-- Data anotasi (qc_rounds.annotations), fungsi penilaian qc_*, dan rumus skor TIDAK diubah.
create table if not exists public.qc_comments (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.qc_items(id) on delete cascade,
  -- null = catatan umum. Selain itu yang dibalas: id anotasi, id catatan umum,
  -- 'ket-<id putaran>' (keterangan penilai) atau 'kirim-<id putaran>' (catatan pengirim).
  thread text check (length(thread) between 1 and 80),
  author_id uuid not null default auth.uid() references public.profiles(id),
  author_name text not null default '',
  body text not null default '',
  images text[] not null default '{}',
  created_at timestamptz not null default now(),
  constraint qc_comments_body_check check (length(btrim(body)) <= 2000 and (length(btrim(body)) >= 1 or cardinality(images) >= 1))
);
create index if not exists qc_comments_item_idx on public.qc_comments(item_id, created_at);
create index if not exists qc_comments_author_idx on public.qc_comments(author_id);

create table if not exists public.qc_comment_acc (
  item_id uuid not null references public.qc_items(id) on delete cascade,
  annotation_id text not null check (length(annotation_id) between 1 and 64),
  acc_by uuid not null default auth.uid() references public.profiles(id),
  acc_at timestamptz not null default now(),
  primary key (item_id, annotation_id)
);
create index if not exists qc_comment_acc_by_idx on public.qc_comment_acc(acc_by);

alter table public.qc_comments enable row level security;
alter table public.qc_comment_acc enable row level security;
revoke all on public.qc_comments, public.qc_comment_acc from public, anon, authenticated;
grant select, delete on public.qc_comments, public.qc_comment_acc to authenticated;
grant insert (item_id, thread, body, images) on public.qc_comments to authenticated;
grant insert (item_id, annotation_id) on public.qc_comment_acc to authenticated;

-- Syarat penilai sama persis dengan qc_review.
create or replace function public.qc_can_review(p_item uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and public.my_role() is not null and exists (
    select 1 from public.qc_items i where i.id = p_item
      and (public.is_super_admin() or (i.layer = 1 and i.creator_id <> auth.uid()
        and (i.target_leader_id = auth.uid() or (i.team_id is not null and public.can_manage_team(i.team_id))))))
$$;
revoke all on function public.qc_can_review(uuid) from public, anon;
grant execute on function public.qc_can_review(uuid) to authenticated;

-- Yang bisa membuka karyanya (RLS qc_items, termasuk batas akun QA) bisa membaca dan berkomentar.
create policy qc_comments_read on public.qc_comments for select to authenticated
  using (exists (select 1 from public.qc_items i where i.id = item_id));
create policy qc_comments_insert on public.qc_comments for insert to authenticated
  with check (author_id = auth.uid() and public.my_role() is not null and exists (select 1 from public.qc_items i where i.id = item_id));
create policy qc_comments_delete on public.qc_comments for delete to authenticated
  using (author_id = auth.uid() and public.my_role() is not null);
create policy qc_comment_acc_read on public.qc_comment_acc for select to authenticated
  using (exists (select 1 from public.qc_items i where i.id = item_id));
create policy qc_comment_acc_insert on public.qc_comment_acc for insert to authenticated
  with check (acc_by = auth.uid() and exists (select 1 from public.qc_items i where i.id = item_id) and public.qc_can_review(item_id));
create policy qc_comment_acc_delete on public.qc_comment_acc for delete to authenticated
  using (exists (select 1 from public.qc_items i where i.id = item_id) and public.qc_can_review(item_id));

create schema if not exists qc_comment_private;
revoke all on schema qc_comment_private from public, anon, authenticated;

create or replace function qc_comment_private.comment_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare actor text;
begin
  select p.nickname into actor from public.profiles p where p.id = auth.uid() and p.active;
  if actor is null then raise exception 'Akun tidak aktif atau belum masuk' using errcode = '42501'; end if;
  new.author_id := auth.uid(); new.author_name := actor; new.created_at := now();
  if new.thread is not null and not (
    exists (select 1 from public.qc_rounds r, jsonb_array_elements(r.annotations) a where r.item_id = new.item_id and a->>'id' = new.thread)
    or exists (select 1 from public.qc_rounds r where r.item_id = new.item_id and new.thread in ('ket-' || r.id::text, 'kirim-' || r.id::text))
    or exists (select 1 from public.qc_comments c where c.item_id = new.item_id and c.thread is null and c.id::text = new.thread)
  ) then raise exception 'Komentar yang dibalas tidak ditemukan'; end if;
  return new;
end $$;

create or replace function qc_comment_private.acc_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.qc_rounds r, jsonb_array_elements(r.annotations) a where r.item_id = new.item_id and a->>'id' = new.annotation_id) then
    raise exception 'Komentar tidak ditemukan';
  end if;
  new.acc_by := auth.uid(); new.acc_at := now();
  return new;
end $$;

-- Menghapus catatan umum ikut menghapus balasannya.
create or replace function qc_comment_private.comment_cleanup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.thread is null then delete from public.qc_comments where item_id = old.item_id and thread = old.id::text; end if;
  return null;
end $$;

create or replace function qc_comment_private.comment_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Foto yang menyertai keputusan revisi: notifikasi "Revisi" sudah dikirim, jangan dobel.
  if btrim(new.body) = '' and new.thread is not null and exists (select 1 from public.qc_rounds r
    where r.item_id = new.item_id and r.reviewed_by = new.author_id and r.reviewed_at > now() - interval '5 minutes') then return null; end if;
  insert into public.notifications(user_id, kind, title, body, link, actor_id)
  select distinct p.id, 'qc_comment', 'Komentar QC: ' || left(i.title, 120),
    new.author_name || ': ' || case when btrim(new.body) = '' then 'mengirim foto' else left(btrim(new.body), 300) end,
    qc_activity_private.context_link(i.id), new.author_id
  from public.qc_items i join public.profiles p on p.active and p.id <> new.author_id
  where i.id = new.item_id and (
    p.id = i.creator_id
    or p.id = (select r.reviewed_by from public.qc_rounds r where r.item_id = i.id and r.reviewed_by is not null order by r.layer desc, r.round_no desc limit 1)
    or (p.id = i.target_leader_id and i.layer = 1)
    or p.id in (select c.author_id from public.qc_comments c where c.item_id = i.id and new.thread is not null and (c.thread = new.thread or c.id::text = new.thread)));
  return null;
end $$;
revoke all on all functions in schema qc_comment_private from public, anon, authenticated;

create trigger qc_comment_guard before insert on public.qc_comments for each row execute function qc_comment_private.comment_guard();
-- Aturan foto yang sama dengan komentar naskah: maks 4 dan hanya unggahan milik penulisnya.
create trigger zz_comment_images before insert on public.qc_comments for each row execute function creative_collaboration_private.comment_images_guard();
create trigger qc_comment_event after insert on public.qc_comments for each row execute function qc_comment_private.comment_event();
create trigger qc_comment_cleanup after delete on public.qc_comments for each row execute function qc_comment_private.comment_cleanup();
create trigger qc_comment_acc_guard before insert on public.qc_comment_acc for each row execute function qc_comment_private.acc_guard();

create or replace function public.storage_konten_referenced(p_name text) returns boolean
language sql stable security invoker set search_path = public as $$
  select p_name is not null and length(p_name) > 40 and (
    exists (select 1 from public.projects where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.content_items where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.ad_scripts where strpos(content::text, p_name) > 0)
    or exists (select 1 from public.script_comments where images @> array['storage://konten/' || p_name])
    or exists (select 1 from public.ad_script_comments where images @> array['storage://konten/' || p_name])
    or exists (select 1 from public.qc_comments where images @> array['storage://konten/' || p_name]))
$$;
revoke all on function public.storage_konten_referenced(text) from public, anon;
grant execute on function public.storage_konten_referenced(text) to authenticated;
