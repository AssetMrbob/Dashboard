-- Owner 11 Dec: grandfather existing completed rows; validate new completion at write time.
-- Preserve original rows, review history, scores, and output eligibility.
create or replace function kpi_phase2_private.production_rows(p_period uuid,p_user uuid)
returns table(todo_id uuid,title text,work_url text,output_type text,bucket text,completed_on date,duplicate_count integer,fingerprint text,decision text,matches jsonb)
language sql stable security definer set search_path='' as $function$
 select c.id,c.title,c.work_url,c.output_type,c.bucket,c.completed_on,0,
 md5(concat_ws('|',c.id::text,c.user_id::text,c.title_key,c.link_key,c.bucket,c.completed_on::text,'')),
 'counted'::text,'[]'::jsonb
 from kpi_phase2_private.todo_production_candidates c join public.periods p on p.id=p_period
 where c.user_id=p_user and c.completed_on between p.start_date and p.end_date
 and p.status::text<>'arsip' and p.start_date>='2026-12-08'
 and auth.uid() is not null and public.my_role() is not null and public.can_access(c.user_id,c.team_id)
 order by c.completed_on,c.id
$function$;

create function kpi_phase2_private.guard_completed_output() returns trigger
language plpgsql security definer set search_path='' as $function$
declare
 link_key text;
 title_key text;
 type_key text;
begin
 if new.progress<>100 or nullif(btrim(new.output_type),'') is null or new.qc_activity_type is not null then return new;end if;
 -- Old completed work is grandfathered; notes, approval and other unrelated edits are allowed.
 if tg_op='UPDATE' then
   if old.progress=100 and nullif(btrim(old.output_type),'') is not null
      and old.qc_activity_type is null
      and new.user_id is not distinct from old.user_id
      and new.output_type is not distinct from old.output_type
      and new.title is not distinct from old.title
      and new.work_url is not distinct from old.work_url then return new;end if;
 end if;
 link_key:=kpi_phase2_private.todo_link_key(new.work_url);
 if link_key is null then raise exception 'Isi link karya HTTP/HTTPS yang valid sebelum output mencapai 100%%.' using errcode='23514';end if;
 title_key:=lower(regexp_replace(btrim(new.title),'[[:space:]]+',' ','g'));
 type_key:=lower(btrim(new.output_type));
 -- Serialize completion for a team (or an unteamed owner) to prevent concurrent duplicates.
 perform pg_advisory_xact_lock(hashtextextended('todo-output:'||coalesce(new.team_id,new.user_id)::text,0));
 if exists (
   select 1 from public.todos d
   where d.id<>new.id and d.progress=100 and d.qc_activity_type is null
   and nullif(btrim(d.output_type),'') is not null and d.approval::text<>'ditolak'
   and ((d.user_id=new.user_id and kpi_phase2_private.todo_link_key(d.work_url)=link_key)
     or (d.team_id=new.team_id and lower(btrim(d.output_type))=type_key and kpi_phase2_private.todo_link_key(d.work_url)=link_key))
 ) then raise exception 'Link karya sudah digunakan untuk output selesai. Gunakan link karya yang berbeda.' using errcode='23514';end if;
 if exists (
   select 1 from public.todos d
   where d.id<>new.id and d.user_id=new.user_id and d.progress=100
   and d.qc_activity_type is null and d.approval::text<>'ditolak'
   and lower(btrim(d.output_type))=type_key
   and lower(regexp_replace(btrim(d.title),'[[:space:]]+',' ','g'))=title_key
 ) then raise exception 'Judul pekerjaan dan jenis output sudah tercatat selesai. Gunakan judul spesifik untuk karya berbeda.' using errcode='23514';end if;
 return new;
end
$function$;
revoke all on function kpi_phase2_private.guard_completed_output() from public,anon,authenticated;
create trigger z_todo_completed_output BEFORE INSERT OR UPDATE ON public.todos
for each row execute function kpi_phase2_private.guard_completed_output();

update public.kpi_indicators i set rule='To-do progress 100%, link karya valid; duplikat dicegah saat penyelesaian. QC hanya skor revisi.'
from public.periods p where p.id=i.period_id and p.status::text<>'arsip' and p.start_date>='2026-12-08'
and i.rule='To-do progress 100%, link karya valid; judul/link berulang wajib verifikasi atasan. QC hanya skor revisi.';
