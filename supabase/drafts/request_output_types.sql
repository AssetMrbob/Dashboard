-- Add request output types for the existing marketing and social-media teams.
-- Run after the role-aware To-do loader has been deployed.
-- Preserve all existing outputs and use the existing team approval convention.
insert into public.output_types (team_id, name, needs_approval, sort_order)
select t.id, names.name, t.slug = 'marketing',
       coalesce((select max(o.sort_order) from public.output_types o where o.team_id = t.id), 0) + names.position
from public.teams t
cross join (values ('Naskah Request', 1), ('Konten Request', 2)) as names(name, position)
where t.slug in ('marketing', 'sosmed')
on conflict (team_id, name) do nothing;
