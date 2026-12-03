-- Request lintas divisi, antrean marketing, dan jadwal yang terhubung ke Target Mingguan.
create table public.marketing_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid references public.profiles(id) on delete set null,
  requester_name text not null check (length(trim(requester_name)) between 1 and 120),
  requester_email text not null default '',
  requester_phone text not null default '',
  division text not null check (length(trim(division)) between 1 and 80),
  title text not null check (length(trim(title)) between 1 and 200),
  brief text not null check (length(trim(brief)) between 1 and 10000),
  request_type text not null default '',
  priority text not null default 'normal' check (priority in ('normal','tinggi','mendesak')),
  quantity text not null default '',
  deliverable text not null default '',
  purpose text not null default '',
  reference_url text not null default '',
  reference_file_url text not null default '',
  result_url text not null default '',
  requested_deadline date,
  scheduled_date date,
  pic_id uuid references public.profiles(id) on delete set null,
  status text not null default 'antrian' check (status in ('antrian','dijadwalkan','dikerjakan','revisi','selesai')),
  review_status text not null default 'menunggu' check (review_status in ('menunggu','disetujui','perlu_info','ditolak')),
  review_note text not null default '',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  external_source text,
  external_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint request_schedule_complete check (scheduled_date is null or pic_id is not null),
  constraint request_review_before_schedule check (scheduled_date is null or review_status = 'disetujui'),
  constraint request_status_schedule check (status = 'antrian' or (scheduled_date is not null and pic_id is not null)),
  constraint request_external_unique unique (external_source, external_id)
);
create index marketing_requests_status_idx on public.marketing_requests(status, requested_deadline);
create index marketing_requests_schedule_idx on public.marketing_requests(scheduled_date);
create trigger marketing_requests_touch before update on public.marketing_requests
  for each row execute function public.touch_updated_at();

-- Request yang dijadwalkan menjadi satu project milik PIC di Target Mingguan.
alter table public.projects add column request_id uuid unique references public.marketing_requests(id) on delete set null;
create index projects_request_idx on public.projects(request_id) where request_id is not null;

create or replace function public.can_manage_marketing_requests() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_super_admin() or
    (public.my_role() = 'leader' and public.my_team_id() =
      (select id from public.teams where slug = 'marketing')), false)
$$;

alter table public.marketing_requests enable row level security;
-- Daftar status dan kalender bisa dilihat semua akun dashboard, termasuk pemohon lintas divisi.
create policy marketing_requests_read on public.marketing_requests
  for select to authenticated using (requester_id = auth.uid() or pic_id = auth.uid() or
    public.my_team_id() = (select id from public.teams where slug = 'marketing') or
    public.is_super_admin());
create policy marketing_requests_insert on public.marketing_requests
  for insert to authenticated with check (requester_id = auth.uid() and
    status = 'antrian' and review_status = 'menunggu' and
    scheduled_date is null and pic_id is null and reviewed_by is null and reviewed_at is null);
create policy marketing_requests_public_insert on public.marketing_requests
  for insert to anon with check (requester_id is null and
    status = 'antrian' and review_status = 'menunggu' and
    scheduled_date is null and pic_id is null and reviewed_by is null and reviewed_at is null);
create policy marketing_requests_legacy_insert on public.marketing_requests
  for insert to authenticated with check (public.can_manage_marketing_requests() and
    external_source = 'sheet_2026' and requester_id is null);
revoke all on public.marketing_requests from anon;
grant insert on public.marketing_requests to anon;
create policy marketing_requests_update on public.marketing_requests
  for update to authenticated using (public.can_manage_marketing_requests())
  with check (public.can_manage_marketing_requests());

-- Kolom pengelolaan tidak boleh diisi pemohon lewat INSERT.
create or replace function public.marketing_request_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and not public.can_manage_marketing_requests() then
    new.status := 'antrian'; new.review_status := 'menunggu';
    new.review_note := ''; new.reviewed_by := null; new.reviewed_at := null;
    new.scheduled_date := null; new.pic_id := null;
    new.external_source := null; new.external_id := null;
  end if;
  if tg_op = 'UPDATE' and pg_trigger_depth() = 1 and not public.can_manage_marketing_requests() then
    raise exception 'Hanya leader Marketing yang dapat mengubah request';
  end if;
  return new;
end $$;
create trigger marketing_request_guard before insert or update on public.marketing_requests
  for each row execute function public.marketing_request_guard();

-- Ringkasan lintas divisi yang aman dibagikan ke semua akun dashboard.
create view public.marketing_request_tracking as
select id, division, title, requested_deadline, scheduled_date, status,
  review_status, (select nickname from public.profiles where id = pic_id) as pic_name,
  created_at, updated_at
from public.marketing_requests;
revoke all on public.marketing_request_tracking from public, anon;
grant select on public.marketing_request_tracking to authenticated, anon;

create or replace function public.guard_project_request_link() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.request_id is not null and not public.can_manage_marketing_requests() then
      raise exception 'Hanya leader Marketing yang dapat menghubungkan project request';
    end if;
  elsif new.request_id is distinct from old.request_id and not public.can_manage_marketing_requests() then
    raise exception 'Hanya leader Marketing yang dapat menghubungkan project request';
  end if;
  return new;
