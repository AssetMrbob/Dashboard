"use client";

import { Zap, Target, Calendar, ExternalLink } from "lucide-react";
import type { ContentItem } from "@/lib/content";
import type { ContentMetrics } from "@/lib/types";
import type { Konten } from "@/lib/performa";
import { TARGET_ER } from "@/lib/performa";
import type { PostInfo } from "@/lib/social-posts";
import { ContentThumb, ContentSourceLink, type BarisKonten } from "./content-list";

const fmt=(v:number|null|undefined,d=0)=>v==null||!Number.isFinite(v)?"—":new Intl.NumberFormat("id-ID",{maximumFractionDigits:d}).format(v);
const pct=(v:number|null|undefined)=>v==null||!Number.isFinite(v)?"—":fmt(v,2)+"%";
const when=(v:string|null|undefined)=>{if(!v)return "—";const t=new Date(v);return Number.isFinite(t.getTime())?new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Jakarta",hourCycle:"h23"}).format(t)+" WIB":"—";};
const ratio=(a:number,b:number)=>b>0?a/b*100:null;
const sum=(m:{likes:number;comments:number;shares:number;saves:number})=>m.likes+m.comments+m.shares+m.saves;
const median=(values:number[])=>{const s=values.filter(Number.isFinite).sort((a,b)=>a-b);return s.length?(s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2:null;};
const mean=(values:number[])=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
type Compare={label:string;value:number|null;baseline:number|null;unit?:"%"|" dtk";lowerBetter?:boolean};
function MetricStrip({data}:{data:{label:string;value:string;good?:boolean}[]}) {
  return <div className="grid grid-cols-2 gap-y-3 sm:grid-cols-4 lg:grid-cols-4">{data.map(d=><div key={d.label} className="min-w-0 border-l border-[var(--s3-border)] px-2 text-center first:border-l-0"><span className="block text-[11px] text-[var(--s3-muted)]">{d.label}</span><strong className="s3-tnum block break-words text-[20px] font-semibold leading-tight" style={{color:d.good===undefined?"var(--s3-text)":d.good?"var(--s3-ok)":"var(--s3-warn)"}}>{d.value}</strong></div>)}</div>;
}
function Comparison({row}:{row:Compare}){
  const display=(v:number|null)=>v==null?"—":row.unit==="%"?pct(v):fmt(v,row.unit?1:0)+(row.unit??"");
  const max=Math.max(1,row.value??0,row.baseline??0);
  const diff=row.value!=null&&row.baseline!=null&&row.baseline>0?(row.value/row.baseline-1)*100:null;
  const good=diff===null?undefined:row.lowerBetter?diff<=0:diff>=0;
  return <div className="space-y-1.5"><div className="flex items-center justify-between gap-2"><span className="text-[12px] font-semibold">{row.label}</span>{diff!==null&&<span className="s3-tnum text-[11px] font-medium" style={{color:good?"var(--s3-ok)":"var(--s3-warn)"}}>{diff>0?"+":""}{fmt(diff,1)}% vs pembanding</span>}</div>{[{label:"Konten ini",v:row.value,c:"var(--s3-brand)"},{label:"Rata-rata",v:row.baseline,c:"var(--s3-social-purple, #9B82EF)"}].map(m=><div key={m.label} className="grid grid-cols-[66px_minmax(0,1fr)_auto] items-center gap-2 text-[11px]"><span className="text-[var(--s3-muted)]">{m.label}</span><div className="h-2 rounded-full bg-[var(--s3-nested)]">{m.v!==null&&<div className="h-full rounded-full" style={{background:m.c,width:Math.max(0,m.v)/max*100+"%"}}/>}</div><strong className="s3-tnum min-w-[45px] text-right">{display(m.v)}</strong></div>)}</div>;
}
export function ContentDetail({row,item,metric,info,peers,ig,period}:{row:BarisKonten;item?:ContentItem;metric?:ContentMetrics;info?:PostInfo;peers:Konten[];ig:boolean;period:string}){
  const m=row.m;
  const family=(f:string)=>ig&&(f==="grafis"||f==="carousel")?"grafis":f;
  // Compare with other measured KPI posts of the same platform and format; exclude selected post itself.
  const cohort=peers.filter(k=>k.id!==row.id&&family(k.format)===family(row.format));
  const n=cohort.length;
  const av=(get:(k:Konten)=>number)=>mean(cohort.map(get).filter(Number.isFinite));
  const avgViews=av(k=>k.views), avgEr=av(k=>k.er), avgLikes=av(k=>k.likes), avgShares=av(k=>k.shares);
  const medViews=median(cohort.map(k=>k.views));
  const viewMultiple=m&&avgViews&&avgViews>0?m.views/avgViews:null;
  const viewRank=m&&!row.dikecualikan&&m.views>0?1+cohort.filter(k=>k.views>m.views).length:null;
  const erRank=m&&!row.dikecualikan&&m.views>0?1+cohort.filter(k=>k.er>m.er).length:null;
  const base=m?(m.reach>0?m.reach:m.views):0;
  const baseLabel=m&&m.reach>0?"reach":"views";
  const interaction=m?sum(m):null;
  const shareRate=m?ratio(m.shares,base):null;
  const saveRate=m&&ig?ratio(m.saves,base):null;
  const video=row.format==="reels_video";
  const watch=video?(info?.watchSeconds??(m&&m.watch>0?m.watch:null)):null;
  const skip=video?(info?.skipRate??null):null;
  const hook=video&&m&&m.hook>0?m.hook:null;
  const peerWatch=mean(cohort.flatMap(k=>k.watchSeconds!=null?[k.watchSeconds]:[]));
  const peerSkip=mean(cohort.flatMap(k=>k.skipRate!=null?[k.skipRate]:[]));
  const erPass=!!m&&m.er>=TARGET_ER;
  const summary=!m?"Metrik konten belum tersedia sehingga performa dan rekomendasi belum dapat dinilai.":m.views<=0?"Belum ada views positif yang tercatat. Perbandingan distribusi dan rasio belum dapat diinterpretasikan.":`${viewMultiple!==null?`Views mencapai ${fmt(viewMultiple,1)}× rata-rata ${n} konten pembanding sejenis.`:`Konten mencapai ${fmt(m.views)} views; pembanding sejenis belum cukup.`} ER ${pct(m.er)} ${erPass?"memenuhi":"belum memenuhi"} target ${TARGET_ER}%. ${viewMultiple!==null&&n>=2?(viewMultiple>=1&&erPass?"Distribusi dan interaksi sama-sama kuat; konten layak dijadikan kandidat eksperimen sekuel.":viewMultiple>=1?"Distribusi relatif kuat, tetapi interaksi belum mengikuti; prioritaskan relevansi pesan dan CTA.":erPass?"Interaksi relatif kuat meski distribusi rendah; uji variasi hook, cover dan jadwal tanpa mengubah pesan.":"Distribusi dan ER belum kuat; uji pembuka serta relevansi manfaat sebelum menambah volume."):"Gunakan target ER dan kumpulkan sampel sejenis sebelum mengubah strategi."}${skip!==null&&peerSkip!==null?` Skip awal ${pct(skip)}, dibanding rata-rata ${pct(peerSkip)}.`:""}`;
  const actions:string[]=[];
  if(m&&m.views>0){if(n>=2&&viewMultiple!==null&&viewMultiple>=1&&erPass)actions.push("Buat satu sekuel dengan angle lanjutan dan satu variasi pembuka; gunakan pesan utama yang sama.");
    else if(n>=2&&viewMultiple!==null&&viewMultiple<1&&erPass)actions.push("Uji dua variasi cover atau hook pada pesan yang sama; bandingkan views dan pertahankan ER.");
    else if(!erPass)actions.push("Tulis ulang pembuka agar manfaat atau pertanyaan utama langsung terlihat; uji satu CTA yang relevan untuk komentar, share, atau save.");
    else actions.push("Uji ulang topik dengan satu variabel berbeda dan jadikan hasil ini baseline.");
    if(skip!==null&&peerSkip!==null&&skip>peerSkip)actions.push("Uji versi yang menampilkan respons talent atau manfaat pada tiga detik pertama; targetkan skip awal di bawah nilai asal.");
    if(avgShares!==null&&m.shares<avgShares)actions.push("Uji konten praktis yang layak dibagikan, misalnya contoh penggunaan atau checklist; ukur share per 1.000 "+baseLabel+".");
    if(row.dikecualikan)actions.push("Pisahkan hasil ini dari penilaian KPI; pertahankan hanya sebagai bahan evaluasi publikasi.");
  }
  const compare:Compare[]=m&&n?[{label:"Views",value:m.views,baseline:avgViews},{label:"Engagement rate",value:m.er,baseline:avgEr,unit:"%"},{label:"Likes",value:m.likes,baseline:avgLikes},{label:"Share",value:m.shares,baseline:avgShares},...(watch!==null&&peerWatch!==null?[{label:"Waktu tonton rata-rata",value:watch,baseline:peerWatch,unit:" dtk" as const}]:[]),...(skip!==null&&peerSkip!==null?[{label:"Skip < 3 detik",value:skip,baseline:peerSkip,unit:"%" as const,lowerBetter:true}]:[])]:[];
  const allMetrics=m?[{label:"Views",value:fmt(m.views)},{label:ig?"Reach":"Reach (jika tersedia)",value:m.reach>0?fmt(m.reach):"—"},{label:"Engagement rate",value:pct(m.er),good:erPass},{label:"Interaksi",value:fmt(interaction)},{label:"Likes",value:fmt(m.likes)},{label:"Komentar",value:fmt(m.comments)},{label:"Share",value:fmt(m.shares)},...(ig?[{label:"Save",value:fmt(m.saves)}]:[{label:"Likes / 1.000 views",value:m.views>0?fmt(m.likes/m.views*1000,1):"—"}])]:[];
  const parts=m?[{label:"Likes",value:m.likes,color:"var(--s3-brand)"},{label:"Komentar",value:m.comments,color:"var(--s3-social-purple, #9B82EF)"},{label:"Share",value:m.shares,color:"var(--s3-ok)"},...(ig?[{label:"Save",value:m.saves,color:"var(--s3-warn)"}]:[])]:[];
  const meta=[["Platform",ig?"Instagram":"TikTok"],["Format",row.formatLabel],["Tanggal & jam publikasi",when(row.publishAt)],["PIC",row.pic||"—"],["Pillar",item?.pillar||row.pillar||"—"],["Talent",item?.talent||row.talent||"—"],["Status publikasi",row.publicationStatus||item?.content_status||"—"],["Sumber metrik",m?.sumber==="api"?"Sinkronisasi API":m?.sumber==="manual"?"Input manual":m?.sumber||"—"],["Metrik diperbarui",when(metric?.fetched_at||metric?.updated_at)],["Status KPI",row.dikecualikan?"Dikecualikan":m&&m.views>0?"Masuk perhitungan":"Belum terukur"],["Alasan pengecualian",info?.alasan||"—"],["Viral",m?m.viral?"Ya":"Tidak ditandai":"—"]];
  return <div className="space-y-4">
    <div className="flex min-w-0 items-start gap-3"><ContentThumb src={row.thumb} fallbackSrc={row.fallbackThumb} title={row.title} reels={video} large/><div className="min-w-0 flex-1 space-y-1.5"><h3 className="break-words text-[17px] font-bold leading-snug sm:text-[20px]">{row.title}</h3><p className="text-[12px] text-[var(--s3-muted)]">{row.formatLabel} · {when(row.publishAt)} · {row.pic??"PIC belum ada"}</p><div className="flex flex-wrap items-center gap-2"><ContentSourceLink url={row.url}/><span className="text-[11px] font-semibold" style={{color:row.dikecualikan?"var(--s3-warn)":"var(--s3-muted)"}}>{row.dikecualikan?"Di luar KPI":"Kohort periode "+period}</span></div></div></div>
    {m?<div className="rounded-xl bg-[var(--s3-nested)] px-2 py-3"><MetricStrip data={allMetrics}/></div>:<p className="rounded-xl bg-[var(--s3-nested)] p-3 text-sm text-[var(--s3-muted)]">Belum ada metrik tersimpan.</p>}
    <div className="rounded-xl bg-[var(--s3-nested)] p-3"><div className="flex items-center gap-2"><Zap className="size-4 text-[var(--s3-action-text)]"/><h3 className="text-[15px] font-bold">Insight performa konten</h3></div><p className="mt-1.5 text-[13px] leading-relaxed">{summary}</p><p className="mt-1 text-[11px] text-[var(--s3-muted)]">Analisis deterministik dari data tersimpan, tanpa API AI dan tanpa menonton media.</p></div>
    {m&&<div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:gap-0">
      <section className="min-w-0 space-y-3 md:pr-5"><h3 className="text-[16px] font-bold">Benchmark performa</h3><p className="text-[11px] text-[var(--s3-muted)]">{n} konten KPI sejenis lain pada periode ini · umur publikasi dapat berbeda.</p>{n>0?<><MetricStrip data={[{label:"Ranking views",value:viewRank===null?"—":viewRank+"/"+(n+1)},{label:"Ranking ER",value:erRank===null?"—":erRank+"/"+(n+1)},{label:"Median views",value:fmt(medViews)},{label:"Target ER",value:pct(TARGET_ER)}]}/>{compare.map(c=><Comparison key={c.label} row={c}/>)}</>:<p className="text-[12px] text-[var(--s3-muted)]">Belum ada pembanding sejenis. Ranking dan rata-rata tidak dibuat-buat.</p>}</section>
      <section className="min-w-0 space-y-3 border-t border-[var(--s3-border)] pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0"><h3 className="text-[16px] font-bold">Kualitas interaksi</h3>{interaction!==null&&interaction>0&&<div className="flex h-3 overflow-hidden rounded-md">{parts.map(p=><div key={p.label} title={p.label+" "+fmt(p.value)} style={{background:p.color,width:p.value/interaction*100+"%"}}/>)}</div>}{parts.map(p=><div key={p.label} className="flex items-center gap-2 text-[12px]"><span className="size-2 rounded-sm" style={{background:p.color}}/><span className="flex-1 text-[var(--s3-muted)]">{p.label}</span><strong className="s3-tnum">{fmt(p.value)}</strong><span className="s3-tnum w-12 text-right text-[var(--s3-muted)]">{pct(interaction?ratio(p.value,interaction):null)}</span></div>)}<div className="border-t border-[var(--s3-border)] pt-2"><MetricStrip data={[{label:"Share / 1k "+baseLabel,value:shareRate===null?"—":fmt(shareRate*10,1)},...(ig?[{label:"Save / 1k "+baseLabel,value:saveRate===null?"—":fmt(saveRate*10,1)}]:[]),...(ig?[{label:"Views / Reach",value:m.reach>0?fmt(m.views/m.reach,2)+"×":"—"}]:[])]}/></div>{video&&<div className="space-y-2 border-t border-[var(--s3-border)] pt-3"><h4 className="text-[14px] font-semibold">Retensi video</h4><MetricStrip data={[{label:"Waktu tonton",value:watch===null?"—":fmt(watch,1)+" dtk"},{label:"Skip < 3 detik",value:pct(skip)},{label:"Hook 3 detik",value:pct(hook)}]}/>{watch===null&&skip===null&&hook===null&&<p className="text-[11px] text-[var(--s3-muted)]">Metrik retensi belum tersedia dari sumber.</p>}</div>}<div className="min-w-0 space-y-2 border-t border-[var(--s3-border)] pt-3"><h3 className="text-[16px] font-bold">Rekomendasi strategi</h3>{actions.length?actions.map((a,i)=><div key={i} className="flex items-start gap-2 text-[13px] leading-relaxed"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--s3-brand)]"/><span>{a}</span></div>):<p className="text-[12px] text-[var(--s3-muted)]">Belum ada data untuk rekomendasi berbasis performa.</p>}{actions.length>0&&<div className="flex items-start gap-2 border-t border-[var(--s3-border)] pt-2"><Target className="mt-0.5 size-4 shrink-0 text-[var(--s3-ok)]"/><div><p className="text-[12px] font-semibold text-[var(--s3-ok)]">Indikator keberhasilan</p><p className="text-[12px]">Bandingkan pada umur publikasi sebanding: views minimal setara baseline, ER minimal {TARGET_ER}%{skip!==null?", skip awal lebih rendah":""}.</p></div></div>}</div></section>
    </div>}
    <div className="border-t border-[var(--s3-border)] pt-3"><section className="min-w-0 space-y-2"><h3 className="text-[16px] font-bold">Metadata & sumber</h3><dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3 lg:grid-cols-4">{meta.map(([label,value])=><div key={label} className="min-w-0"><dt className="text-[11px] text-[var(--s3-muted)]">{label}</dt><dd className="break-words text-[12px] font-medium">{value}</dd></div>)}</dl></section></div>
    <p className="border-t border-[var(--s3-border)] pt-2 text-[11px] leading-relaxed text-[var(--s3-muted)]">ER mengikuti metrik tersimpan (reach atau views sesuai sumber). Statistik adalah snapshot kumulatif, bukan tren harian per konten. Ranking berdasarkan views/ER dalam kohort KPI format sejenis; konten di luar KPI tidak diberi ranking. Data kosong ditampilkan sebagai —. Tidak ada kesimpulan sebab-akibat atau penilaian visual yang dibuat tanpa melihat konten.</p>
  </div>;
}
