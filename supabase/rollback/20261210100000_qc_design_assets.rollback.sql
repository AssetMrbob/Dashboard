-- Only safe before any QC design asset uploads. Do not destroy active or historical designs.
begin;
do $$ begin
 if exists(select 1 from public.qc_design_versions) or exists(select 1 from public.qc_design_bundles) then raise exception 'Design assets exist; disable upload and cleanup instead of destructive rollback';end if;
end $$;
drop trigger qc_design_clear_finish on public.qc_items;
drop trigger qc_design_guard_round on public.qc_rounds;
drop function public.qc_mark_design_cleanup(text,uuid,text,text);
drop function public.qc_claim_design_cleanup(text,timestamptz,timestamptz,integer,boolean);
drop function public.qc_prepare_design_upload(text,uuid,text,text,integer);
drop function public.qc_complete_design_upload(text,uuid,text);
drop function qc_design_private.mark_cleanup(text,uuid,text,text);
drop function qc_design_private.claim_cleanup(text,timestamptz,timestamptz,integer,boolean);
drop function qc_design_private.prepare_upload(text,uuid,text,text,integer);
drop function qc_design_private.complete_upload(text,uuid,text);
drop function qc_design_private.check_token(text);
drop table qc_design_private.server_config;
drop function public.qc_finish_design_assets(uuid);
drop function public.qc_resubmit_design_assets(uuid,timestamptz,text,jsonb);
drop function public.qc_submit_design_assets(text,text,uuid,text,jsonb);
drop function qc_design_private.clear_finish();
drop function qc_design_private.finish_design(uuid);
drop function qc_design_private.resubmit_design(uuid,timestamptz,text,jsonb);
drop function qc_design_private.submit_design(text,text,uuid,text,jsonb);
drop function qc_design_private.guard_round();
drop function qc_design_private.make_bundle(jsonb,uuid,uuid);
drop table public.qc_design_finished,public.qc_design_bundle_assets,public.qc_design_bundles,public.qc_design_versions;
drop schema qc_design_private;
commit;
