begin;
-- QC status is authoritative for the latest reviewed content script. Existing manual
-- Naskah ACC -> QC sync is preserved for direct edits, but not recursively for QC updates.
create or replace function naskah_qc_private.on_naskah_acc() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if pg_trigger_depth()=1 and new.script_status='naskah_acc' and (tg_op='INSERT' or old.script_status is distinct from 'naskah_acc') then
  perform naskah_qc_private.acc_qc_for_content(new.id,new.title);
 end if;
 return new;
end $$;
create or replace function naskah_qc_private.sync_content_from_qc() returns trigger
language plpgsql security definer set search_path='' as $$
declare cid uuid; last_round public.qc_rounds; content_row public.content_items; latest uuid; revisi_n int; pattern text;
begin
 if new.type::text<>'naskah' or new.status::text not in ('acc','revisi') or pg_trigger_depth()>1 then return new;end if;
 select * into last_round from public.qc_rounds where item_id=new.id and layer=new.layer and decision is not null order by round_no desc limit 1;
 if not found or last_round.decision::text<>new.status::text or last_round.reviewed_by is distinct from auth.uid() then return new;end if;
 if last_round.file_url !~* '/preview-dashboard/scripts-v3/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}([/?#]|$)' then return new;end if;
 cid:=substring(last_round.file_url from '(?i)/preview-dashboard/scripts-v3/([0-9a-f-]{36})')::uuid;
 select * into content_row from public.content_items where id=cid;
 if not found or new.team_id is distinct from content_row.team_id or not public.can_manage_team(content_row.team_id) then return new;end if;
 pattern:='/preview-dashboard/scripts-v3/'||cid::text||'([/?#]|$)';
 select r.item_id into latest from public.qc_rounds r join public.qc_items q on q.id=r.item_id
 where q.type::text='naskah' and q.team_id=content_row.team_id and r.file_url~*pattern order by r.submitted_at desc,r.id desc limit 1;
 if latest is distinct from new.id then return new;end if;
 select count(*) into revisi_n from public.qc_rounds r join public.qc_items q on q.id=r.item_id where q.type::text='naskah' and q.team_id=content_row.team_id and r.file_url~*pattern and r.decision::text='revisi';
 update public.content_items set script_status=case when new.status::text='acc' then 'naskah_acc'::public.script_status else 'revisi'::public.script_status end,revision_count=least(revisi_n,1000) where id=cid;
 return new;
end $$;
revoke all on function naskah_qc_private.sync_content_from_qc() from public,anon,authenticated;
drop trigger if exists qc_items_sync_content on public.qc_items;
create trigger qc_items_sync_content after update of status,total_revisi,spv_total_revisi on public.qc_items for each row execute function naskah_qc_private.sync_content_from_qc();
-- Reconcile only confirmed latest accepted same-team records with no competing pending QC.
with latest as (
 select distinct on(c.id) c.id,r.item_id,r.decision,r.reviewed_by,q.status,c.team_id,
 (select least(1000,count(*)) from public.qc_rounds rr join public.qc_items qq on qq.id=rr.item_id where qq.type::text='naskah' and qq.team_id=c.team_id and rr.decision::text='revisi' and rr.file_url~*('/preview-dashboard/scripts-v3/'||c.id::text||'([/?#]|$)')) as revisions
 from public.content_items c join public.qc_rounds r on r.file_url~*('/preview-dashboard/scripts-v3/'||c.id::text||'([/?#]|$)')
 join public.qc_items q on q.id=r.item_id and q.type::text='naskah' and q.team_id=c.team_id
 order by c.id,r.submitted_at desc,r.id desc
)
update public.content_items c set script_status='naskah_acc',revision_count=l.revisions
from latest l join public.profiles p on p.id=l.reviewed_by
where c.id=l.id and c.script_status<>'naskah_acc' and l.status::text='acc' and l.decision::text='acc'
and (p.role='super_admin' or (p.role='leader' and p.team_id=l.team_id))
and not exists(select 1 from public.qc_rounds r join public.qc_items q on q.id=r.item_id where r.item_id<>l.item_id and q.status::text in ('menunggu','revisi') and r.file_url~*('/scripts-v3/'||c.id::text||'([/?#]|$)'));
commit;
