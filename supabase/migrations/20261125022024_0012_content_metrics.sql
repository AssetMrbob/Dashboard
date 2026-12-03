-- =====================================================================
-- Phase 5 — Performa konten (tabel content_metrics & follower_metrics).
-- BLUEPRINT bagian 3, 5, dan 8 (Phase 5).
-- Metrik performa untuk konten Instagram, TikTok, YouTube.
-- Hitung otomatis: Engagement Rate (ER) dan status Konten Viral.
-- Sumber: API (Instagram) atau Manual (TikTok / input tim).
-- =====================================================================

create table if not exists public.content_metrics (
  id                  uuid primary key default gen_random_uuid(),
  content_item_id    uuid not null unique references public.content_items(id) on delete cascade,
  team_id             uuid references public.teams(id),
  views               integer not null default 0 check (views >= 0),
  reach               integer not null default 0 check (reach >= 0),
  likes               integer not null default 0 check (likes >= 0),
  comments            integer not null default 0 check (comments >= 0),
  shares              integer not null default 0 check (shares >= 0),
  saves               integer not null default 0 check (saves >= 0),
  watch_time_seconds  integer not null default 0 check (watch_time_seconds >= 0),
  retention_rate_3s   numeric(5,2) not null default 0 check (retention_rate_3s >= 0 and retention_rate_3s <= 100),
  engagement_rate     numeric(6,2) not null default 0 check (engagement_rate >= 0),
  is_viral            boolean not null default false,
  sumber              text not null default 'manual' check (sumber in ('api', 'manual')),
  fetched_at          timestamptz not null default now(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists content_metrics_item_idx on public.content_metrics(content_item_id);
create index if not exists content_metrics_viral_idx on public.content_metrics(is_viral) where is_viral = true;

-- Trigger touch updated_at
create trigger content_metrics_touch before update on public.content_metrics
  for each row execute function public.touch_updated_at();

-- Trigger audit log
create trigger content_metrics_audit after insert or update or delete on public.content_metrics
  for each row execute function public.audit_trigger();

-- Trigger guard: isi team_id, hitung ER, dan tandai is_viral secara otomatis
create or replace function public.content_metrics_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ci public.content_items;
begin
  select * into ci from public.content_items where id = new.content_item_id;
  if not found then raise exception 'Konten tidak ditemukan'; end if;

  new.team_id := ci.team_id;

  -- Hitung Engagement Rate (ER) = (likes + comments + shares + saves) / views * 100
  if new.views > 0 then
    new.engagement_rate := round(((new.likes + new.comments + new.shares + new.saves)::numeric / new.views * 100), 2);
  else
    new.engagement_rate := 0;
  end if;

  -- Deteksi Viral sesuai BLUEPRINT bagian 5:
  -- Instagram: views >= 30.000
  -- TikTok: views >= 100.000
  if ci.platform = 'instagram' and new.views >= 30000 then
    new.is_viral := true;
  elsif ci.platform = 'tiktok' and new.views >= 100000 then
    new.is_viral := true;
  else
    new.is_viral := false;
  end if;

  return new;
end $$;

create trigger a00_metrics_guard before insert or update on public.content_metrics
  for each row execute function public.content_metrics_guard();

-- RLS untuk content_metrics
alter table public.content_metrics enable row level security;

create policy cm_read on public.content_metrics for select to authenticated
  using (public.my_role() is not null);

create policy cm_write on public.content_metrics for insert to authenticated
  with check (public.my_role() is not null and (
    public.is_super_admin()
    or exists (select 1 from public.teams t where t.id = team_id and t.name = 'Sosmed')
  ));

create policy cm_update on public.content_metrics for update to authenticated
  using (public.my_role() is not null and (
    public.is_super_admin()
    or exists (select 1 from public.teams t where t.id = team_id and t.name = 'Sosmed')
  ))
  with check (public.my_role() is not null);

create policy cm_delete on public.content_metrics for delete to authenticated
  using (public.my_role() is not null and (
    public.is_super_admin()
    or (public.can_manage_team(team_id) and exists (select 1 from public.teams t where t.id = team_id and t.name = 'Sosmed'))
  ));

-- =====================================================================
-- Tabel Pelacak Pertumbuhan Follower (Follower Growth Tracker)
-- Dipakai untuk indikator KPI pertumbuhan follower (Dewi & Mario).
-- =====================================================================

create table if not exists public.follower_metrics (
  id              uuid primary key default gen_random_uuid(),
  platform        text not null check (platform in ('instagram', 'tiktok', 'youtube')),
  recorded_date   date not null default current_date,
  followers_count integer not null default 0 check (followers_count >= 0),
  net_growth      integer not null default 0,
  sumber          text not null default 'manual' check (sumber in ('api', 'manual')),
  catatan         text not null default '' check (length(catatan) <= 500),
  recorded_by     uuid references public.profiles(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique(platform, recorded_date)
);

create trigger follower_metrics_touch before update on public.follower_metrics
  for each row execute function public.touch_updated_at();

alter table public.follower_metrics enable row level security;

create policy fm_read on public.follower_metrics for select to authenticated
  using (public.my_role() is not null);

create policy fm_write on public.follower_metrics for insert to authenticated
  with check (public.my_role() is not null and (
    public.is_super_admin()
    or exists (
      select 1 from public.profiles p
      join public.teams t on t.id = p.team_id
      where p.id = auth.uid() and t.name = 'Sosmed'
    )
  ));

create policy fm_update on public.follower_metrics for update to authenticated
  using (public.my_role() is not null and (
    public.is_super_admin()
    or exists (
      select 1 from public.profiles p
      join public.teams t on t.id = p.team_id
      where p.id = auth.uid() and t.name = 'Sosmed'
    )
  ))
  with check (public.my_role() is not null);

create policy fm_delete on public.follower_metrics for delete to authenticated
  using (public.my_role() is not null and (
    public.is_super_admin()
    or (
      public.my_role() = 'leader'
      and exists (
        select 1 from public.profiles p
        join public.teams t on t.id = p.team_id
        where p.id = auth.uid() and t.name = 'Sosmed'
      )
    )
  ));
