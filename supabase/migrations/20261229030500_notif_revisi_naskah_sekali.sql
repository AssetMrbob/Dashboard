-- Owner 29 Des 2026: notifikasi revisi naskah cukup sekali saat diajukan ulang, bukan satu per komentar.
-- Hanya bagian notifikasi yang berubah; aturan revisi dan ACC sama persis dengan sebelumnya.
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
   -- Naskah yang sedang direvisi di QC akan memberi satu notifikasi saat diajukan ulang, jadi per komentar tidak perlu.
   -- Tanpa pengajuan ulang (tanpa QC, atau QC sedang menunggu/ACC), cukup satu notifikasi per rangkaian revisi.
   if old.author_id<>auth.uid()
     and not exists(select 1 from public.qc_items i join public.qc_rounds r on r.item_id=i.id
       where i.type='naskah' and i.status in ('revisi','ditolak') and r.file_url ilike '%/scripts-v3/%'||doc_id::text||'%')
     and not exists(select 1 from public.notifications n where n.user_id=old.author_id and n.title='Revisi naskah siap diperiksa'
       and n.read_at is null and n.created_at>now()-interval '30 minutes')
   then insert into public.notifications(user_id,kind,title,body,link) values(old.author_id,'konten','Revisi naskah siap diperiksa','Buka komentar untuk melihat hasil perubahan.', '/qc');end if;
  elsif not reviewer then raise exception 'Hanya reviewer dapat meminta perbaikan lagi' using errcode='42501';
  end if;
 end if;
 return new;
end $$;
