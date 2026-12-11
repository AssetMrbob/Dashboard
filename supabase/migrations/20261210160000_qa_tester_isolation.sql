-- QA accounts have no team and may only create isolated QC records.
alter table public.profiles add column qa_only boolean not null default false;
alter table public.profiles drop constraint team_required_unless_admin;
alter table public.profiles add constraint team_required_unless_admin
  check (role = 'super_admin' or team_id is not null or
         (qa_only and role = 'member' and team_id is null and fills_daily = false));
alter table public.profiles add constraint qa_profile_isolation
  check (not qa_only or (role = 'member' and team_id is null and fills_daily = false));

create or replace function public.is_qa_only() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.qa_only from public.profiles p where p.id = (select auth.uid()) and p.active), false)
$$;
revoke all on function public.is_qa_only() from public, anon;
grant execute on function public.is_qa_only() to authenticated;

-- A QA session cannot create operational records, including through security-definer RPCs.
create or replace function public.reject_qa_operational_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_qa_only() then
    raise exception 'Akun QA hanya boleh menggunakan Quality Control';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
do $$
declare t record;
begin
  for t in
    select c.table_name from information_schema.tables c
    where c.table_schema = 'public' and c.table_type = 'BASE TABLE'
      and c.table_name not in ('profiles','teams','notifications','audit_log','qc_items','qc_rounds',
        'qc_design_versions','qc_design_bundles','qc_design_bundle_assets','qc_design_finished',
        'creative_push_devices','creative_push_jobs','notification_preferences')
  loop
    execute format('create trigger qa_operational_write before insert or update or delete on public.%I for each row execute function public.reject_qa_operational_write()',t.table_name);
  end loop;
end $$;

alter table public.qc_items add column qa_only boolean not null default false;
create index qc_items_qa_created_idx on public.qc_items(qa_only,created_at desc);
create or replace function public.qc_set_qa_only() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.qa_only := coalesce((select p.qa_only from public.profiles p where p.id = new.creator_id),false);
  elsif new.qa_only is distinct from old.qa_only then
    raise exception 'Flag QA karya tidak dapat diubah';
  end if;
  return new;
end $$;
create trigger qc_items_qa_flag before insert or update on public.qc_items
  for each row execute function public.qc_set_qa_only();

-- Preserve the deployed Dealdone formula and remove QA rounds at its source.
do $$
declare definition text; needle text := 'and q.type::text=typ';
begin
  definition := pg_get_functiondef('qc_activity_private.refresh_day(uuid,date)'::regprocedure);
  if strpos(definition,needle)=0 then raise exception 'QC activity source changed; review migration before applying'; end if;
  execute replace(definition,needle,needle || ' and not q.qa_only');
end $$;

-- A QA member sees only its own QC; other members never see test work.
create policy qc_items_qa_boundary on public.qc_items as restrictive
for select to authenticated using (
  (not public.is_qa_only() or (qa_only and creator_id = (select auth.uid())))
  and (not qa_only or public.is_super_admin() or creator_id = (select auth.uid()))
);

-- Even if a regular member policy exposes a shared operational table, QA gets no rows.
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='r' and c.relrowsecurity
      and c.relname not in ('profiles','notifications','audit_log','qc_items','qc_rounds',
        'qc_design_versions','qc_design_bundles','qc_design_bundle_assets','qc_design_finished',
        'creative_push_devices','creative_push_jobs','notification_preferences')
  loop
    execute format('create policy qa_read_boundary on public.%I as restrictive for select to authenticated using (not public.is_qa_only())',t.relname);
  end loop;
end $$;

-- The existing Storage buckets hold production assets. QA media uses the isolated R2 QC flow.
create policy qa_storage_boundary on storage.objects as restrictive
for all to authenticated using (not public.is_qa_only()) with check (not public.is_qa_only());

