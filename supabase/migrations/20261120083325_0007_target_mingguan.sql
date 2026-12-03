-- =====================================================================
-- Phase 3 — Target Mingguan (projects).
-- Board Not started / In progress / Done, progress manual, halaman editor
-- blok (JSON BlockNote), deadline, jenis project, persetujuan leader untuk
-- Campaign & Ide. Tidak reset otomatis.
-- =====================================================================

create type public.project_status as enum ('belum_mulai', 'berjalan', 'selesai');
create type public.project_kind as enum ('campaign', 'ide', 'iklan', 'lainnya');

create table public.projects (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  team_id       uuid references public.teams(id),
  title         text not null default 'Tanpa judul',
  status        public.project_status not null default 'belum_mulai',
  progress      int not null default 0 check (progress between 0 and 100),
  kind          public.project_kind not null default 'lainnya',
  deadline      date,
  started_at    timestamptz,
  completed_at  timestamptz,
  target_value  numeric(14,2),
  actual_value  numeric(14,2),
  target_unit   text not null default '',
  approval      public.approval_status not null default 'tidak_perlu',
  approved_by   uuid references public.profiles(id),
  approved_at   timestamptz,
  icon          text not null default '',
  content       jsonb not null default '[]',        -- blok editor (BlockNote)
  source        text not null default 'dashboard',  -- 'dashboard' | 'notion'
  sort_order    double precision not null default extract(epoch from now()),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index projects_user_idx on public.projects(user_id, status);
create index projects_team_idx on public.projects(team_id, status);

create trigger projects_team before insert or update of user_id on public.projects
  for each row execute function public.fill_team_from_user();
create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

-- Konsistensi status ⇔ progress ⇔ waktu selesai; persetujuan leader.
create or replace function public.projects_normalize() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  manager boolean;
  needs boolean;
begin
  if new.team_id is null then
    select team_id into new.team_id from public.profiles where id = new.user_id;
  end if;
  manager := public.can_manage_team(new.team_id);

  -- Status & progress
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status = 'selesai' then
      new.progress := 100; new.completed_at := coalesce(new.completed_at, now());
    else
      new.completed_at := null;
      if new.progress = 100 then new.progress := 90; end if;
      if new.status = 'belum_mulai' and tg_op = 'UPDATE' then new.progress := 0; end if;
    end if;
    if new.status <> 'belum_mulai' then new.started_at := coalesce(new.started_at, now()); end if;
  elsif new.progress is distinct from old.progress then
    if new.progress = 100 then
      new.status := 'selesai'; new.completed_at := now();
    elsif new.progress > 0 then
      new.status := 'berjalan'; new.completed_at := null; new.started_at := coalesce(new.started_at, now());
    else
      new.status := 'belum_mulai'; new.completed_at := null;
    end if;
  end if;

  -- Persetujuan: Campaign & Ide perlu ACC leader (Bayu untuk project leader / Bayu sendiri).
  needs := new.kind in ('campaign', 'ide');
  if not needs then
    new.approval := 'tidak_perlu'; new.approved_by := null; new.approved_at := null;
  elsif tg_op = 'UPDATE' and new.approval is distinct from old.approval
        and new.approval in ('disetujui', 'ditolak') then
    if not manager or (new.user_id = auth.uid() and not public.is_super_admin()) then
      raise exception 'Hanya leader yang bisa menyetujui project ini';
    end if;
    new.approved_by := auth.uid(); new.approved_at := now();
  elsif tg_op = 'INSERT' or old.approval = 'tidak_perlu'
        or new.approval is distinct from old.approval then
    new.approval := 'menunggu'; new.approved_by := null; new.approved_at := null;
  end if;
  return new;
end $$;

create trigger projects_normalize before insert or update on public.projects
  for each row execute function public.projects_normalize();

create trigger projects_audit after insert or update of status, progress, kind, deadline, approval, title or delete
  on public.projects for each row execute function public.audit_trigger();

-- Notifikasi ke leader saat Campaign / Ide menunggu ACC.
create or replace function public.notify_project_approval() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.approval = 'menunggu'
     and (tg_op = 'INSERT' or old.approval is distinct from 'menunggu') then
    insert into public.notifications (user_id, kind, title, body, link)
    select t.leader_id, 'approval',
           'Project menunggu persetujuan',
           (select nickname from public.profiles where id = new.user_id) || ': ' || new.title,
           '/target-mingguan/' || new.id
    from public.teams t
    where t.id = new.team_id and t.leader_id is not null and t.leader_id <> new.user_id;
  end if;
  return new;
end $$;
create trigger projects_notify after insert or update of approval on public.projects
  for each row execute function public.notify_project_approval();

-- RLS: member miliknya, leader timnya, Bayu semua.
alter table public.projects enable row level security;
create policy projects_read on public.projects
  for select to authenticated using (public.can_access(user_id, team_id));
create policy projects_insert on public.projects
  for insert to authenticated
  with check (user_id = auth.uid() or public.can_manage_team(
    (select team_id from public.profiles where id = user_id)));
create policy projects_update on public.projects
  for update to authenticated
  using (public.can_access(user_id, team_id))
  with check (public.can_access(user_id, team_id));
create policy projects_delete on public.projects
  for delete to authenticated using (public.can_access(user_id, team_id));

-- Hak eksekusi fungsi (mengikuti 0005).
do $$ begin
  revoke execute on function public.projects_normalize() from public;
  revoke execute on function public.notify_project_approval() from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function public.projects_normalize() from anon;
    revoke execute on function public.notify_project_approval() from anon;
  end if;
  revoke execute on function public.projects_normalize() from authenticated;
  revoke execute on function public.notify_project_approval() from authenticated;
end $$;

-- Aktivitas dashboard: tambahkan project selesai.
create or replace function public.dash_activity(p_limit int default 12)
returns table (at timestamptz, user_id uuid, kind text, title text, meta text)
language sql stable security invoker set search_path = public as $$
  select * from (
    select t.done_at, t.user_id, 'todo'::text, t.title, coalesce(t.output_type, t.category, '')
    from public.todos t where t.done and t.done_at is not null
    union all
    select r.submitted_at, r.user_id, 'laporan'::text,
           'Mengirim laporan harian', case when r.on_time then 'tepat waktu' else 'terlambat' end
    from public.daily_reports r
    union all
    select t.approved_at, t.user_id, 'acc'::text, t.title,
           case when t.approval = 'disetujui' then 'disetujui' else 'ditolak' end
    from public.todos t where t.approved_at is not null
    union all
    select p.completed_at, p.user_id, 'project'::text, p.title, 'project selesai'
    from public.projects p where p.completed_at is not null
  ) a(at, user_id, kind, title, meta)
  order by at desc
  limit least(greatest(p_limit, 1), 50)
$$;
