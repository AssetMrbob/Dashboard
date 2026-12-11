-- Trigger functions do not need Data API execute grants.
revoke all on function public.qc_stamp_annotation_authors() from public, anon, authenticated;
