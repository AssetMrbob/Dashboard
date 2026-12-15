-- Creative AI: isolasi antaruser, kuota atomik, anggaran, reset WIB, memory. Hanya cluster lokal sementara; seluruhnya di-rollback.
begin;
grant usage on schema public, test to service_role;
grant select on public.profiles, public.teams, public.ai_settings to service_role;
grant execute on all functions in schema test to service_role;
grant all on all tables in schema test to service_role; grant usage on all sequences in schema test to service_role;
select coalesce(max(n),0) as n0 from test.results \gset
update public.profiles set qa_only=false, team_id=coalesce(team_id,(select id from public.teams where slug='marketing')) where id=test.uid('Reni');
select test.uid('Mario') as a, test.uid('Reni') as b, test.uid('Dewi') as leader, test.uid('Bayu') as spv \gset

-- Penulisan oleh server (service_role)
set local role service_role;
insert into public.ai_conversations(user_id,title) values (:'a','MARKER_A_TITLE') returning id as ca \gset
insert into public.ai_conversations(user_id,title) values (:'b','MARKER_B_TITLE') returning id as cb \gset
insert into public.ai_messages(conversation_id,user_id,role,content) values (:'ca',:'a','user','MARKER_A_MESSAGE rahasia');
insert into public.ai_messages(conversation_id,user_id,role,content,access_scope) values (:'ca',:'a','assistant','JAWABAN_A',public.creative_ai_scope_for(:'a')) returning id as ma \gset
insert into public.ai_conversation_summaries(conversation_id,user_id,summary,summarized_until,access_scope) values (:'ca',:'a','RINGKASAN_A',now(),public.creative_ai_scope_for(:'a'));
select test.check('FK gabungan menolak pesan user B pada percakapan A', test.fails(format('insert into public.ai_messages(conversation_id,user_id,role,content) values (%L,%L,''user'',''x'')',:'ca',:'b')));
select test.check('memory otomatis tersimpan', public.creative_ai_memory_save(:'a',:'ca','format','MARKER_A_MEMORY suka tabel ringkas',null)->>'status'='saved');
select test.check('memory otomatis duplikat ditolak', public.creative_ai_memory_save(:'a',:'ca','format','marker_a_memory  SUKA tabel, ringkas',null)->>'status'='duplicate');
select test.check('memory tidak bisa memakai percakapan user lain', public.creative_ai_memory_save(:'b',:'ca','format','coba curi konteks',null)->>'status'='invalid');
reset role;

-- Pemilik
select test.login('Mario'); set local role authenticated;
select test.check('A membaca percakapan, pesan, ringkasan, memory miliknya', (select count(*) from public.ai_conversations where id=:'ca')=1 and (select count(*) from public.ai_messages where conversation_id=:'ca')=2 and (select count(*) from public.ai_conversation_summaries)=1 and (select count(*) from public.ai_user_memories)=1);
select test.check('A mencari isi pesannya', exists(select 1 from public.creative_ai_search('marker_a_message')));
select test.check('wildcard pencarian di-escape', not exists(select 1 from public.creative_ai_search('%%')));
select test.check('user tidak dapat menulis pesan langsung', test.fails(format('insert into public.ai_messages(conversation_id,user_id,role,content) values (%L,%L,''assistant'',''palsu'')',:'ca',:'a')));
select test.check('user tidak dapat memalsukan memory otomatis', test.fails(format('insert into public.ai_user_memories(user_id,category,content,origin) values (%L,''format'',''palsu'',''auto'')',:'a')));
select test.check('user tidak dapat memesan kuota sendiri', test.fails(format('select public.creative_ai_reserve(%L,gen_random_uuid(),null,''gpt-5.4-mini-2026-03-17'',''chat'')',:'a')));
select test.check('user tidak dapat membaca state biaya', test.fails(format('select public.creative_ai_state(%L)',:'a')));
update public.ai_conversations set title='MARKER_A_RENAMED', archived_at=now() where id=:'ca';
select test.check('A mengganti nama dan mengarsipkan', exists(select 1 from public.creative_ai_search('marker_a_renamed',true)) and not exists(select 1 from public.creative_ai_search('marker_a_renamed',false)));
reset role;

