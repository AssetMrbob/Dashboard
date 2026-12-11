\set ON_ERROR_STOP 1
begin;
select test.login('Bayu');set role authenticated;
-- Fixture only: compare against original base weights, not hard-coded assumptions from other tests.
do $$
declare p uuid:=public.current_period_id(); req numeric; v1 numeric; v2 numeric; actual numeric;
begin
 select weight into req from public.kpi_indicators where period_id=p and user_id=test.uid('Sulton') and name='Request selesai ontime';
 select weight into v1 from public.kpi_indicators where period_id=p and user_id=test.uid('Sulton') and name='Video IG dealdone';
 select weight into v2 from public.kpi_indicators where period_id=p and user_id=test.uid('Sulton') and name='Video TikTok dealdone';
 if not exists(select 1 from public.marketing_requests r join public.periods d on d.id=p where r.pic_id=test.uid('Sulton') and r.review_status='disetujui' and (r.requested_deadline between d.start_date and d.end_date or (r.requested_deadline is null and coalesce(r.received_on,r.created_at::date) between d.start_date and d.end_date))) then
  select w.weight into actual from public.kpi_effective_weights(p) w join public.kpi_indicators i on i.id=w.indicator_id where i.user_id=test.uid('Sulton') and i.name='Video IG dealdone';
  if actual is distinct from v1+round(req/2,2) then raise exception 'Sulton first output weight mismatch';end if;
  select w.weight into actual from public.kpi_effective_weights(p) w join public.kpi_indicators i on i.id=w.indicator_id where i.user_id=test.uid('Sulton') and i.name='Video TikTok dealdone';
  if actual is distinct from v2+req-round(req/2,2) then raise exception 'Sulton second output weight mismatch';end if;
 end if;
 if exists(select 1 from public.kpi_indicators i join public.kpi_effective_weights(p) w on w.indicator_id=i.id group by i.user_id having sum(i.weight)<>sum(w.weight)) then raise exception 'Weight sum changed';end if;
end $$;
reset role;
do $$begin if has_function_privilege('anon','public.kpi_effective_weights(uuid)','execute') then raise exception 'Anon weights access';end if;end$$;
rollback;
\echo PASS: effective request weights preserve total.
