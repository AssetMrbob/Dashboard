-- To-do is the only production source. QC remains revision scoring only.
-- No historical rows or original to-do approvals are changed.
create schema if not exists kpi_phase2_private;
revoke all on schema kpi_phase2_private from public,anon,authenticated;
grant usage on schema kpi_phase2_private to authenticated;

create function kpi_phase2_private.todo_link_key(raw text) returns text
language plpgsql immutable set search_path='' as $$
declare v text:=btrim(raw); m text[];
begin
 if v is null or v !~* '^https?://[a-z0-9.-]+\.[a-z]{2,}(:[0-9]+)?([/?#][^[:space:]]*)?$' then return null;end if;
 m:=regexp_match(v,'^https?://(?:www\.)?instagram\.com/(?:p|reel|reels|tv)/([^/?#]+)','i');if m is not null then return 'ig:'||m[1];end if;
 m:=regexp_match(v,'^https?://(?:www\.)?tiktok\.com/[^?#]*/video/([0-9]+)','i');if m is not null then return 'tt:'||m[1];end if;
 m:=regexp_match(v,'^https?://(?:www\.)?youtu\.be/([A-Za-z0-9_-]{11})(?:[/?#]|$)','i');if m is not null then return 'yt:'||m[1];end if;
 m:=regexp_match(v,'^https?://(?:www\.|m\.)?youtube\.com/(?:shorts|live|embed)/([A-Za-z0-9_-]{11})(?:[/?#]|$)','i');if m is not null then return 'yt:'||m[1];end if;
 if v ~* '^https?://(?:www\.|m\.)?youtube\.com/watch\?' then m:=regexp_match(v,'[?&]v=([A-Za-z0-9_-]{11})(?:[&#]|$)');if m is not null then return 'yt:'||m[1];end if;end if;
 m:=regexp_match(v,'^https?://drive\.google\.com/file/d/([^/?#]+)','i');if m is not null then return 'drive:'||m[1];end if;
 if v ~* '^https?://drive\.google\.com/open\?' then m:=regexp_match(v,'[?&]id=([^&#]+)');if m is not null then return 'drive:'||m[1];end if;end if;
 m:=regexp_match(v,'^https?://docs\.google\.com/(?:document|spreadsheets|presentation|forms)/d/([^/?#]+)','i');if m is not null then return 'docs:'||m[1];end if;
 -- Preserve paths and query parameters on generic URLs (may identify different files).
 m:=regexp_match(v,'^(https?://[^/?#]+)(.*)$','i');return lower(m[1])||m[2];
end $$;
revoke all on function kpi_phase2_private.todo_link_key(text) from public,anon,authenticated;

create table kpi_phase2_private.todo_production_reviews(
 todo_id uuid not null references public.todos(id) on delete cascade,
 period_id uuid not null references public.periods(id),
 fingerprint text not null,
 count_output boolean not null,
 reviewed_by uuid not null references public.profiles(id),
 reviewed_at timestamptz not null default now(),
 primary key(todo_id,period_id,fingerprint)
);
revoke all on kpi_phase2_private.todo_production_reviews from public,anon,authenticated;

