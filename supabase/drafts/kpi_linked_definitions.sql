-- DRAFT, NOT production migration. Apply only after test and approval.
-- Changes target definitions in active/future periods only, aborts if incompatible realizations exist.
begin;
create temporary table phase2_weights_before on commit drop as
select i.user_id,i.period_id,sum(i.weight) as weight
from public.kpi_indicators i join public.periods p on p.id=i.period_id
where p.start_date>='2026-12-08' and p.status::text<>'arsip' group by i.user_id,i.period_id;
do $$
begin
 if exists(select 1 from public.kpi_indicators i join public.periods p on p.id=i.period_id join public.kpi_realisasi r on r.indicator_id=i.id
   where p.start_date>='2026-12-08' and p.status::text<>'arsip' and (i.name~*'er[[:space:]]*(≥|>=)[[:space:]]*4%' and i.unit::text<>'%' or i.name='Engagement rate rata-rata' or (i.name='Video YouTube dealdone' and exists(select 1 from public.kpi_indicators a where a.user_id=i.user_id and a.period_id=i.period_id and a.name='Video iklan dealdone')))) then
   raise exception 'Existing incompatible KPI realizations must be reviewed before unit or indicator migration';
 end if;
end $$;
-- ER actual is the proportion of Instagram posts passing 4%, not average ER.
-- Confirmed Phase 2: 100% for all roles; preserve individual weights.
update public.kpi_indicators i set unit='%',target=100,source='otomatis',rule='Persentase konten IG dengan ER >=4%; sumber analytics, seluruh konten Instagram'
from public.periods p where p.id=i.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip'
and (i.name~*'er[[:space:]]*(≥|>=)[[:space:]]*4%' or i.name='Engagement rate rata-rata');
update public.kpi_indicators i set name='Konten dengan ER ≥4%' from public.periods p
where p.id=i.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip' and i.name='Engagement rate rata-rata';
-- Move the old advertising editor's YouTube weight into advertising, without affecting the YouTube editor.
update public.kpi_indicators a set weight=a.weight+y.weight,target=8
from public.kpi_indicators y,public.periods p
where p.id=a.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip' and a.user_id=y.user_id and a.period_id=y.period_id and a.name='Video iklan dealdone' and y.name='Video YouTube dealdone';
delete from public.kpi_indicators y using public.kpi_indicators a,public.periods p
where p.id=y.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip' and a.user_id=y.user_id and a.period_id=y.period_id and a.name='Video iklan dealdone' and y.name='Video YouTube dealdone';
update public.kpi_indicators a set target=8 from public.periods p where p.id=a.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip' and a.name='Video iklan dealdone';
-- User requested system-derived metrics, retaining required human validation.
update public.kpi_indicators i set source='otomatis' from public.periods p where p.id=i.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip'
and i.name~*'pertumbuhan follower|avg views|penambahan likes tiktok|konten iklan siap upload|naskah konten marketing|event marketing terlaksana|winning content marketing|winning content / winning ads|winning content \(iklan CTR';
update public.kpi_indicators i set name='Winning content iklan fresh tervalidasi',rule='Creative baru produksi tim, ditandai winning oleh Leader; tanggal upload asli dan link unik'
from public.periods p where p.id=i.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip' and i.name='Winning content (iklan CTR >1%)';
update public.kpi_indicators i set rule='Linked KPI: realisasi lead campaign staff Marketing tervalidasi' ,source='otomatis'
from public.periods p,public.profiles u where p.id=i.period_id and u.id=i.user_id and u.role='leader' and p.start_date>='2026-12-08' and p.status::text<>'arsip' and i.name~*'lead campaign';
-- Fallback when prior-year API history is unavailable. Existing YoY calculation overrides this at read time.
update public.kpi_indicators i set target=1100,source='otomatis',rule='Instagram net growth, +10% YoY; fallback 1100 jika riwayat API belum lengkap'
from public.periods p where p.id=i.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip' and i.name~*'pertumbuhan follower' and i.name!~*'tiktok|youtube';
-- Staff winning requires CTR strictly above 1%, as well as the leader mark.
update public.kpi_indicators i set name='Winning content iklan fresh (CTR >1%)',source='otomatis',rule='Fresh periode ini/sebelumnya, CTR >1% dari data iklan, ditandai winning Leader, PIC sesuai'
from public.periods p,public.profiles u where p.id=i.period_id and u.id=i.user_id and u.role='member' and p.start_date>='2026-12-08' and p.status::text<>'arsip' and i.name~*'winning content.*(iklan|ctr)';
-- SPV winning target equals the respective team leader's target.
update public.kpi_indicators i set target=l.target
from public.periods p,public.profiles u,public.kpi_indicators l,public.profiles v
where p.id=i.period_id and u.id=i.user_id and u.role='super_admin' and l.period_id=i.period_id and v.id=l.user_id and v.role='leader' and p.start_date>='2026-12-08' and p.status::text<>'arsip'
and ((i.name='Winning content sosmed' and l.name='Winning content seluruh tim') or (i.name='Winning content marketing (iklan)' and l.name='Winning content / winning ads'));
-- Ajib: existing supported sources; unsupported percentage remains unavailable, not a fake zero.
update public.kpi_indicators i set source='otomatis'
from public.periods p,public.profiles u where p.id=i.period_id and u.id=i.user_id and lower(u.nickname)='ajib' and p.start_date>='2026-12-08' and p.status::text<>'arsip' and i.name~*'video youtube dealdone|video rombongan dealdone|request selesai ontime|winning content.*youtube|penyelesaian project|akurasi revisi';
-- Safety: no missing or extra weight after consolidation.
do $$
begin
 if exists(
   select 1 from phase2_weights_before b full join (
     select i.user_id,i.period_id,sum(i.weight) as weight from public.kpi_indicators i join public.periods p on p.id=i.period_id
     where p.start_date>='2026-12-08' and p.status::text<>'arsip' group by i.user_id,i.period_id
   ) a using(user_id,period_id) where b.weight is distinct from a.weight
 ) then
   raise exception 'Total bobot KPI berubah saat migrasi';
 end if;
end $$;
commit;
