-- The SPV cleanup action must see QA uploads that were never attached to a QC item.
create policy qc_design_qa_admin_read on public.qc_design_versions
for select to authenticated using (
  public.is_super_admin() and exists (
    select 1 from public.profiles p where p.id = owner_id and p.qa_only
  )
);