-- User lain, leader tim A, dan SPV: tidak satu pun dapat membaca atau mengubah
select test.login('Reni'); set local role authenticated;
select test.check('B tidak melihat data A', not exists(select 1 from public.ai_conversations where id=:'ca') and not exists(select 1 from public.ai_messages where user_id=:'a') and not exists(select 1 from public.ai_conversation_summaries) and not exists(select 1 from public.ai_user_memories));
select test.check('B tidak menemukan pesan/arsip A', not exists(select 1 from public.creative_ai_search('marker_a')) and not exists(select 1 from public.creative_ai_search('marker_a',true)));
with x as (update public.ai_conversations set title='dibajak' where id=:'ca' returning 1) select count(*)::int as n from x \gset
select test.check('B tidak dapat mengubah percakapan A', :n=0);
with x as (delete from public.ai_conversations where id=:'ca' returning 1) select count(*)::int as n from x \gset
select test.check('B tidak dapat menghapus percakapan A', :n=0);
with x as (delete from public.ai_user_memories where user_id=:'a' returning 1) select count(*)::int as n from x \gset
select test.check('B tidak dapat menghapus memory A', :n=0);
select test.check('B tidak dapat menulis memory atas nama A', test.fails(format('insert into public.ai_user_memories(user_id,category,content) values (%L,''format'',''sisipan'')',:'a')));
reset role;
select test.login('Dewi'); set local role authenticated;
select test.check('Leader tidak membaca chat/memory staff', not exists(select 1 from public.ai_conversations where user_id=:'a') and not exists(select 1 from public.ai_messages where user_id=:'a') and not exists(select 1 from public.ai_user_memories where user_id=:'a'));
select test.check('Leader tidak dapat membuka statistik SPV', test.fails('select public.creative_ai_admin_overview()'));
select test.check('Leader tidak dapat mengubah kuota', test.fails(format('select public.creative_ai_user_limit_set(%L,true,999,999999)',:'leader')));
reset role;
select test.login('Bayu'); set local role authenticated;
select test.check('SPV tidak membaca chat/memory/ringkasan staff', not exists(select 1 from public.ai_conversations where user_id=:'a') and not exists(select 1 from public.ai_messages where user_id=:'a') and not exists(select 1 from public.ai_user_memories where user_id=:'a') and not exists(select 1 from public.ai_conversation_summaries) and not exists(select 1 from public.creative_ai_search('marker_a',true)));
select test.check('statistik SPV tidak memuat isi chat', public.creative_ai_admin_overview()::text not ilike '%marker_a%');
reset role;

-- Perubahan role: jawaban lama di luar akses terkini disembunyikan
set local role service_role;
update public.ai_messages set access_scope='super_admin:-' where id=:'ma';
update public.ai_conversation_summaries set access_scope='super_admin:-' where conversation_id=:'ca';
reset role;
select test.login('Mario'); set local role authenticated;
select test.check('jawaban & ringkasan di luar akses terkini tersembunyi', not exists(select 1 from public.ai_messages where id=:'ma') and not exists(select 1 from public.ai_conversation_summaries) and not exists(select 1 from public.creative_ai_search('jawaban_a',true)));
select test.check('pesan user sendiri tetap ada', exists(select 1 from public.ai_messages where conversation_id=:'ca' and role='user'));

-- Memory: hapus tidak boleh kembali otomatis, manual boleh, saklar dihormati
delete from public.ai_user_memories where user_id=:'a';
reset role; set local role service_role;
update public.ai_conversations set archived_at=null where id=:'ca';
select test.check('memory yang dihapus tidak tersimpan otomatis lagi', public.creative_ai_memory_save(:'a',:'ca','format','MARKER_A_MEMORY suka tabel ringkas',null)->>'status'='deleted_before');
select test.check('ringkasan percakapan asal ikut dibuang', not exists(select 1 from public.ai_conversation_summaries where conversation_id=:'ca'));
reset role; select test.login('Mario'); set local role authenticated;
insert into public.ai_user_memories(user_id,category,content) values (:'a','format','MARKER_A_MEMORY suka tabel ringkas');
select test.check('menambah manual membuka kembali', exists(select 1 from public.ai_user_memories where origin='manual'));
insert into public.ai_user_settings(user_id,memory_enabled) values (:'a',false);
reset role; set local role service_role;
select test.check('memory nonaktif tidak diperbarui', public.creative_ai_memory_save(:'a',:'ca','format','preferensi baru sekali',null)->>'status'='disabled');
update public.ai_conversations set archived_at=now() where id=:'cb';
select test.check('percakapan arsip bukan sumber memory baru', public.creative_ai_memory_save(:'b',:'cb','format','preferensi dari arsip',null)->>'status'='invalid');