-- Explicit type, linked calendar platform or explicit category determines the KPI bucket.
-- Ambiguous generic video/script outputs are visible but do not get guessed into IG or TikTok.
create view kpi_phase2_private.todo_production_candidates as
with source as (
 select d.id,d.user_id,d.team_id,d.title,d.work_url,d.output_type,d.category,
 coalesce((d.done_at at time zone 'Asia/Jakarta')::date,d.date) as completed_on,
 lower(btrim(d.output_type)) as typ,lower(btrim(coalesce(d.category,''))) as cat,
 lower(btrim(coalesce(u.job_title,''))) as job,t.slug as team,
 coalesce(c.platform::text,case when lower(coalesce(d.category,''))~'tiktok' then 'tiktok'
 when lower(coalesce(d.category,''))~'instagram|(^|[^a-z])ig([^a-z]|$)' then 'instagram' end) as platform,
 kpi_phase2_private.todo_link_key(d.work_url) as link_key,
 lower(regexp_replace(btrim(d.title),'[[:space:]]+',' ','g')) as title_key
 from public.todos d join public.profiles u on u.id=d.user_id
 left join public.teams t on t.id=d.team_id left join public.content_items c on c.id=d.content_item_id
 where d.progress=100 and d.output_type is not null and btrim(d.output_type)<>''
 and d.approval::text<>'ditolak'
 and d.qc_activity_type is null and lower(coalesce(d.category,'')) !~ '^quality control|^qc$'
), classified as (
 select s.*,case
 when typ in ('naskah iklan') then 'script_ads'
 when typ in ('naskah youtube') then 'script_yt'
 when typ in ('naskah ig','naskah instagram') then 'script_ig'
 when typ='naskah tiktok' then 'script_tt'
 when typ='video iklan' then 'video_ads'
 when typ='video youtube' then 'video_yt'
 when typ='video rombongan' then 'video_group'
 when typ in ('video ig','video instagram') then 'video_ig'
 when typ='video tiktok' then 'video_tt'
 when typ='thumbnail youtube' then 'thumb_yt'
 when typ in ('thumbnail ig','thumbnail instagram') then 'thumb_ig'
 when typ in ('konten grafis ig','grafis ig','grafis instagram') then 'graphic_ig'
 when typ in ('desain request','grafis request') then 'graphic_request'
 when team='marketing' and typ in ('desain','desain grafis','konten request') and cat='request' then 'graphic_request'
 when team='sosmed' and (typ in ('naskah','naskah konten') or (job='content creator' and typ in ('grafis','video','feeds / carousel','video reels / tiktok'))) then
   case platform when 'instagram' then 'script_ig' when 'tiktok' then 'script_tt' else 'script_unclassified' end
 when team='sosmed' and typ in ('video','video reels / tiktok') then case platform when 'instagram' then 'video_ig' when 'tiktok' then 'video_tt' else 'video_unclassified' end
 when team='sosmed' and typ in ('grafis','feeds / carousel','desain grafis') then case when platform is null or platform='instagram' then 'graphic_ig' else 'graphic_unclassified' end
 when team='sosmed' and typ='thumbnail' then case when platform is null or platform='instagram' then 'thumb_ig' else 'thumb_unclassified' end
 else 'other' end as bucket
 from source s where link_key is not null and title_key<>''
)
select id,user_id,team_id,title,work_url,output_type,category,completed_on,link_key,title_key,bucket
from classified;
revoke all on kpi_phase2_private.todo_production_candidates from public,anon,authenticated;

create function kpi_phase2_private.production_rows(p_period uuid,p_user uuid)
returns table(todo_id uuid,title text,work_url text,output_type text,bucket text,completed_on date,duplicate_count integer,fingerprint text,decision text,matches jsonb)
language sql stable security definer set search_path='' as $$
 with own as (
 select c.*,p.start_date,p.end_date
 from kpi_phase2_private.todo_production_candidates c join public.periods p on p.id=p_period
 where c.user_id=p_user and c.completed_on between p.start_date and p.end_date
 and p.status::text<>'arsip' and p.start_date>='2026-12-08'
 and auth.uid() is not null and public.my_role() is not null and public.can_access(c.user_id,c.team_id)
 ), matches as (
 select o.*,coalesce(d.n,0)::integer as n,md5(concat_ws('|',o.id::text,o.user_id::text,o.title_key,o.link_key,o.bucket,o.completed_on::text,coalesce(d.keys,''))) as fp,coalesce(d.details,'[]'::jsonb) as details
 from own o left join lateral (
 select count(*) as n,string_agg(concat_ws(':',x.id::text,x.title_key,x.link_key,x.bucket,x.completed_on::text),'|' order by x.id) as keys,
 jsonb_agg(jsonb_build_object('title',x.title,'work_url',x.work_url,'output_type',x.output_type,'completed_on',x.completed_on,'owner',u.nickname) order by x.id) filter(where public.can_manage_team(o.team_id) and public.can_access(x.user_id,x.team_id)) as details
 from kpi_phase2_private.todo_production_candidates x join public.profiles u on u.id=x.user_id
 where x.id<>o.id and x.completed_on<=o.end_date
 and (x.user_id=o.user_id or (x.team_id=o.team_id and split_part(x.bucket,'_',1)=split_part(o.bucket,'_',1)))
 and (x.link_key=o.link_key or x.title_key=o.title_key)
 ) d on true
 )
 select m.id,m.title,m.work_url,m.output_type,m.bucket,m.completed_on,m.n,m.fp,
 case when r.count_output is false then 'excluded' when m.n=0 then 'counted' when r.count_output then 'verified' else 'pending' end,m.details
 from matches m left join kpi_phase2_private.todo_production_reviews r on r.todo_id=m.id and r.period_id=p_period and r.fingerprint=m.fp
 order by m.completed_on,m.id
