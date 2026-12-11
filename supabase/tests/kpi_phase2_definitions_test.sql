\set ON_ERROR_STOP 1
-- Run the definition candidate inside a disposable test database, with synthetic clean realizations.
-- The baseline suite has already tested historic data and realisasi protections.
create temporary table phase2_archived_before as
select i.* from public.kpi_indicators i join public.periods p on p.id=i.period_id where p.status='arsip';
-- Baseline tests create example realizations. Remove ONLY fixtures in this disposable cluster.
delete from public.kpi_realisasi r using public.kpi_indicators i,public.periods p where r.indicator_id=i.id and p.id=i.period_id and p.status<>'arsip';
select test.logout();
\i supabase/drafts/kpi_linked_definitions.sql
do $$
begin
 if exists((select * from phase2_archived_before) except (select i.* from public.kpi_indicators i join public.periods p on p.id=i.period_id where p.status='arsip')) then raise exception 'Archived indicators changed';end if;
 if exists(select 1 from public.kpi_indicators i join public.periods p on p.id=i.period_id where p.status<>'arsip' and i.name~*'pertumbuhan follower' and i.target<>1100) then raise exception 'Fallback target not synchronized';end if;
 if exists(select 1 from public.kpi_indicators i join public.periods p on p.id=i.period_id where p.status<>'arsip' and i.name~*'ER ≥4%' and (i.target<>100 or i.unit::text<>'%')) then raise exception 'ER target/unit mismatch';end if;
 if not exists(select 1 from public.kpi_indicators i join public.periods p on p.id=i.period_id where p.status='berjalan' and i.user_id=test.uid('Amar') and i.name='Video iklan dealdone' and i.target=8 and i.weight=35) then raise exception 'Amar production weight mismatch';end if;
 if exists(select 1 from public.kpi_indicators i join public.periods p on p.id=i.period_id where p.status<>'arsip' and i.user_id=test.uid('Amar') and i.name='Video YouTube dealdone') then raise exception 'Amar old YouTube KPI retained';end if;
end $$;
\echo PASS: Phase 2 active/future definitions and archived data.
