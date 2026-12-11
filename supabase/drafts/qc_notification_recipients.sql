-- Candidate: QC requests belong exclusively to the selected reviewer.
-- qc_submit already inserts one notification for p_leader (including direct SPV).
-- Remove only the redundant hierarchy-wide initial SPV copy; explicit forwarding,
-- resubmission and review-result notifications retain their existing workflow.
drop trigger if exists qc_notify_initial_spv on public.qc_items;

-- The removed trigger used this exact kind, title prefix and body suffix.
-- Remove only these invalid historical notification rows, not QC items/rounds,
-- valid reviewer notifications or other notification types. Pending web-push
-- jobs for these rows are removed by the existing foreign key ON DELETE CASCADE.
delete from public.notifications
where kind = 'qc_submission'
  and left(title, length('Pengajuan QC: ')) = 'Pengajuan QC: '
  and right(body, length(' mengajukan karya untuk dinilai. Review awal oleh Leader.'))
      = ' mengajukan karya untuk dinilai. Review awal oleh Leader.';
