\set ON_ERROR_STOP 1
begin;
create or replace function test.notif_revisi() returns bigint language sql security definer as $$ select count(*) from public.notifications where user_id=test.uid('Dewi') and title='Revisi naskah siap diperiksa' $$;
select test.notif_revisi() as awal \gset
select test.login('Cindy');
set role authenticated;
insert into public.content_items(title,platform,script_status,content) values('QA notif','instagram','draft','[{"id":"n-a","type":"paragraph","content":[{"type":"text","text":"Satu"}]},{"id":"n-b","type":"paragraph","content":[{"type":"text","text":"Dua"}]}]') returning id as cid \gset
select public.qc_submit('QA notif','naskah','grafis',test.uid('Dewi'),'https://creative.lkbimrbob.com/preview-dashboard/scripts-v3/'||:'cid','') as qid \gset
reset role;
select test.login('Dewi');
set role authenticated;
insert into public.script_comments(content_id,block_id,quote,body) values(:'cid','n-a','Satu','Ubah 1') returning id as k1 \gset
insert into public.script_comments(content_id,block_id,quote,body) values(:'cid','n-b','Dua','Ubah 2') returning id as k2 \gset
select public.qc_review(:'qid','revisi','minor','{}','QA revisi','[]'::jsonb);
reset role;
select test.login('Cindy');
set role authenticated;
update public.script_comments set revision_ready=true where id in (:'k1',:'k2');
select test.check('notif: tidak ada notifikasi per komentar saat QC revisi',test.notif_revisi()=:awal);
select test.check('notif: revisi tetap tercatat',(select bool_and(revision_ready) from public.script_comments where id in (:'k1',:'k2')));
-- Penulis mengubah lagi setelah mengajukan: ACC langsung ditahan; setelah pemeriksa menyetujui versi sekarang, ACC berhasil.
update public.content_items set content='[{"id":"n-a","type":"paragraph","content":[{"type":"text","text":"Satu baru"}]},{"id":"n-b","type":"paragraph","content":[{"type":"text","text":"Dua"}]}]' where id=:'cid';
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('notif: ACC ditahan bila naskah berubah lagi',test.fails(format('update public.script_comments set resolved=true where id=%L',:'k1')));
update public.script_comments set revision_ready=false where id=:'k1';
update public.script_comments set resolved=true where id=:'k1';
select test.check('notif: ACC versi sekarang tersimpan dengan isi terbaru',(select resolved and revision_after->0->'content'->0->>'text'='Satu baru' from public.script_comments where id=:'k1'));
-- Naskah tanpa QC: cukup satu notifikasi untuk beberapa komentar.
reset role;
select test.login('Cindy');
set role authenticated;
insert into public.content_items(title,platform,script_status,content) values('QA notif tanpa QC','instagram','draft','[{"id":"n-a","type":"paragraph","content":[]},{"id":"n-b","type":"paragraph","content":[]}]') returning id as cid2 \gset
reset role;
select test.login('Dewi');
set role authenticated;
insert into public.script_comments(content_id,block_id,quote,body) values(:'cid2','n-a','x','A'),(:'cid2','n-b','y','B');
reset role;
select test.login('Cindy');
set role authenticated;
update public.script_comments set revision_ready=true where content_id=:'cid2';
select test.check('notif: tanpa QC cukup satu notifikasi',test.notif_revisi()=:awal+1);
reset role;
do $$ begin if exists(select 1 from test.results where name like 'notif:%' and not ok) then raise exception 'Notif revisi QA failed';end if;end $$;
rollback;
