\set ON_ERROR_STOP 1
begin;
select test.uid('Dewi') as dewi, test.uid('Cindy') as cindy, test.uid('Bayu') as bayu, test.uid('Ilham') as ilham \gset
select test.login('Cindy');
set role authenticated;
select public.qc_submit('QA komentar QC','video','Reels',:'dewi','https://drive.google.com/file/d/QA-QC-KOMENTAR/view','sudah siap dicek');
select id as item from public.qc_items where title='QA komentar QC' \gset
select id as rd from public.qc_rounds where item_id=:'item' \gset
reset role;
select test.login('Dewi');
set role authenticated;
select public.qc_review(:'item','revisi','minor','{}','kerjakan hari ini ya','[{"id":"ann-1","tool":"comment","x":-1,"y":-1,"text":"teks hook kurang besar","color":"#2563eb","timestamp":3,"author":"Dewi","createdAt":"2026-12-29T00:00:00Z","resolved":false}]'::jsonb);
reset role;
select md5(annotations::text||decision::text||jenis::text) as ann_before from public.qc_rounds where id=:'rd' \gset
select md5(status::text||total_revisi::text||coalesce(jenis::text,'')||updated_at::text) as item_before from public.qc_items where id=:'item' \gset

select test.login('Cindy');
set role authenticated;
insert into public.qc_comments(item_id,thread,body) values(:'item','ann-1','siap');
insert into public.qc_comments(item_id,thread,body) values(:'item','ket-'||:'rd','oke hari ini');
insert into public.qc_comments(item_id,body,images) values(:'item','',array['storage://konten/'||:'cindy'||'/33333333-3333-4333-8333-333333333333.webp']) returning id as note \gset
select test.check('qc komentar: balasan, catatan, foto tersimpan atas nama sendiri',(select count(*)=3 from public.qc_comments where item_id=:'item' and author_id=:'cindy' and author_name='Cindy'));
select test.check('qc komentar: thread asal ditolak',test.fails(format('insert into public.qc_comments(item_id,thread,body) values(%L,%L,%L)',:'item','tidak-ada','x')));
select test.check('qc komentar: foto milik orang lain ditolak',test.fails(format('insert into public.qc_comments(item_id,body,images) values(%L,%L,array[%L])',:'item','x','storage://konten/'||:'dewi'||'/33333333-3333-4333-8333-333333333333.webp')));
select test.check('qc komentar: menyamar jadi orang lain ditolak',test.fails(format('insert into public.qc_comments(item_id,body,author_id) values(%L,%L,%L)',:'item','x',:'dewi')));
select test.check('qc komentar: pembuat karya tidak bisa ACC komentar',test.fails(format('insert into public.qc_comment_acc(item_id,annotation_id) values(%L,%L)',:'item','ann-1')));
reset role;
select test.check('qc komentar: penilai dapat notifikasi',exists(select 1 from public.notifications where user_id=:'dewi' and kind='qc_comment' and actor_id=:'cindy'));
select test.check('qc komentar: penulis tidak menotifikasi dirinya',not exists(select 1 from public.notifications where user_id=:'cindy' and kind='qc_comment'));

select test.login('Dewi');
set role authenticated;
insert into public.qc_comment_acc(item_id,annotation_id) values(:'item','ann-1');
select test.check('qc komentar: penilai bisa ACC',(select acc_by=:'dewi' from public.qc_comment_acc where item_id=:'item'));
select test.check('qc komentar: ACC komentar yang tidak ada ditolak',test.fails(format('insert into public.qc_comment_acc(item_id,annotation_id) values(%L,%L)',:'item','bukan')));
select test.check('qc komentar: penilai bisa melihat foto',public.storage_konten_referenced(:'cindy'||'/33333333-3333-4333-8333-333333333333.webp'));
insert into public.qc_comments(item_id,thread,body) values(:'item',:'note','mantap');
delete from public.qc_comments where id=:'note';
select test.check('qc komentar: tidak bisa menghapus komentar orang lain',exists(select 1 from public.qc_comments where id=:'note'));
reset role;

select test.login('Ilham');
set role authenticated;
select test.check('qc komentar: tim lain tidak bisa membaca',(select count(*)=0 from public.qc_comments where item_id=:'item') and (select count(*)=0 from public.qc_comment_acc where item_id=:'item'));
select test.check('qc komentar: tim lain tidak bisa menulis',test.fails(format('insert into public.qc_comments(item_id,body) values(%L,%L)',:'item','x')));
select test.check('qc komentar: tim lain tidak bisa ACC',test.fails(format('insert into public.qc_comment_acc(item_id,annotation_id) values(%L,%L)',:'item','ann-1')));
select test.check('qc komentar: tim lain tidak bisa melihat foto',not public.storage_konten_referenced(:'cindy'||'/33333333-3333-4333-8333-333333333333.webp'));
reset role;

select test.login('Cindy');
set role authenticated;
delete from public.qc_comments where id=:'note';
reset role;
select test.check('qc komentar: hapus catatan ikut menghapus balasannya',not exists(select 1 from public.qc_comments where item_id=:'item' and (id=:'note' or thread=:'note')));
select test.check('qc komentar: anotasi dan keputusan tidak berubah',(select md5(annotations::text||decision::text||jenis::text)=:'ann_before' from public.qc_rounds where id=:'rd'));
select test.check('qc komentar: status dan hitungan revisi tidak berubah',(select md5(status::text||total_revisi::text||coalesce(jenis::text,'')||updated_at::text)=:'item_before' from public.qc_items where id=:'item'));
do $$ begin if exists(select 1 from test.results where name like 'qc komentar:%' and not ok) then raise exception 'Uji komentar QC gagal';end if;end $$;
rollback;
