\set ON_ERROR_STOP 1
begin;
delete from public.marketing_requests where pic_id=test.uid('Zakki');
delete from public.todos where user_id=test.uid('Zakki');
select test.login('Zakki');
set role authenticated;
do $$
declare p uuid:=public.current_period_id(); tag text:=gen_random_uuid()::text; t uuid; w numeric; base numeric;
begin
 select weight into base from public.kpi_indicators where period_id=p and user_id=auth.uid() and name='Request selesai ontime';
 select e.weight into w from public.kpi_effective_weights(p) e join public.kpi_indicators i on i.id=e.indicator_id where i.user_id=auth.uid() and i.name='Request selesai ontime';
 if w is distinct from 0::numeric then raise exception 'Tanpa request bobot harus dialihkan, dapat %',w;end if;
 insert into public.todos(user_id,title,output_type,work_url) values(auth.uid(),'QA '||tag,'Konten Request','https://example.com/'||tag) returning id into t;
 select e.weight into w from public.kpi_effective_weights(p) e join public.kpi_indicators i on i.id=e.indicator_id where i.user_id=auth.uid() and i.name='Request selesai ontime';
 if w is distinct from 0::numeric then raise exception 'To-do belum selesai tidak boleh mengaktifkan bobot';end if;
 update public.todos set progress=100 where id=t;
 select e.weight into w from public.kpi_effective_weights(p) e join public.kpi_indicators i on i.id=e.indicator_id where i.user_id=auth.uid() and i.name='Request selesai ontime';
 if w is distinct from base then raise exception 'Bobot Request tidak kembali: % vs %',w,base;end if;
 if exists(select 1 from public.kpi_indicators i join public.kpi_effective_weights(p) e on e.indicator_id=i.id group by i.user_id having sum(i.weight)<>sum(e.weight)) then raise exception 'Total bobot berubah';end if;
end $$;
reset role;
do $$begin if has_function_privilege('authenticated','kpi_phase2_private.raw_weights(uuid)','execute') then raise exception 'raw_weights terbuka';end if;end$$;
rollback;
\echo PASS: to-do request selesai mengembalikan bobot Request, total tetap.
