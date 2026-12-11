-- Run against production through execute_sql only as one transaction; every row rolls back.
begin;
do $test$
declare qa uuid; bayu uuid; other_leader uuid; work uuid; script uuid;
  before_todo text; after_todo text; before_scripts bigint; after_scripts bigint; blocked boolean;
begin
 select id into bayu from public.profiles where nickname='Bayu' and role='super_admin' and active;
 select id into other_leader from public.profiles where role='leader' and active limit 1;
 if bayu is null or other_leader is null then raise exception 'Reviewer fixture missing'; end if;
 select string_agg(title||coalesce(qc_activity_items::text,''),'|' order by qc_activity_type) into before_todo
 from public.todos where user_id=bayu and date=public.today_wib() and qc_activity_type is not null;
 select count(*) into before_scripts from public.content_items where script_status='naskah_acc';
 qa:=public.admin_create_user('qa-rollback-'||replace(gen_random_uuid()::text,'-','')||'@example.invalid',
   encode(gen_random_bytes(24),'hex'),'QA Rollback',
   'QaRollback'||substr(replace(gen_random_uuid()::text,'-',''),1,12),
   'Quality Assurance','member',(select id from public.teams limit 1),false);
 update public.profiles set qa_only=true,team_id=null,fills_daily=false where id=qa;
 perform set_config('request.jwt.claim.sub',qa::text,true);
 if not public.is_qa_only() then raise exception 'QA flag not recognized'; end if;
 blocked:=false;
 begin
   perform public.qc_submit('Wrong reviewer','video','Request',other_leader,'https://example.invalid/qa-video','');
 exception when others then blocked:=position('Bayu' in sqlerrm)>0; end;
 if not blocked then raise exception 'QA could submit to a leader'; end if;
 blocked:=false;
 begin
   perform public.qc_submit('Production script','naskah','Request',bayu,
     'https://example.invalid/scripts-v3/00000000-0000-0000-0000-000000000001','');
 exception when others then blocked:=position('produksi' in sqlerrm)>0; end;
 if not blocked then raise exception 'QA could reference production script'; end if;
 work:=public.qc_submit('QA rollback video','video','Request',bayu,'https://example.invalid/qa-video','');
 script:=public.qc_submit('QA rollback naskah','naskah','Request',bayu,'https://example.invalid/qa-script','');
 if not exists(select 1 from public.qc_items where id=work and qa_only and team_id is null and layer=2 and target_leader_id=bayu)
   then raise exception 'QA item isolation failed'; end if;
 if not exists(select 1 from public.qc_rounds where item_id=work and layer=2 and round_no=1)
   then raise exception 'QA first round failed'; end if;
 blocked:=false;
 begin
   insert into public.todos(user_id,date,title) values(qa,public.today_wib(),'Forbidden QA todo');
 exception when others then blocked:=position('Akun QA hanya boleh' in sqlerrm)>0; end;
 if not blocked then raise exception 'QA operational write was not blocked'; end if;
 perform set_config('request.jwt.claim.sub',bayu::text,true);
 perform public.qc_review(work,'revisi'::public.qc_status,'minor'::public.qc_jenis,array['Hook'],'QA revision','[]'::jsonb);
 perform set_config('request.jwt.claim.sub',qa::text,true);
 perform public.qc_resubmit(work,'https://example.invalid/qa-video-v2','Updated');
 perform set_config('request.jwt.claim.sub',bayu::text,true);
 perform public.qc_review(work,'acc'::public.qc_status,null,array[]::text[],'Accepted','[]'::jsonb);
 if not exists(select 1 from public.qc_items where id=work and status='acc' and spv_acc_at is not null and acc_at is null and qa_only)
   then raise exception 'QA final ACC failed'; end if;
 if not exists(select 1 from public.notifications where user_id=qa and kind='qc_revisi')
   or not exists(select 1 from public.notifications where user_id=qa and kind='qc_acc')
   then raise exception 'QA notifications missing'; end if;
 select string_agg(title||coalesce(qc_activity_items::text,''),'|' order by qc_activity_type) into after_todo
 from public.todos where user_id=bayu and date=public.today_wib() and qc_activity_type is not null;
 if before_todo is distinct from after_todo then raise exception 'Bayu Dealdone changed'; end if;
 select count(*) into after_scripts from public.content_items where script_status='naskah_acc';
 if before_scripts<>after_scripts then raise exception 'Production script changed'; end if;
 perform set_config('app.qa_test_id',qa::text,true);
end $test$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('app.qa_test_id'),true);
do $rls$
begin
 if exists(select 1 from public.qc_items where not qa_only) then raise exception 'QA can read regular QC'; end if;
 if exists(select 1 from public.profiles where id<>auth.uid()) then raise exception 'QA can read another profile'; end if;
 if exists(select 1 from public.content_items) then raise exception 'QA can read production scripts'; end if;
end $rls$;
reset role;
do $cleanup$
declare regular_before bigint; audit_before bigint; qa uuid;
begin
  qa:=current_setting('app.qa_test_id')::uuid;
  perform set_config('request.jwt.claim.sub',(select id::text from public.profiles where nickname='Bayu'),true);
  select count(*) into regular_before from public.qc_items where not qa_only;
  select count(*) into audit_before from public.audit_log;
  perform public.qa_delete_all_qc();
  if exists(select 1 from public.qc_items where creator_id=qa) then raise exception 'QA cleanup left a QC item'; end if;
  if exists(select 1 from public.qc_design_versions where owner_id=qa) then raise exception 'QA cleanup left design versions'; end if;
  if (select count(*) from public.qc_items where not qa_only)<>regular_before then raise exception 'QA cleanup changed regular QC'; end if;
  if (select count(*) from public.audit_log)<audit_before then raise exception 'QA cleanup removed audit history'; end if;
end $cleanup$;
rollback;
