-- =====================================================================
-- Phase 4 — Kalender konten (struktur baru, BLUEPRINT bagian 6).
-- Akses: tim Sosmed + Bayu. Hapus: Dewi (leader Sosmed) & Bayu.
-- Naskah ACC → otomatis membuat to-do untuk PIC Eksekutor.
-- Link postingan wajib saat Published.
-- =====================================================================

create type public.content_platform as enum ('instagram', 'tiktok', 'ig_story', 'youtube');
create type public.content_format as enum ('grafis', 'carousel', 'reels_video', 'story');
create type public.script_status as enum ('draft', 'revisi', 'naskah_acc');
create type public.production_status as enum ('take', 'editing', 'revisi', 'retake', 'drive');
create type public.thumbnail_status as enum ('editing', 'ready');
create type public.content_status as enum ('konten_acc', 'scheduled', 'published', 'takedown');

create table public.content_items (
  id                 uuid primary key default gen_random_uuid(),
  team_id            uuid not null references public.teams(id),
  created_by         uuid references public.profiles(id) on delete set null,
  title              text not null default 'Tanpa judul',
  platform           public.content_platform not null default 'instagram',
  format             public.content_format,
  pic_id             uuid references public.profiles(id) on delete set null,   -- PIC Eksekutor
  pillar             text,
  script_status      public.script_status not null default 'draft',
  production_status  public.production_status,
  thumbnail_status   public.thumbnail_status,
  content_status     public.content_status,
  revision_count     int not null default 0,          -- disiapkan, belum dipakai KPI
  is_idea            boolean not null default false,  -- Ide baru / Trend
  publish_at         timestamptz,
  post_url           text,
  talent             text not null default '',
  reference          text not null default '',
  assets             text not null default '',
  thumbnail_url      text,
  template           text not null default '',
  content            jsonb not null default '[]',
  script_acc_at      timestamptz,
  published_at       timestamptz,
  source             text not null default 'dashboard',   -- 'dashboard' | 'notion'
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint published_needs_link
    check (content_status is distinct from 'published' or coalesce(trim(post_url), '') <> '')
);
create index content_items_publish_idx on public.content_items(platform, publish_at);
create index content_items_pic_idx on public.content_items(pic_id);

create trigger content_items_touch before update on public.content_items
  for each row execute function public.touch_updated_at();
create trigger content_items_audit
  after insert or delete or update of script_status, production_status, thumbnail_status, content_status, pic_id, publish_at, post_url
  on public.content_items for each row execute function public.audit_trigger();

-- Hubungkan to-do ke konten (kolom disiapkan di Phase 2).
alter table public.todos
  add constraint todos_content_item_fk foreign key (content_item_id)
  references public.content_items(id) on delete set null;

-- ---------- Akses ----------
create or replace function public.is_sosmed_member() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_super_admin()
    or public.my_team_id() = (select id from public.teams where slug = 'sosmed'), false)
$$;

alter table public.content_items enable row level security;
create policy content_read on public.content_items
  for select to authenticated using (public.is_sosmed_member());
create policy content_insert on public.content_items
  for insert to authenticated with check (public.is_sosmed_member());
create policy content_update on public.content_items
  for update to authenticated using (public.is_sosmed_member()) with check (public.is_sosmed_member());
create policy content_delete on public.content_items
  for delete to authenticated using (public.can_manage_team(team_id));

-- ---------- Aturan otomatis ----------
create or replace function public.content_items_normalize() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.team_id is null then
    new.team_id := (select id from public.teams where slug = 'sosmed');
  end if;
  if tg_op = 'INSERT' and new.created_by is null then new.created_by := auth.uid(); end if;
  if tg_op = 'INSERT' and new.platform = 'ig_story' and new.format is null then new.format := 'story'; end if;

  if new.script_status = 'naskah_acc' and (tg_op = 'INSERT' or old.script_status is distinct from 'naskah_acc') then
    new.script_acc_at := now();
  elsif new.script_status <> 'naskah_acc' then
    new.script_acc_at := null;
  end if;

  if new.content_status = 'published' and (tg_op = 'INSERT' or old.content_status is distinct from 'published') then
    new.published_at := coalesce(new.publish_at, now());
  elsif new.content_status is distinct from 'published' and new.content_status is distinct from 'takedown' then
    new.published_at := null;
  end if;
  return new;
end $$;
create trigger content_items_normalize before insert or update on public.content_items
  for each row execute function public.content_items_normalize();

-- Naskah ACC → to-do untuk PIC Eksekutor (sekali per konten).
create or replace function public.content_script_acc_todo() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  otype text;
begin
  if new.script_status = 'naskah_acc' and new.pic_id is not null
     and (tg_op = 'INSERT' or old.script_status is distinct from 'naskah_acc' or old.pic_id is distinct from new.pic_id)
     and not exists (select 1 from public.todos where content_item_id = new.id and user_id = new.pic_id) then
    otype := case new.format
      when 'grafis' then 'Grafis' when 'carousel' then 'Grafis'
      when 'reels_video' then 'Video' when 'story' then 'Story' else null end;
    insert into public.todos (user_id, title, date, deadline, output_type, category, content_item_id)
    values (new.pic_id, 'Produksi: ' || new.title, public.today_wib(),
            (new.publish_at at time zone 'Asia/Jakarta')::date, otype, 'Konten', new.id);
    insert into public.notifications (user_id, kind, title, body, link)
    values (new.pic_id, 'konten', 'Naskah ACC, siap diproduksi', new.title, '/kalender/' || new.id);
  end if;
  return new;
end $$;
create trigger content_items_acc_todo after insert or update of script_status, pic_id on public.content_items
  for each row execute function public.content_script_acc_todo();

-- Hak eksekusi (mengikuti 0005)
do $$ declare f text; begin
  foreach f in array array['content_items_normalize()', 'content_script_acc_todo()'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('revoke execute on function public.%s from authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke execute on function public.%s from anon', f);
    end if;
  end loop;
  revoke execute on function public.is_sosmed_member() from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function public.is_sosmed_member() from anon;
  end if;
  grant execute on function public.is_sosmed_member() to authenticated;
end $$;

-- Daftar orang tim Sosmed (untuk pilihan PIC). Member biasa tidak bisa membaca
-- profil rekan lewat RLS, jadi fungsi ini hanya membuka nama, jabatan, avatar.
create or replace function public.sosmed_people()
returns table (id uuid, nickname text, job_title text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nickname, p.job_title, p.avatar_url
  from public.profiles p
  where public.is_sosmed_member()
    and p.active
    and p.team_id = (select id from public.teams where slug = 'sosmed')
  order by p.nickname
$$;
revoke execute on function public.sosmed_people() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function public.sosmed_people() from anon;
  end if;
end $$;
grant execute on function public.sosmed_people() to authenticated;