-- Kuota setara untuk semua role
select test.check('jatah default sama untuk semua role: 10.000 token', (select bool_and((public.creative_ai_state(p.id)->>'token_limit')::int=10000) from public.profiles p where p.id in (:'a',:'leader',:'spv')));
select test.check('anggaran default $5', (public.creative_ai_state(:'a')->>'budget')::numeric=5);
select gen_random_uuid() as r1 \gset
select public.creative_ai_reserve(:'a',:'r1',:'ca','gpt-5.4-mini-2026-03-17','chat') as j \gset
select test.check('reservasi berhasil', :'j'::jsonb->>'status'='reserved' and (:'j'::jsonb->>'grant_tokens')::int=8000);
select :'j'::jsonb->>'id' as e1 \gset
select test.check('request id sama ditolak', public.creative_ai_reserve(:'a',:'r1',:'ca','gpt-5.4-mini-2026-03-17','chat')->>'status'='duplicate');
select test.check('satu generation bersamaan per user', public.creative_ai_reserve(:'a',gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','chat')->>'status'='in_progress');
select test.check('percakapan user lain ditolak', public.creative_ai_reserve(:'b',gen_random_uuid(),:'ca','gpt-5.4-mini-2026-03-17','chat')->>'status'='forbidden');
select test.check('model tak diizinkan ditolak', public.creative_ai_reserve(:'b',gen_random_uuid(),null,'gpt-mahal','chat')->>'status'='model_unavailable');
reset role; select test.login('Mario'); set local role authenticated;
select test.check('user tidak dapat memalsukan rekonsiliasi lewat ai_finish', test.fails(format('select public.ai_finish(%L,true,null,0,0,0,null)',:'e1')));
select test.check('user tidak melihat biaya di ledger', not exists(select 1 from public.ai_usage_events where feature='creative_ai'));
select test.check('kuota user tanpa biaya/token', not (public.creative_ai_quota() ?| array['spent','budget','tokens','token_limit','chats']) and (public.creative_ai_quota()->>'remaining_pct')::int=20 and jsonb_array_length(public.creative_ai_quota()->'history')=7);
reset role; set local role service_role;
select test.check('rekonsiliasi memakai pemakaian aktual', public.creative_ai_finish(:'e1',true,null,'[{"model":"gpt-5.4-mini-2026-03-17","input":2000,"cached":1000,"output":500},{"model":"gpt-5.4-nano","input":1000,"cached":0,"output":100}]',900));
select test.check('biaya sesuai tarif tersimpan', (select actual_usd=round((1000*0.75+1000*0.075+500*4.5+1000*0.2+100*1.25)/1000000,6) and estimated_usd=actual_usd and input_tokens=3000 and output_tokens=600 and api_calls=2 from public.ai_usage_events where id=:'e1'));
-- gagal tanpa pemakaian tidak memotong kuota; gagal dengan pemakaian tetap dihitung
select public.creative_ai_reserve(:'a',gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','chat')->>'id' as e2 \gset
select public.creative_ai_finish(:'e2',false,'rate_limit','[]',10) as ok \gset
select test.check('gagal tanpa pemakaian tidak dihitung chat', (public.creative_ai_state(:'a')->>'chats')::int=1);
select public.creative_ai_reserve(:'a',gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','regenerate')->>'id' as e3 \gset
select public.creative_ai_finish(:'e3',false,'cancelled','[{"model":"gpt-5.4-mini-2026-03-17","input":900,"cached":0,"output":50,"estimated":true}]',10) as ok \gset
select test.check('dibatalkan dengan pemakaian tetap dihitung', (public.creative_ai_state(:'a')->>'chats')::int=2 and (public.creative_ai_state(:'a')->>'tokens')::int=4550);
insert into public.ai_creative_user_limits(user_id,daily_token_limit) values (:'a',20000);
-- reservasi yatim: biaya tetap dihitung, user tidak terkunci
select public.creative_ai_reserve(:'a',gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','chat')->>'id' as e4 \gset
update public.ai_usage_events set created_at=now()-interval '5 minutes' where id=:'e4';
select public.creative_ai_reserve(:'a',gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','chat') as j \gset
select test.check('reservasi yatim ditutup dengan token tetap dihitung', :'j'::jsonb->>'status'='reserved' and (select error_code='stale' and estimated_usd>0 from public.ai_usage_events where id=:'e4') and (public.creative_ai_state(:'a')->>'tokens')::int>=10000);
select public.creative_ai_finish((:'j'::jsonb->>'id')::uuid,true,null,'[{"model":"gpt-5.4-mini-2026-03-17","input":1,"cached":0,"output":1}]',10) as ok \gset
delete from public.ai_creative_user_limits where user_id=:'a';
select test.check('batas token harian menghentikan generation', public.creative_ai_reserve(:'a',gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','chat')->>'status'='daily_token');
-- reset harian 00.00 WIB
select test.check('batas hari mengikuti WIB', public.creative_ai_day('2026-12-15 16:59:59+00')='2026-12-15' and public.creative_ai_day('2026-12-15 17:00:00+00')='2026-12-16');
select test.check('batas bulan mengikuti WIB', public.creative_ai_month('2026-12-31 16:59:59+00')='2026-12-01' and public.creative_ai_month('2026-12-31 17:00:00+00')='2027-01-01');
update public.ai_usage_events set day_wib=day_wib-1, created_at=created_at-interval '1 day' where user_id=:'a' and feature='creative_ai';
select test.check('hari baru: kuota kembali penuh tanpa akumulasi', (public.creative_ai_state(:'a')->>'tokens')::int=0);
-- batas chat & kuota khusus
insert into public.ai_creative_user_limits(user_id,daily_token_limit) values (:'b',100);
select public.creative_ai_reserve(:'b',gen_random_uuid(),null,'gpt-5.4-nano','chat') as j \gset
select test.check('pertanyaan terakhir boleh selesai, paling banyak 4.000 token', (:'j'::jsonb->>'grant_tokens')::int=4000);
select :'j'::jsonb->>'id' as e5 \gset
select public.creative_ai_finish(:'e5',true,null,'[{"model":"gpt-5.4-nano","input":100,"cached":0,"output":10}]',5) as ok \gset
select test.check('kuota khusus per user berlaku', public.creative_ai_reserve(:'b',gen_random_uuid(),null,'gpt-5.4-nano','chat')->>'status'='daily_token' and public.creative_ai_reserve(:'leader',gen_random_uuid(),null,'gpt-5.4-nano','chat')->>'status'='reserved');
-- anggaran bersama, peringatan, reset bulanan
reset role; update public.ai_settings set monthly_budget_usd=0.20 where feature='creative_ai'; set local role service_role;
insert into public.ai_usage_events(feature,user_id,role,scope_key,request_hash,model,status,estimated_usd,month_start,day_wib,request_id,counts_quota)
 values ('creative_ai',:'b','member','user:x',repeat('a',64),'gpt-5.4-mini-2026-03-17','success',0.15,public.creative_ai_month(),public.creative_ai_day()-1,gen_random_uuid(),true);
update public.ai_usage_events set estimated_usd=0.199 where feature='creative_ai' and request_hash=repeat('a',64);
select test.check('anggaran habis memblokir', public.creative_ai_reserve(:'spv',gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','chat')->>'status'='budget');
reset role;
select test.check('peringatan anggaran terkirim sekali ke SPV saja', (select count(*) from public.notifications where kind='ai_budget' and user_id=:'spv')=1 and not exists(select 1 from public.notifications where kind='ai_budget' and user_id<>:'spv'));
update public.ai_settings set monthly_budget_usd=null where feature='creative_ai'; set local role service_role;
select test.check('anggaran kosong = berhenti, bukan tanpa batas', public.creative_ai_reserve(:'spv',gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','chat')->>'status'='budget');
reset role; update public.ai_settings set monthly_budget_usd=0.20 where feature='creative_ai'; set local role service_role;
update public.ai_usage_events set month_start=(month_start-interval '1 month')::date where feature='creative_ai';
select test.check('bulan baru: anggaran kembali penuh', public.creative_ai_reserve(:'spv',gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','chat')->>'status'='reserved');
reset role;

-- Pengaturan SPV
select test.login('Bayu'); set local role authenticated;
select public.creative_ai_settings_update('{"enabled":false,"monthly_budget_usd":7,"hourly_chat_limit":25,"daily_token_limit":70000,"max_input_chars":4000,"max_output_tokens":900,"max_request_tokens":12000,"main_model":"gpt-5.4-mini-2026-03-17","light_model":"gpt-5.4-nano"}');
select test.check('model aktif tidak dapat dimatikan', test.fails('select public.creative_ai_model_set(''gpt-5.4-nano'',false)'));
reset role; set local role service_role;
select test.check('jeda global menghentikan semua', public.creative_ai_reserve(:'leader',gen_random_uuid(),null,'gpt-5.4-nano','chat')->>'status' in ('paused','in_progress') and (public.creative_ai_state(:'a')->>'token_limit')::int=70000);
reset role;

-- Akun QA-only dan anon tanpa akses; hapus percakapan membersihkan turunan
update public.profiles set qa_only=true,team_id=null,fills_daily=false where id=:'b';
select test.login('Reni'); set local role authenticated;
select test.check('akun QA-only tanpa akses', not exists(select 1 from public.ai_conversations) and public.creative_ai_quota() is null);
reset role; set local role anon;
select test.check('anon tanpa akses', test.fails('select 1 from public.ai_conversations') and test.fails('select public.creative_ai_quota()'));
reset role; select test.login('Mario'); set local role authenticated;
delete from public.ai_conversations where id=:'ca';
reset role;
select test.check('hapus percakapan menghapus pesan & ringkasan, ledger tetap ada', not exists(select 1 from public.ai_messages where conversation_id=:'ca') and exists(select 1 from public.ai_usage_events where id=:'e1' and conversation_id is null));
select name as "GAGAL" from test.results where n>:n0 and not ok;
select count(*) filter (where ok) as lulus, count(*) as total from test.results where n>:n0;
select set_config('test.n0',:'n0',true);
do $$ begin if exists(select 1 from test.results where n>current_setting('test.n0')::int and not ok) then raise exception 'Uji Creative AI gagal'; end if; end $$;
rollback;
