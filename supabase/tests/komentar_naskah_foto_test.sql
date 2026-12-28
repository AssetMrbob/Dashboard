\set ON_ERROR_STOP 1
begin;
select test.login('Cindy');
set role authenticated;
insert into public.content_items(title,platform,script_status,content) values('QA foto komentar','instagram','draft','[{"id":"qa-a","type":"paragraph","content":[{"type":"text","text":"Teks"}]}]') returning id as cid \gset
reset role;
select '11111111-1111-4111-8111-111111111111.webp' as f1, '22222222-2222-4222-8222-222222222222.webp' as f2 \gset
select test.uid('Bayu')||'/'||:'f1' as p1, test.uid('Ilham')||'/'||:'f2' as p2 \gset
select test.login('Bayu');
set role authenticated;
insert into public.script_comments(content_id,block_id,quote,body,images) values(:'cid','qa-a','Teks','',array['storage://konten/'||:'p1']) returning id as cm \gset
select test.check('foto komentar: boleh tanpa teks bila ada foto',(select cardinality(images)=1 from public.script_comments where id=:'cm'));
select test.check('foto komentar: kosong tanpa foto ditolak',test.fails(format('insert into public.script_comments(content_id,body) values(%L,%L)',:'cid','')));
select test.check('foto komentar: file milik orang lain ditolak',test.fails(format('insert into public.script_comments(content_id,body,images) values(%L,%L,array[%L])',:'cid','x','storage://konten/'||:'p2')));
select test.check('foto komentar: alamat luar ditolak',test.fails(format('insert into public.script_comments(content_id,body,images) values(%L,%L,array[%L])',:'cid','x','https://contoh.com/a.webp')));
select test.check('foto komentar: lebih dari 4 ditolak',test.fails(format('insert into public.script_comments(content_id,body,images) values(%L,%L,array_fill(%L::text,array[5]))',:'cid','x','storage://konten/'||:'p1')));
insert into public.script_comments(content_id,parent_id,body,images) values(:'cid',:'cm','balasan',array['storage://konten/'||:'p1']);
reset role;
select test.login('Cindy');
set role authenticated;
select test.check('foto komentar: pembaca naskah boleh melihat foto',public.storage_konten_referenced(:'p1'));
select test.check('foto komentar: foto tidak bisa diganti lewat update',test.fails(format('update public.script_comments set images=%L where id=%L','{}',:'cm')));
reset role;
select test.login('Ilham');
set role authenticated;
select test.check('foto komentar: di luar akses naskah tidak bisa melihat',not public.storage_konten_referenced(:'p1'));
reset role;
do $$ begin if exists(select 1 from test.results where name like 'foto komentar:%' and not ok) then raise exception 'Uji foto komentar gagal';end if;end $$;
rollback;
