-- Keep existing output dimensions and production notes in the editable project document.
-- The legacy JSON column remains as a backup, but no longer blocks status changes.
begin;

drop trigger if exists z_project_technical_outputs_guard on public.projects;

with briefs as (
  select p.id,
    jsonb_build_array(jsonb_build_object(
      'id', 'brief-technical-' || p.id::text,
      'type', 'paragraph',
      'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', 'Brief output', 'styles', jsonb_build_object('bold', true)))
    )) || jsonb_agg(jsonb_build_object(
      'id', 'brief-technical-' || p.id::text || '-' || output_no::text,
      'type', 'paragraph',
      'content', jsonb_build_array(jsonb_build_object(
        'type', 'text',
        'text', concat_ws(' · ',
          coalesce(nullif(output->>'label', ''), 'Output') || ': ' ||
            coalesce(output->>'width', '—') || ' × ' || coalesce(output->>'height', '—') || ' ' || coalesce(output->>'unit', ''),
          nullif(output->>'color', ''),
          nullif(output->>'format', '')
        ) || case when output->>'preset' = 'print'
          then '. Catatan vendor: konfirmasi profil warna, resolusi, bleed, dan proof.' else '' end,
        'styles', '{}'::jsonb
      ))
    ) order by output_no) as blocks
  from public.projects p
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(p.technical_outputs) = 'array' then p.technical_outputs else '[]'::jsonb end
  ) with ordinality as old_output(output, output_no)
  where jsonb_typeof(coalesce(p.content, '[]'::jsonb)) = 'array'
  group by p.id
)
update public.projects p
set content = b.blocks || coalesce(p.content, '[]'::jsonb)
from briefs b
where p.id = b.id
  and not exists (
    select 1 from jsonb_array_elements(coalesce(p.content, '[]'::jsonb)) block
    where block->>'id' = 'brief-technical-' || p.id::text
  );

commit;
