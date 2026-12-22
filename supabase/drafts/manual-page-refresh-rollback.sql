-- Stop the page-version checker before applying this rollback.
drop function if exists public.dashboard_open_page_versions(text, uuid, uuid);
drop trigger if exists dashboard_ad_comment_mark on public.ad_script_comments;
drop trigger if exists dashboard_script_comment_mark on public.script_comments;
drop trigger if exists dashboard_qc_comment_mark on public.qc_rounds;
drop function if exists dashboard_page_private.mark_comment_change();
drop schema if exists dashboard_page_private;
drop table if exists public.dashboard_comment_versions;
