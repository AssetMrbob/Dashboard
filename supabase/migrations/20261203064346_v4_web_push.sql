-- Official migration. Already applied to production as version 20261203064346 (v4_web_push); content verified identical (comment-stripped md5) on 2026-12-03. Do not re-run on production.
-- No subscription or delivery data is accessible via the client Data API.
create schema if not exists creative_push_private;
revoke all on schema creative_push_private from public, anon, authenticated;
create table if not exists public.creative_push_devices (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 session_id uuid not null,
 endpoint text unique not null check (length(endpoint) between 12 and 2048),
 p256dh text not null check (length(p256dh) between 80 and 100),
 auth_key text not null check (length(auth_key) between 20 and 30),
 categories text[] not null default array['QC','Booking','To-do','Laporan','Request','KPI','Konten','Lainnya']::text[],
 show_details boolean not null default true,
 created_at timestamptz not null default now(),
 last_test_at timestamptz,
 updated_at timestamptz not null default now()
);
create table if not exists public.creative_push_jobs (
 id uuid primary key default gen_random_uuid(),
 device_id uuid not null references public.creative_push_devices(id) on delete cascade,
 notification_id uuid references public.notifications(id) on delete cascade,
 category text not null,
 actor text,
 due_at timestamptz not null default now(),
 attempts integer not null default 0,
 status text not null default 'pending' check(status in ('pending','sending','sent','failed','skipped')),
 created_at timestamptz not null default now(),
 unique(device_id,notification_id)
);
alter table public.creative_push_devices enable row level security;
alter table public.creative_push_jobs enable row level security;
revoke all on public.creative_push_devices,public.creative_push_jobs from public,anon,authenticated;
grant select,insert,update,delete on public.creative_push_devices,public.creative_push_jobs to service_role;
create index if not exists creative_push_jobs_due_idx on public.creative_push_jobs(due_at) where status in ('pending','sending');
create index if not exists creative_push_devices_user_idx on public.creative_push_devices(user_id);
create or replace function creative_push_private.category(k text,l text) returns text language sql immutable set search_path='' as $$
 select case when lower(k) like 'qc_%' or l like '/qc%' then 'QC'
 when lower(k) like '%booking%' or l like '/booking%' then 'Booking'
 when lower(k) like '%request%' or l like '/request%' then 'Request'
 when lower(k) like '%laporan%' or l like '/laporan%' then 'Laporan'
 when lower(k)='approval' or lower(k) like '%todo%' or l like '/todo%' then 'To-do'
 when lower(k)='konten' or l like '/kalender%' or l like '/naskah%' then 'Konten'
 when lower(k) like '%kpi%' or l like '/target-kpi%' or l like '/validasi%' then 'KPI' else 'Lainnya' end
$$;
create or replace function creative_push_private.enqueue() returns trigger language plpgsql security definer set search_path='' as $$
declare cat text; actor_name text;
begin
 cat:=creative_push_private.category(new.kind,coalesce(new.link,''));
 if new.kind like 'qc_%' then select nickname into actor_name from public.profiles where id=auth.uid() and active; end if;
 insert into public.creative_push_jobs(device_id,notification_id,category,actor)
 select d.id,new.id,cat,actor_name from public.creative_push_devices d
 join public.profiles p on p.id=d.user_id and p.active
 join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id and (s.not_after is null or s.not_after>now())
 where d.user_id=new.user_id and cat=any(d.categories)
 on conflict(device_id,notification_id) do nothing;
 return new;
end $$;
revoke all on function creative_push_private.enqueue() from public,anon,authenticated;
drop trigger if exists creative_push_enqueue on public.notifications;
create trigger creative_push_enqueue after insert on public.notifications for each row execute function creative_push_private.enqueue();
-- Vault reads/writes are service-role only. A private VAPID key is never returned to browser clients.
create or replace function public.creative_push_config() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('publicKey',(select decrypted_secret from vault.decrypted_secrets where name='creative_push_vapid_public'),
 'privateKey',(select decrypted_secret from vault.decrypted_secrets where name='creative_push_vapid_private'),
 'cronSecret',(select decrypted_secret from vault.decrypted_secrets where name='creative_push_cron_secret'),
 'enabled',coalesce((select decrypted_secret='true' from vault.decrypted_secrets where name='creative_push_enabled'),false))
