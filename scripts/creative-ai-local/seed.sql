create or replace function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''), nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
grant usage on schema public, auth to service_role, anon, authenticated; grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role; grant execute on all functions in schema public to service_role;
grant execute on function auth.uid() to service_role;
alter default privileges in schema public grant all on tables to service_role;
update public.profiles set active=true where nickname in ('Amar');
delete from public.social_posts; delete from public.social_daily;
insert into public.social_daily(platform,metric_date,followers,views,reach) select p, d::date, 48000+(d::date-date '2026-10-15')*37, 9000+((d::date-date '2026-10-15')*977%6000), 6100+((d::date-date '2026-10-15')*613%4200) from unnest(array['instagram','tiktok']) p, generate_series(date '2026-10-15',date '2026-12-14','1 day') d;
insert into public.social_posts(post_key,platform,kind,post_url,published_at,caption,views,reach,likes,comments,shares,saves,avg_watch_seconds,skip_rate)
select 'ig:CAI'||i,'instagram',case when i%4=0 then 'feed' else 'reel' end,'https://www.instagram.com/p/CAI'||i||'/', timestamptz '2026-12-14 10:00+07'-(i||' days')::interval,
 (array['Tips ngobrol lancar pakai 3 pola kalimat','Sehari di asrama: rutinitas pagi','Promo Holiday: kelas intensif 2 minggu','Kesalahan grammar yang sering dipakai','Cerita alumni yang kerja di luar negeri'])[1+i%5]||' #'||i, 4200+(i*7919%26000), 3100+(i*5501%18000), 210+(i*97%900), 12+i%30, 20+(i*13%90), 35+(i*17%120), case when i%4=0 then null else 6+(i%9) end, case when i%4=0 then null else 28+(i*7%35) end from generate_series(1,44) i;
do $$ declare u record; i int; begin for u in select id,team_id,nickname,row_number() over(order by nickname) rn from public.profiles where fills_daily and active loop
 for i in 0..6 loop
  begin insert into public.todos(user_id,team_id,date,title,progress,done,done_at,deadline) values
   (u.id,u.team_id,date '2026-12-08'+i,(array['Editing reels tips grammar','Revisi thumbnail promo Holiday','Riset hook konten minggu depan','Susun caption feed alumni'])[1+(i+u.rn)%4],case when (i+u.rn)%3=0 then 60 else 100 end,(i+u.rn)%3<>0,case when (i+u.rn)%3<>0 then (date '2026-12-08'+i)::timestamptz+interval '9 hours' end,case when i%3=0 then date '2026-12-12' end); exception when others then raise notice 'todo %',sqlerrm; end;
 end loop; end loop; end $$;
insert into public.ads_creative_snapshots(period_start,period_end,row_count,rows)
select s.a,s.b,6,(select jsonb_agg(jsonb_build_object('ADVERTISER','RYANT','PRODUK','HOLIDAY','LINK KONTEN','','TIPE IKLAN','Video','KETERANGAN','','STATUS','ACTIVE','FORMAT KONTEN',case when i%2=0 then 'Video' else 'Gambar' end,'CREATOR','Reni','EDITOR','Alin','IMPRESSION',(9000+i*2100)::text,'AVERAGE PLAY TIME','6','THRUPLAYS','400','SPEND','777000','LINK CLICKS',(120+i*31)::text,'LEADS',(s.k+i*i*3)::text,'NAMA IKLAN','Materi Holiday '||chr(64+i),'CAMPAIGN','Holiday Des','REACH','8000','3S VIEWS','3000','CTR %',(0.8+i*0.2)::text,'CPM','99000','HOOK RATE %',(22+i*3)::text,'HOLD RATE %',(9+i)::text,'CPL','55555','PERIODE MULAI',s.a::text,'PERIODE AKHIR',s.b::text)) from generate_series(1,6) i)
from (values (date '2026-11-16',date '2026-11-29',6),(date '2026-11-30',date '2026-12-13',11)) s(a,b,k);
insert into public.kpi_realisasi(indicator_id,user_id,nilai,status) select id,user_id,round(target*(0.35+(('x'||substr(md5(id::text),1,2))::bit(8)::int%70)/100.0),1),'valid' from public.kpi_indicators where period_id='174b225e-1742-4963-9aaa-d1bb92a25624' and source='manual' on conflict do nothing;
-- Migration Smart Project Brief (20261215065435) sudah di production tetapi filenya masih di branch lain.
alter table public.projects add column if not exists technical_outputs jsonb;
