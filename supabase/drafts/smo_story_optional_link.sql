-- Permit SMO story completion without a link, retaining duplicate checks for other outputs.
begin;
CREATE OR REPLACE FUNCTION kpi_phase2_private.guard_completed_output()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 link_key text;
 title_key text;
 type_key text;
 story_without_link_allowed boolean;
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
 type_key:=lower(btrim(new.output_type));
 -- SMO Story can be completed without a public URL; other production output still requires it.
 story_without_link_allowed:=type_key='story' and exists (select 1 from public.profiles p join public.teams t on t.id=p.team_id where p.id=new.user_id and t.slug='sosmed' and lower(btrim(p.job_title)) in ('social media officer','smo'));
 link_key:=kpi_phase2_private.todo_link_key(new.work_url);
 if link_key is null and (not story_without_link_allowed or nullif(btrim(new.work_url),'') is not null) then raise exception 'Isi link karya HTTP/HTTPS yang valid sebelum output mencapai 100%%.' using errcode='23514';end if;
 title_key:=lower(regexp_replace(btrim(new.title),'[[:space:]]+',' ','g'));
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
   and (not story_without_link_allowed or d.date=new.date)
   and lower(regexp_replace(btrim(d.title),'[[:space:]]+',' ','g'))=title_key
 ) then raise exception 'Judul pekerjaan dan jenis output sudah tercatat selesai. Gunakan judul spesifik untuk karya berbeda.' using errcode='23514';end if;
 return new;
end
$function$;
commit;
