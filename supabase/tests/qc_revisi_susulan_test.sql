\set ON_ERROR_STOP 1
begin;
select test.uid('Dewi') as dewi, test.uid('Cindy') as cindy, test.uid('Bayu') as bayu \gset
select test.login('Cindy');
set role authenticated;
select public.qc_submit('QA susulan','desain','Feed',:'dewi','https://www.canva.com/design/QA/QA/view','');
select id as item from public.qc_items where title='QA susulan' \gset
select id as rd from public.qc_rounds where item_id=:'item' \gset
reset role;
\set baru '[{"id":"b1","tool":"comment","x":10,"y":10,"text":" slide 3 typo ","color":"#2563eb","page":3,"author":"Palsu","authorId":"palsu","createdAt":"2026-12-29T00:00:00Z","resolved":true}]'
select test.login('Dewi');
set role authenticated;
select test.check('qc susulan: ditolak sebelum ada keputusan',test.fails(format('select public.qc_add_annotations(%L,%L)',:'rd',:'baru')));
select public.qc_review(:'item','revisi','minor','{}','','[{"id":"a1","tool":"comment","x":1,"y":1,"text":"awal","color":"#2563eb","author":"Dewi","createdAt":"2026-12-29T00:00:00Z","resolved":false}]'::jsonb);
reset role;
select md5(status::text||total_revisi::text||coalesce(jenis::text,'')||updated_at::text) as item_before from public.qc_items where id=:'item' \gset
select md5(decision::text||jenis::text||reviewed_at::text||(annotations->0)::text) as rd_before from public.qc_rounds where id=:'rd' \gset
select test.login('Cindy');
set role authenticated;
select test.check('qc susulan: pembuat karya ditolak',test.fails(format('select public.qc_add_annotations(%L,%L)',:'rd',:'baru')));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('qc susulan: leader tim lain ditolak',test.fails(format('select public.qc_add_annotations(%L,%L)',:'rd',:'baru')));
reset role;
select test.login('Bayu');
set role authenticated;
select test.check('qc susulan: penilai lain ditolak',test.fails(format('select public.qc_add_annotations(%L,%L)',:'rd',:'baru')));
reset role;
select test.login('Dewi');
set role authenticated;
select public.qc_add_annotations(:'rd',:'baru');
select test.check('qc susulan: kiriman dobel ditolak',test.fails(format('select public.qc_add_annotations(%L,%L)',:'rd',:'baru')));
select test.check('qc susulan: isi kosong ditolak',test.fails(format('select public.qc_add_annotations(%L,%L)',:'rd','[]')) and test.fails(format('select public.qc_add_annotations(%L,%L)',:'rd','[{"id":"k","x":1,"y":1,"text":" "}]')));
reset role;
select test.check('qc susulan: tersimpan atas nama penilai, nomor slide ikut',(select jsonb_array_length(annotations)=2 and annotations->1->>'authorId'=:'dewi' and annotations->1->>'author'='Dewi' and annotations->1->>'text'='slide 3 typo' and (annotations->1->>'page')::int=3 and annotations->1 ? 'addedAt' from public.qc_rounds where id=:'rd'));
select test.check('qc susulan: status, hitungan, dan keputusan tidak berubah',(select md5(status::text||total_revisi::text||coalesce(jenis::text,'')||updated_at::text)=:'item_before' from public.qc_items where id=:'item') and (select md5(decision::text||jenis::text||reviewed_at::text||(annotations->0)::text)=:'rd_before' from public.qc_rounds where id=:'rd'));
select test.check('qc susulan: pembuat dapat satu notifikasi',(select count(*)=1 from public.notifications where user_id=:'cindy' and title='Revisi tambahan: QA susulan' and actor_id=:'dewi'));
select test.login('Dewi');
set role authenticated;
select public.qc_change_annotation(:'rd','b1','diedit');
reset role;
select test.login('Cindy');
set role authenticated;
select public.qc_resubmit(:'item','https://www.canva.com/design/QA/QA2/view','');
reset role;
select test.login('Dewi');
set role authenticated;
select test.check('qc susulan: ditolak setelah tim mengirim hasil',test.fails(format('select public.qc_add_annotations(%L,%L)',:'rd','[{"id":"b2","x":1,"y":1,"text":"telat"}]')));
reset role;
do $$ begin if exists(select 1 from test.results where name like 'qc susulan:%' and not ok) then raise exception 'Uji revisi susulan gagal';end if;end $$;
rollback;