end $$;
create trigger projects_guard_request_link before insert or update of request_id on public.projects
  for each row execute function public.guard_project_request_link();

create or replace function public.guard_delete_request_project() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.request_id is not null then
    raise exception 'Project request tidak dapat dihapus; arsipkan setelah selesai';
  end if;
  return old;
end $$;
create trigger projects_guard_request_delete before delete on public.projects
  for each row execute function public.guard_delete_request_project();

-- Review dan penjadwalan dilakukan atomik agar kalender dan project selalu cocok.
create or replace function public.plan_marketing_request(p_request uuid, p_date date, p_pic uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r public.marketing_requests%rowtype; marketing_id uuid;
begin
  if not public.can_manage_marketing_requests() then raise exception 'Tidak diizinkan'; end if;
  if p_date is null or p_pic is null then raise exception 'Tanggal dan PIC wajib diisi'; end if;
  select id into marketing_id from public.teams where slug = 'marketing';
  if not exists (select 1 from public.profiles where id = p_pic and team_id = marketing_id and active) then
    raise exception 'PIC harus anggota Marketing aktif';
  end if;
  select * into r from public.marketing_requests where id = p_request for update;
  if not found then raise exception 'Request tidak ditemukan'; end if;
  if r.review_status <> 'disetujui' then raise exception 'Request harus lolos crosscheck leader'; end if;
  update public.marketing_requests set scheduled_date = p_date, pic_id = p_pic,
    status = case when status in ('dikerjakan','revisi','selesai') then status else 'dijadwalkan' end
  where id = p_request;
  insert into public.projects (request_id, user_id, team_id, title, kind, deadline, source, content)
  values (p_request, p_pic, marketing_id, r.title, 'lainnya', r.requested_deadline, 'request', '[]'::jsonb)
  on conflict (request_id) do update set user_id = excluded.user_id,
    deadline = excluded.deadline;
end $$;

-- Progress project PIC langsung terlihat di halaman tracking.
create or replace function public.sync_marketing_request_project() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.request_id is null then return new; end if;
  if tg_op = 'UPDATE' then
    if new.status is not distinct from old.status then return new; end if;
  end if;
  update public.marketing_requests set
      status = case
        when status = 'revisi' and new.status = 'berjalan' then 'revisi'
        else case new.status
        when 'selesai' then 'selesai'
        when 'berjalan' then 'dikerjakan'
        else 'dijadwalkan' end end
    where id = new.request_id and review_status = 'disetujui'
      and status is distinct from case
        when status = 'revisi' and new.status = 'berjalan' then 'revisi'
        else case new.status when 'selesai' then 'selesai' when 'berjalan' then 'dikerjakan' else 'dijadwalkan' end end;
  return new;
end $$;
create trigger projects_sync_marketing_request after insert or update of status on public.projects
  for each row execute function public.sync_marketing_request_project();

-- Perubahan status oleh leader ikut menggerakkan kartu Target Mingguan milik PIC.
create or replace function public.sync_marketing_request_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.scheduled_date is not null then
    update public.projects set status = case new.status
      when 'selesai' then 'selesai'::public.project_status
      when 'dijadwalkan' then 'belum_mulai'::public.project_status
      else 'berjalan'::public.project_status end
    where request_id = new.id and status is distinct from case new.status
      when 'selesai' then 'selesai'::public.project_status
      when 'dijadwalkan' then 'belum_mulai'::public.project_status
      else 'berjalan'::public.project_status end;
  end if;
  return new;
end $$;
create trigger marketing_request_sync_project after update of status on public.marketing_requests
  for each row execute function public.sync_marketing_request_status();

create trigger marketing_requests_audit after insert or update or delete on public.marketing_requests
  for each row execute function public.audit_trigger();

create or replace function public.notify_new_marketing_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.external_source is null then
    insert into public.notifications (user_id, kind, title, body, link)
    select leader_id, 'request', 'Request baru menunggu crosscheck',
      new.division || ': ' || new.title, '/request?r=' || new.id
    from public.teams where slug = 'marketing' and leader_id is not null;
  end if;
  return new;
end $$;
create trigger marketing_request_notify after insert on public.marketing_requests
  for each row execute function public.notify_new_marketing_request();

revoke execute on function public.can_manage_marketing_requests() from public, anon;
grant execute on function public.can_manage_marketing_requests() to authenticated;
revoke execute on function public.marketing_request_guard() from public, anon, authenticated;
revoke execute on function public.sync_marketing_request_project() from public, anon, authenticated;
revoke execute on function public.sync_marketing_request_status() from public, anon, authenticated;
revoke execute on function public.guard_project_request_link() from public, anon, authenticated;
revoke execute on function public.guard_delete_request_project() from public, anon, authenticated;
revoke execute on function public.notify_new_marketing_request() from public, anon, authenticated;
revoke execute on function public.plan_marketing_request(uuid,date,uuid) from public, anon;
grant execute on function public.plan_marketing_request(uuid,date,uuid) to authenticated;
