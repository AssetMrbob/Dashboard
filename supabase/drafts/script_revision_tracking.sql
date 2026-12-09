-- Candidate: snapshots and atomic direct QC review for internal scripts.
begin;
alter table public.script_comments add column if not exists revision_before jsonb, add column if not exists revision_next_id text, add column if not exists revision_after jsonb, add column if not exists revision_ready boolean not null default false, add column if not exists revision_by uuid, add column if not exists revision_at timestamptz, add column if not exists revision_history jsonb not null default '[]'::jsonb;
alter table public.ad_script_comments add column if not exists revision_before jsonb, add column if not exists revision_next_id text, add column if not exists revision_after jsonb, add column if not exists revision_ready boolean not null default false, add column if not exists revision_by uuid, add column if not exists revision_at timestamptz, add column if not exists revision_history jsonb not null default '[]'::jsonb;
grant update(revision_ready) on public.script_comments,public.ad_script_comments to authenticated;
create schema if not exists script_revision_private;
revoke all on schema script_revision_private from public,anon,authenticated;
create or replace function script_revision_private.scope_for(doc jsonb,bid text) returns jsonb
language plpgsql immutable set search_path='' as $$
declare b jsonb; i int; nested jsonb;
begin
 if jsonb_typeof(doc) is distinct from 'array' then return null;end if;
 for i in 0..jsonb_array_length(doc)-1 loop
  b:=doc->i;
  if b->>'id'=bid then return jsonb_build_object('siblings',doc,'index',i);end if;
  nested:=script_revision_private.scope_for(b->'children',bid);if nested is not null then return nested;end if;
 end loop;return null;
end $$;
create or replace function script_revision_private.slice_for(doc jsonb,bid text,next_id text,has_baseline boolean) returns jsonb
language plpgsql immutable set search_path='' as $$
declare sc jsonb; arr jsonb; i int; j int; stop_at int; out_blocks jsonb;
begin
 sc:=script_revision_private.scope_for(doc,bid);if sc is null then return '[]'::jsonb;end if;
 arr:=sc->'siblings';i:=(sc->>'index')::int;stop_at:=i+1;
 if has_baseline then
  if next_id is null then stop_at:=jsonb_array_length(arr);
  else
   for j in i+1..jsonb_array_length(arr)-1 loop
    if arr->j->>'id'=next_id then stop_at:=j;exit;end if;
   end loop;
  end if;
 end if;
 select coalesce(jsonb_agg(value order by ord),'[]'::jsonb) into out_blocks from jsonb_array_elements(arr) with ordinality x(value,ord) where ord>i and ord<=stop_at;
 return out_blocks;
end $$;
create or replace function script_revision_private.comment_revision_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare doc jsonb; doc_id uuid; team uuid; creator uuid; pic uuid; sc jsonb; cur jsonb; reviewer boolean; editor boolean;
begin
 if new.parent_id is not null or new.block_id is null then return new;end if;
 if auth.uid() is null or public.my_role() is null then raise exception 'Akses revisi ditolak' using errcode='42501';end if;
 if tg_table_name='ad_script_comments' then
  doc_id:=new.script_id;
  select a.content,a.team_id,a.created_by,a.pic_id into doc,team,creator,pic from public.ad_scripts a where a.id=doc_id;
 else
  doc_id:=new.content_id;
  select c.content,c.team_id,c.created_by,c.pic_id into doc,team,creator,pic from public.content_items c where c.id=doc_id;
 end if;
 if team is null then raise exception 'Naskah tidak ditemukan';end if;
 -- Existing comment guards and RLS execute as before; protected fields are written only here.
 if tg_op='INSERT' then
  sc:=script_revision_private.scope_for(doc,new.block_id);
  if sc is not null then
   new.revision_before:=jsonb_build_array(sc->'siblings'->((sc->>'index')::int));
   new.revision_next_id:=sc->'siblings'->((sc->>'index')::int+1)->>'id';
  end if;
  new.revision_ready:=false;new.revision_after:=null;new.revision_history:='[]'::jsonb;new.revision_by:=null;new.revision_at:=null;
  return new;
 end if;
 reviewer:=old.author_id=auth.uid() or public.is_super_admin();
 editor:=coalesce(creator=auth.uid() or pic=auth.uid() or public.can_manage_team(team),false);
 if old.resolved is distinct from new.resolved then
  if not reviewer then raise exception 'Hanya pemberi komentar atau SPV yang dapat menyetujui/membuka revisi' using errcode='42501';end if;
  if new.resolved then
   cur:=script_revision_private.slice_for(doc,new.block_id,old.revision_next_id,old.revision_before is not null);
   if old.revision_ready and cur is distinct from old.revision_after then raise exception 'Naskah berubah setelah diajukan. Minta revisi dikirim ulang.';end if;
   new.revision_after:=cur;new.revision_by:=auth.uid();new.revision_at:=now();
   new.revision_history:=old.revision_history||jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'after',cur,'event','approved'));
  end if;
  new.revision_ready:=false;return new;
 end if;
 if old.revision_ready is distinct from new.revision_ready then
  if old.resolved then raise exception 'Buka kembali komentar terlebih dahulu';end if;
  if new.revision_ready then
   if not editor then raise exception 'Hanya editor naskah yang dapat mengirim revisi' using errcode='42501';end if;
   cur:=script_revision_private.slice_for(doc,new.block_id,old.revision_next_id,old.revision_before is not null);
   new.revision_after:=cur;new.revision_by:=auth.uid();new.revision_at:=now();
   new.revision_history:=old.revision_history||jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'after',cur,'event','submitted'));
   if old.author_id<>auth.uid() then insert into public.notifications(user_id,kind,title,body,link) values(old.author_id,'konten','Revisi naskah siap diperiksa','Buka komentar untuk melihat hasil perubahan.', case when tg_table_name='ad_script_comments' then '/naskah/ads/' else '/naskah/' end||doc_id::text);end if;
  elsif not reviewer then raise exception 'Hanya reviewer dapat meminta perbaikan lagi' using errcode='42501';
  end if;
 end if;
 return new;
