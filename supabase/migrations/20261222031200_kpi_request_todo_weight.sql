-- Keputusan owner 16 Des 2026: to-do request yang selesai dan punya link ikut KPI "Request selesai ontime".
-- Bobot indikator itu tidak lagi dialihkan bila anggota punya to-do request selesai di periode berjalan.
-- Hanya mengganti definisi fungsi; hak akses, arsip bobot, dan data tersimpan tidak berubah.
create or replace function kpi_phase2_private.raw_weights(p_period uuid)
returns table(indicator_id uuid, weight numeric)
language sql stable set search_path to ''
as $function$
 with base as (
  select i.id,i.user_id,i.name,i.sort_order,i.weight,p.start_date,p.end_date,p.status
  from public.kpi_indicators i join public.periods p on p.id=i.period_id where i.period_id=p_period
 ), no_request as (
  select b.user_id,b.id as req_id,b.weight as req_weight
  from base b join public.profiles u on u.id=b.user_id
  where b.name='Request selesai ontime' and b.status='berjalan' and b.start_date>='2026-12-08'
   and u.role='member' and lower(u.nickname) in ('zakki','sulton','reni','amar','ajib','alin')
   and not exists(select 1 from public.marketing_requests r where r.pic_id=b.user_id and r.review_status='disetujui'
      and (r.requested_deadline between b.start_date and b.end_date or (r.requested_deadline is null and coalesce(r.received_on,r.created_at::date) between b.start_date and b.end_date)))
   and not exists(select 1 from kpi_phase2_private.todo_production_candidates c
      where c.user_id=b.user_id and c.completed_on between b.start_date and b.end_date
       and (lower(btrim(c.output_type)) in ('konten request','naskah request') or lower(btrim(coalesce(c.category,'')))='request'))
 ), recipients as (
  select n.user_id,n.req_id,n.req_weight,b.id as recipient_id,
   count(*) over(partition by n.user_id) as recipient_count,
   row_number() over(partition by n.user_id order by b.sort_order,b.id) as seq
  from no_request n join base b on b.user_id=n.user_id
  where (b.name in ('Video IG dealdone','Video TikTok dealdone') and exists(select 1 from base x where x.user_id=b.user_id and x.name='Video IG dealdone') and exists(select 1 from base x where x.user_id=b.user_id and x.name='Video TikTok dealdone'))
   or (b.sort_order=1 and b.name in ('Konten grafis dealdone','Naskah iklan dealdone','Video iklan dealdone','Video YouTube dealdone','Desain request dealdone'))
 )
 select b.id,coalesce(a.weight,case
  when exists(select 1 from recipients r where r.req_id=b.id) then 0::numeric
  when r.recipient_id is not null and r.recipient_count=2 then b.weight+case when r.seq=1 then round(r.req_weight/2,2) else r.req_weight-round(r.req_weight/2,2) end
  when r.recipient_id is not null and r.recipient_count=1 then b.weight+r.req_weight
  else b.weight end)
 from base b left join recipients r on r.recipient_id=b.id
 left join kpi_phase2_private.weight_archive a on a.period_id=p_period and a.indicator_id=b.id
$function$;
