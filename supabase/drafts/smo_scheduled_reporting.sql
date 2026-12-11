-- Keep publication preparation separate from verified publication / production KPI.
begin;
alter table public.todos add column if not exists publication_content_id uuid references public.content_items(id) on delete set null;
create index if not exists todos_publication_content_idx on public.todos(publication_content_id) where publication_content_id is not null;
create schema if not exists smo_reporting_private;
revoke all on schema smo_reporting_private from public, anon, authenticated;
create or replace function smo_reporting_private.guard_publication_content()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.publication_content_id is null then return new; end if;
  if tg_op='UPDATE' and new.publication_content_id is not distinct from old.publication_content_id
     and new.user_id is not distinct from old.user_id and new.output_type is not distinct from old.output_type
     and new.date is not distinct from old.date then return new; end if;
  if new.qc_activity_type is not null or lower(btrim(coalesce(new.output_type,''))) not in ('video','grafis') or not exists (
    select 1 from public.profiles p join public.teams tm on tm.id=p.team_id
    where p.id=new.user_id and p.active and tm.slug='sosmed' and lower(btrim(p.job_title)) in ('social media officer','smo')
  ) then raise exception 'Jadwal publikasi hanya untuk to-do Video/Grafis SMO.' using errcode='23514'; end if;
  if not exists (
    select 1 from public.content_items c where c.id=new.publication_content_id
      and c.platform::text in ('instagram','tiktok')
      and (c.publish_at at time zone 'Asia/Jakarta')::date=new.date
  ) then raise exception 'Pilih konten Instagram/TikTok dengan tanggal yang sama.' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function smo_reporting_private.guard_publication_content() from public, anon, authenticated;
drop trigger if exists z_smo_publication_guard on public.todos;
create trigger z_smo_publication_guard before insert or update on public.todos
for each row execute function smo_reporting_private.guard_publication_content();
create or replace function public.daily_report_snapshot(p_user uuid,p_date date)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('title',t.title,'done',t.done,'progress',t.progress,'output_type',t.output_type)
    || case when t.publication_content_id is not null then jsonb_build_object('todo_id',t.id,'publication_content_id',t.publication_content_id,'publication_status_at_report',case when c.content_status::text='published' and c.post_url is not null then 'Published' when c.content_status::text='scheduled' then 'Scheduled' else 'Ready' end) else '{}'::jsonb end
    order by t.done desc,t.sort_order),'[]'::jsonb)
  from public.todos t left join public.content_items c on c.id=t.publication_content_id
  where t.user_id=p_user and t.date=p_date
$$;
revoke all on function public.daily_report_snapshot(uuid,date) from public, anon, authenticated;
commit;