end $$;
revoke all on function script_revision_private.scope_for(jsonb,text),script_revision_private.slice_for(jsonb,text,text,boolean),script_revision_private.comment_revision_guard() from public,anon,authenticated;
drop trigger if exists zz_revision_tracking on public.script_comments;
create trigger zz_revision_tracking before insert or update on public.script_comments for each row execute function script_revision_private.comment_revision_guard();
drop trigger if exists zz_revision_tracking on public.ad_script_comments;
create trigger zz_revision_tracking before insert or update on public.ad_script_comments for each row execute function script_revision_private.comment_revision_guard();

-- No existing QC function is weakened. Create a new reviewed round only after the
-- exact script and QC versions are locked and the existing reviewer scope is checked.
create or replace function public.qc_review_script_revision(p_item uuid,p_expected_qc timestamptz,p_doc uuid,p_kind text,p_expected_doc timestamptz,p_decision public.qc_status,p_jenis public.qc_jenis,p_kategori text[],p_note text) returns public.qc_items
language plpgsql security definer set search_path='' as $$
declare it public.qc_items; rd public.qc_rounds; doc_team uuid; doc_version timestamptz; pat text; n int;
begin
 if auth.uid() is null or public.my_role() is null then raise exception 'Akses QC ditolak' using errcode='42501';end if;
 select * into it from public.qc_items where id=p_item for update;
 if not found or it.type::text<>'naskah' or it.status::text<>'revisi' or it.updated_at is distinct from p_expected_qc then raise exception 'Status QC berubah. Muat ulang.';end if;
 if not public.is_super_admin() and not (it.layer=1 and public.my_role()='leader' and it.creator_id<>auth.uid() and (it.target_leader_id=auth.uid() or public.can_manage_team(it.team_id))) then raise exception 'Hanya reviewer berwenang dapat menilai' using errcode='42501';end if;
 if p_decision is null or p_decision not in ('acc','revisi') then raise exception 'Keputusan tidak valid';end if;
 if p_decision='revisi' and (p_jenis is null or p_jenis not in ('minor','major') or (btrim(coalesce(p_note,''))='' and coalesce(cardinality(p_kategori),0)=0)) then raise exception 'Isi jenis dan catatan revisi';end if;
 if char_length(coalesce(p_note,''))>4000 or coalesce(cardinality(p_kategori),0)>20 then raise exception 'Catatan terlalu panjang';end if;
 select * into rd from public.qc_rounds where item_id=it.id and layer=it.layer order by round_no desc limit 1 for update;
 if not found or rd.decision is distinct from 'revisi'::public.qc_status then raise exception 'Putaran QC tidak sesuai';end if;
 if p_kind='ad' then
  pat:='^https?://[^/]+/preview-dashboard/scripts-v3/ads/'||p_doc::text||'([/?#]|$)';
  select a.team_id,a.updated_at into doc_team,doc_version from public.ad_scripts a where a.id=p_doc for update;
 elsif p_kind='content' then
  pat:='^https?://[^/]+/preview-dashboard/scripts-v3/'||p_doc::text||'([/?#]|$)';
  select c.team_id,c.updated_at into doc_team,doc_version from public.content_items c where c.id=p_doc for update;
 else raise exception 'Jenis naskah tidak valid';end if;
 if doc_team is null or doc_team is distinct from it.team_id or doc_version is distinct from p_expected_doc or rd.file_url !~* pat then raise exception 'Naskah tidak sesuai atau telah berubah. Muat ulang.';end if;
 if exists(select 1 from public.qc_rounds where item_id=it.id and layer=it.layer and decision is null) then raise exception 'Sudah ada putaran terbuka';end if;
 n:=rd.round_no+1;
 insert into public.qc_rounds(item_id,layer,round_no,file_url,note,submitted_by) values(it.id,it.layer,n,rd.file_url,'Putaran dibuka oleh reviewer untuk menilai hasil revisi tersimpan.',auth.uid());
 update public.qc_items set status='menunggu' where id=it.id;
 return public.qc_review(it.id,p_decision,p_jenis,p_kategori,p_note,'[]'::jsonb);
end $$;
revoke all on function public.qc_review_script_revision(uuid,timestamptz,uuid,text,timestamptz,public.qc_status,public.qc_jenis,text[],text) from public,anon,authenticated;
grant execute on function public.qc_review_script_revision(uuid,timestamptz,uuid,text,timestamptz,public.qc_status,public.qc_jenis,text[],text) to authenticated;
commit;