$$;
revoke all on function kpi_phase2_private.production_rows(uuid,uuid) from public,anon,authenticated;
grant execute on function kpi_phase2_private.production_rows(uuid,uuid) to authenticated;
create function public.kpi_todo_production(p_period uuid,p_user uuid)
returns table(todo_id uuid,title text,work_url text,output_type text,bucket text,completed_on date,duplicate_count integer,fingerprint text,decision text,matches jsonb)
language sql stable security invoker set search_path='' as $$ select * from kpi_phase2_private.production_rows(p_period,p_user) $$;
revoke all on function public.kpi_todo_production(uuid,uuid) from public,anon,authenticated;
grant execute on function public.kpi_todo_production(uuid,uuid) to authenticated;

create function kpi_phase2_private.review_production(p_period uuid,p_todo uuid,p_fingerprint text,p_count boolean) returns void
language plpgsql security definer set search_path='' as $$
declare target public.todos; row_data record;
begin
 select * into target from public.todos where id=p_todo;
 if auth.uid() is null or not found or not public.can_manage_team(target.team_id) or (target.user_id=auth.uid() and not public.is_super_admin()) then raise exception 'Hanya atasan yang boleh verifikasi' using errcode='42501';end if;
 if not exists(select 1 from public.periods where id=p_period and status='berjalan' and start_date>='2026-12-08') then raise exception 'Periode tidak aktif';end if;
 select * into row_data from kpi_phase2_private.production_rows(p_period,target.user_id) where todo_id=p_todo;
 if not found or row_data.duplicate_count=0 or row_data.fingerprint is distinct from p_fingerprint then raise exception 'Data berubah; muat ulang';end if;
 insert into kpi_phase2_private.todo_production_reviews(todo_id,period_id,fingerprint,count_output,reviewed_by)
 values(p_todo,p_period,p_fingerprint,p_count,auth.uid())
 on conflict(todo_id,period_id,fingerprint) do update set count_output=excluded.count_output,reviewed_by=excluded.reviewed_by,reviewed_at=now();
end $$;
revoke all on function kpi_phase2_private.review_production(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function kpi_phase2_private.review_production(uuid,uuid,text,boolean) to authenticated;
create function public.kpi_review_todo_production(p_period uuid,p_todo uuid,p_fingerprint text,p_count boolean) returns void
language sql security invoker set search_path='' as $$ select kpi_phase2_private.review_production(p_period,p_todo,p_fingerprint,p_count) $$;
revoke all on function public.kpi_review_todo_production(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.kpi_review_todo_production(uuid,uuid,text,boolean) to authenticated;

-- Platform-specific choices for future to-dos. Existing choices and history stay intact.
insert into public.output_types(team_id,name,needs_approval,sort_order)
select t.id,x.name,false,90 from public.teams t cross join (values ('sosmed','Naskah IG'),('sosmed','Naskah TikTok'),('sosmed','Video IG'),('sosmed','Video TikTok'),('marketing','Video Rombongan')) x(slug,name)
where t.slug=x.slug and not exists(select 1 from public.output_types o where o.team_id=t.id and lower(o.name)=lower(x.name));

-- Explicit rule labels in active/future only.
update public.kpi_indicators i set rule='To-do progress 100%, link karya valid; judul/link berulang wajib verifikasi atasan. QC hanya skor revisi.'
from public.periods p where p.id=i.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip' and (i.name ilike '%dealdone%' or i.name ilike 'Konten iklan siap upload%');