-- Keep the approved submit implementation intact and wrap it with a QA-only route to Bayu.
alter function public.qc_submit(text,public.qc_type,text,uuid,text,text) rename to qc_submit_regular;
revoke all on function public.qc_submit_regular(text,public.qc_type,text,uuid,text,text) from public,anon,authenticated;
create function public.qc_submit(
  p_title text,p_type public.qc_type,p_format text,p_leader uuid,p_url text,p_note text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare item_id uuid;
begin
  if public.is_qa_only() then
    if not exists(select 1 from public.profiles p where p.id = p_leader and p.active and p.role = 'super_admin' and p.nickname = 'Bayu') then
      raise exception 'Karya QA hanya boleh dikirim ke Bayu';
    end if;
    if p_type = 'naskah' and p_url ~* '/scripts-v3/' then
      raise exception 'Naskah QA tidak boleh merujuk naskah produksi';
    end if;
  end if;
  item_id := public.qc_submit_regular(p_title,p_type,p_format,p_leader,p_url,p_note);
  if public.is_qa_only() then
    update public.qc_items set layer = 2 where id = item_id;
    update public.qc_rounds set layer = 2 where item_id = item_id;
  end if;
  return item_id;
end $$;
revoke all on function public.qc_submit(text,public.qc_type,text,uuid,text,text) from public,anon;
grant execute on function public.qc_submit(text,public.qc_type,text,uuid,text,text) to authenticated;

-- The leaderboard source excludes QA before the existing scoring code runs.
create or replace function public.leaderboard_data(p_period uuid)
returns table(user_id uuid,nickname text,avatar_url text,team_id uuid,
  indicator_id uuid,name text,unit text,direction text,weight numeric,target numeric,nilai numeric,valid boolean)
language sql stable security definer set search_path = public as $$
  select p.id,p.nickname,p.avatar_url,p.team_id,
         i.id,i.name,i.unit,i.direction::text,i.weight,i.target,
         r.nilai,coalesce(r.status::text = 'valid',false)
  from public.profiles p
  left join public.kpi_indicators i on i.user_id = p.id and i.period_id = p_period
  left join lateral (
    select k.nilai,k.status from public.kpi_realisasi k
    where k.indicator_id = i.id and k.user_id = p.id
    order by k.updated_at desc nulls last limit 1
  ) r on true
  where p.active and not p.qa_only and public.my_role() is not null and not public.is_qa_only()
$$;

-- Cleanup is limited to test work. Audit triggers remain enabled.
create function public.qa_media_safe_to_delete(p_key text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Hanya SPV yang dapat membersihkan data testing'; end if;
  if p_key !~ '^qc/[0-9a-f-]{36}/[0-9a-f-]{36}-[A-Za-z0-9._-]{1,110}$'
     and p_key !~ '^qc-design/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}$'
     and p_key !~ '^qc-design-stage/[0-9a-f-]{36}/[0-9a-f-]{36}$' then return false; end if;
  if exists(select 1 from public.qc_rounds r join public.qc_items i on i.id=r.item_id
    where not i.qa_only and (r.file_url ilike '%'||p_key||'%' or r.file_url ilike '%'||replace(p_key,'/','%2F')||'%')) then return false; end if;
  if exists(select 1 from public.qc_design_versions v
    join public.qc_design_bundle_assets a on a.version_id=v.id
    join public.qc_design_bundles b on b.id=a.bundle_id
    join public.qc_items i on i.id=b.item_id
    where not i.qa_only and (v.object_key=p_key or 'qc-design-stage/'||v.owner_id::text||'/'||v.id::text=p_key)) then return false; end if;
  return true;
end $$;
revoke all on function public.qa_media_safe_to_delete(text) from public,anon;
grant execute on function public.qa_media_safe_to_delete(text) to authenticated;

create function public.qa_delete_all_qc() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Hanya SPV yang dapat membersihkan data testing'; end if;
  if exists(select 1 from public.qc_design_bundle_assets a
    join public.qc_design_bundles b on b.id=a.bundle_id
    join public.qc_items i on i.id=b.item_id
    join public.qc_design_versions v on v.id=a.version_id
    join public.profiles p on p.id=v.owner_id
    where p.qa_only and not i.qa_only) then raise exception 'File testing masih dipakai karya reguler'; end if;
  delete from public.notifications n where n.kind like 'qc_%'
    and (exists(select 1 from public.profiles p where p.id = n.user_id and p.qa_only)
      or exists(select 1 from public.profiles p where p.id = n.actor_id and p.qa_only));
  delete from public.qc_design_finished f using public.qc_items i where f.item_id = i.id and i.qa_only;
  delete from public.qc_design_bundle_assets a using public.qc_design_bundles b,public.qc_items i
    where a.bundle_id = b.id and b.item_id = i.id and i.qa_only;
  delete from public.qc_design_bundles b using public.qc_items i where b.item_id = i.id and i.qa_only;
  delete from public.qc_design_versions v using public.profiles p where v.owner_id = p.id and p.qa_only;
  delete from public.qc_items where qa_only;
end $$;
revoke all on function public.qa_delete_all_qc() from public,anon;
grant execute on function public.qa_delete_all_qc() to authenticated;