$$;
create or replace function public.creative_push_init_keys(p_public text,p_private text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(712836204);
 if not exists(select 1 from vault.secrets where name='creative_push_vapid_public') then
  perform vault.create_secret(p_public,'creative_push_vapid_public');
  perform vault.create_secret(p_private,'creative_push_vapid_private');
 end if;
end $$;
create or replace function public.creative_push_valid_session(p_user uuid,p_session uuid) returns boolean language sql security definer set search_path='' as $$
 select exists(select 1 from auth.sessions s join public.profiles p on p.id=s.user_id and p.active where s.id=p_session and s.user_id=p_user and (s.not_after is null or s.not_after>now()))
$$;
create or replace function public.creative_push_register(p_user uuid,p_session uuid,p_endpoint text,p_p256dh text,p_auth text,p_categories text[],p_details boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare existing public.creative_push_devices; result uuid;
begin
 if not public.creative_push_valid_session(p_user,p_session) then raise exception 'Invalid session'; end if;
 if not p_categories <@ array['QC','Booking','To-do','Laporan','Request','KPI','Konten','Lainnya']::text[] then raise exception 'Invalid categories'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_endpoint,0));
 select * into existing from public.creative_push_devices where endpoint=p_endpoint for update;
 if found and (existing.user_id<>p_user or existing.session_id<>p_session) then
  if existing.p256dh<>p_p256dh or existing.auth_key<>p_auth then raise exception 'Subscription mismatch'; end if;
  if existing.user_id<>p_user and public.creative_push_valid_session(existing.user_id,existing.session_id) then raise exception 'Device belongs to another session'; end if;
  delete from public.creative_push_devices where id=existing.id;
 end if;
 if (select count(*) from public.creative_push_devices where user_id=p_user)>=12 and not exists(select 1 from public.creative_push_devices where endpoint=p_endpoint and user_id=p_user) then raise exception 'Device limit'; end if;
 insert into public.creative_push_devices(user_id,session_id,endpoint,p256dh,auth_key,categories,show_details)
 values(p_user,p_session,p_endpoint,p_p256dh,p_auth,p_categories,p_details)
 on conflict(endpoint) do update set categories=excluded.categories,show_details=excluded.show_details,p256dh=excluded.p256dh,auth_key=excluded.auth_key,updated_at=now()
 returning id into result;
 return result;
end $$;
create or replace function public.creative_push_test(p_user uuid,p_session uuid,p_endpoint text) returns boolean language plpgsql security definer set search_path='' as $$
declare dev uuid;
begin
 if not public.creative_push_valid_session(p_user,p_session) then return false; end if;
 update public.creative_push_devices set last_test_at=now() where user_id=p_user and session_id=p_session and endpoint=p_endpoint and (last_test_at is null or last_test_at<now()-interval '60 seconds') returning id into dev;
 if dev is null then return false; end if;
 insert into public.creative_push_jobs(device_id,category,due_at) values(dev,'Lainnya',now()+interval '10 seconds');
 return true;
end $$;
-- Atomic bounded claim with lease; retry abandoned jobs after 3 minutes.
create or replace function public.creative_push_claim(p_limit integer default 20) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 delete from public.creative_push_devices d where not public.creative_push_valid_session(d.user_id,d.session_id);
 update public.creative_push_jobs set status='skipped' where status in ('pending','sending') and (attempts>=3 or created_at<now()-interval '1 day');
 with picked as (
  select j.id from public.creative_push_jobs j
  join public.creative_push_devices d on d.id=j.device_id
  left join public.notifications n on n.id=j.notification_id
  where j.status in ('pending','sending') and j.due_at<=now() and j.attempts<3
   and (j.notification_id is null or (n.user_id=d.user_id and n.archived_at is null and n.read_at is null and j.category=any(d.categories)))
  order by j.due_at limit greatest(1,least(p_limit,30)) for update of j skip locked
 ), claimed as (
  update public.creative_push_jobs j set status='sending',attempts=j.attempts+1,due_at=now()+interval '3 minutes'
  from picked p where j.id=p.id returning j.*
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'deviceId',d.id,'endpoint',d.endpoint,'p256dh',d.p256dh,'auth',d.auth_key,'details',d.show_details,'actor',c.actor,'attempts',c.attempts,'category',c.category,'notificationId',n.id,'kind',n.kind,'title',n.title,'body',n.body,'link',n.link,'role',p.role)), '[]'::jsonb)
 into result from claimed c join public.creative_push_devices d on d.id=c.device_id join public.profiles p on p.id=d.user_id left join public.notifications n on n.id=c.notification_id;
 delete from public.creative_push_jobs where created_at<now()-interval '7 days';
 return result;
end $$;
revoke all on function public.creative_push_config(),public.creative_push_init_keys(text,text),public.creative_push_valid_session(uuid,uuid),public.creative_push_register(uuid,uuid,text,text,text,text[],boolean),public.creative_push_test(uuid,uuid,text),public.creative_push_claim(integer) from public,anon,authenticated;
grant execute on function public.creative_push_config(),public.creative_push_init_keys(text,text),public.creative_push_valid_session(uuid,uuid),public.creative_push_register(uuid,uuid,text,text,text,text[],boolean),public.creative_push_test(uuid,uuid,text),public.creative_push_claim(integer) to service_role;
