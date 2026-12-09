\set ON_ERROR_STOP 1
begin;
select test.logout();

-- Sosmed (Mario) membuat konten Instagram sebagai pembanding.
select test.login('Mario');
set role authenticated;
insert into public.content_items(title,platform,pic_id) values('QA IG Sosmed','instagram',test.uid('Mario')) returning id as ig \gset
reset role;

-- Marketing (Reni, member) menulis konten YouTube.
select test.login('Reni');
set role authenticated;
insert into public.content_items(title,platform,pic_id) values('QA YouTube Marketing','youtube',test.uid('Reni')) returning id as yt \gset
select test.check('youtube marketing: Marketing membuat naskah YouTube; tim pemilik = Marketing, pembuat = Reni',
  exists(select 1 from public.content_items c where c.id=:'yt' and c.team_id=(select id from public.teams where slug='marketing') and c.created_by=test.uid('Reni')));
select test.check('youtube marketing: Marketing tidak bisa membuat konten Instagram/TikTok/Story',
  test.fails($$insert into public.content_items(title,platform) values('QA IG oleh Marketing','instagram')$$)
  and test.fails($$insert into public.content_items(title,platform) values('QA TikTok oleh Marketing','tiktok')$$)
  and test.fails($$insert into public.content_items(title,platform) values('QA Story oleh Marketing','ig_story')$$));
select test.check('youtube marketing: PIC YouTube harus anggota Marketing',
  test.fails(format($$insert into public.content_items(title,platform,pic_id) values('QA PIC salah','youtube',%L)$$,test.uid('Mario'))));
select test.check('youtube marketing: Marketing hanya melihat konten YouTube, bukan konten Sosmed lain',
  exists(select 1 from public.content_items where id=:'yt') and not exists(select 1 from public.content_items where platform<>'youtube') and not exists(select 1 from public.content_items where id=:'ig'));
update public.content_items set title='QA YouTube Marketing v2', script_status='revisi' where id=:'yt';
select test.check('youtube marketing: Marketing mengubah naskah YouTube sendiri', exists(select 1 from public.content_items where id=:'yt' and title='QA YouTube Marketing v2'));
select test.check('youtube marketing: Marketing tidak bisa mengubah platform ke Instagram',
  test.fails(format($$update public.content_items set platform='instagram' where id=%L$$,:'yt')));
with u as (update public.content_items set title='dibajak' where id=:'ig' returning id)
select test.check('youtube marketing: Marketing tidak bisa mengubah konten Sosmed', not exists(select 1 from u));
with d as (delete from public.content_items where id=:'ig' returning id)
select test.check('youtube marketing: Marketing tidak bisa menghapus konten Sosmed', not exists(select 1 from d));

-- Komentar naskah.
insert into public.script_comments(content_id,body,block_id,quote) values(:'yt','Komentar Marketing','qa-yt','anchor') returning id as cm \gset
select test.check('youtube marketing: Marketing berkomentar di naskah YouTube; penulis dari server',
  exists(select 1 from public.script_comments where id=:'cm' and author_id=test.uid('Reni') and author_name='Reni'));
select test.check('youtube marketing: Marketing tidak bisa berkomentar di naskah Sosmed',
  test.fails(format($$insert into public.script_comments(content_id,body) values(%L,'bocor')$$,:'ig')));
select test.check('youtube marketing: mention hanya ke anggota tim pemilik (Marketing), bukan Sosmed',
  test.fails(format($$insert into public.script_comments(content_id,body,mentions) values(%L,'x',array[%L::uuid])$$,:'yt',test.uid('Mario'))));

-- Tautan bagikan.
select test.check('youtube marketing: Marketing membuat tautan bagikan untuk naskah YouTube, bukan naskah Sosmed',
  length(public.create_script_share('content',:'yt','view'))=64
  and test.fails(format($$select public.create_script_share('content',%L,'view')$$,:'ig')));

-- Daftar PIC.
select test.check('youtube marketing: marketing_people() berisi anggota Marketing; sosmed_people() kosong untuk Marketing',
  exists(select 1 from public.marketing_people() where id=test.uid('Reni')) and not exists(select 1 from public.marketing_people() where id=test.uid('Mario'))
  and not exists(select 1 from public.sosmed_people()));
reset role;

-- Sosmed tetap bisa membaca/mengubah semua konten; tidak berubah.
select test.login('Mario');
set role authenticated;
select test.check('youtube marketing: Sosmed tetap melihat naskah YouTube Marketing dan bisa memberi komentar',
  exists(select 1 from public.content_items where id=:'yt'));
insert into public.script_comments(content_id,body) values(:'yt','Komentar Sosmed');
select test.check('youtube marketing: Sosmed masih bisa berkomentar di naskah YouTube', exists(select 1 from public.script_comments where content_id=:'yt' and author_id=test.uid('Mario')));
select test.check('youtube marketing: anggota Sosmed bukan Marketing: marketing_people() kosong',
  not exists(select 1 from public.marketing_people()));
reset role;
select test.login('Dewi');
set role authenticated;
with d as (delete from public.content_items where id=:'yt' returning id)
select test.check('youtube marketing: leader Sosmed tidak bisa menghapus naskah YouTube milik tim Marketing', not exists(select 1 from d));
reset role;

-- Hak eksekusi fungsi.
select test.check('youtube marketing: hak eksekusi fungsi sesuai (anon tidak, helper internal tidak untuk authenticated)',
  has_function_privilege('authenticated','public.can_access_content(text)','execute')
  and has_function_privilege('authenticated','public.marketing_people()','execute')
  and not has_function_privilege('authenticated','public.marketing_team_id()','execute')
  and not has_function_privilege('anon','public.can_access_content(text)','execute')
  and not has_function_privilege('anon','public.marketing_people()','execute')
  and not has_function_privilege('anon','public.marketing_team_id()','execute'));
rollback;
