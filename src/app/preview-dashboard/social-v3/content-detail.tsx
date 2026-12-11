"use client";

import { Zap, ChevronDown } from "lucide-react";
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
function MetricStrip({data,primary=false}:{data:{label:string;value:string;good?:boolean}[];primary?:boolean}) {
  const cols=data.length===2?"grid-cols-2":data.length===3?"grid-cols-3":"grid-cols-2 sm:grid-cols-4";
  return <div className={"grid min-w-0 gap-y-2 "+cols}>{data.map(d=><div key={d.label} className="min-w-0 px-2 text-center"><span className="block text-[12px] leading-snug text-[var(--s3-muted)]">{d.label}</span><strong className={"s3-tnum mt-0.5 block break-words font-semibold leading-tight "+(primary?"text-[25px]":"text-[18px]")} style={{color:d.good===undefined?"var(--s3-text)":d.good?"var(--s3-ok)":"var(--s3-warn)"}}>{d.value}</strong></div>)}</div>;
}
const currentColor="var(--s3-brand)";
const averageColor="var(--s3-warn, #F5B754)";
function Comparison({row}:{row:Compare}){
  const display=(v:number|null)=>v==null?"—":row.unit==="%"?pct(v):fmt(v,row.unit?1:0)+(row.unit??"");
  // Relative share of the two values: equal values meet in the center.
  const actual=row.value===null?null:Math.max(0,row.value);
  const average=row.baseline===null?null:Math.max(0,row.baseline);
  const total=actual!==null&&average!==null?actual+average:null;
  const actualShare=total!==null&&total>0&&actual!==null?actual/total*100:null;
  const diff=row.value!=null&&row.baseline!=null&&row.baseline>0?(row.value/row.baseline-1)*100:null;
  const good=diff===null?undefined:row.lowerBetter?diff<=0:diff>=0;
  return <div className="space-y-1.5 border-t border-[var(--s3-border)] py-2 first:border-t-0">
    <div className="flex min-w-0 items-baseline justify-between gap-2"><span className="text-[13px] font-semibold">{row.label}</span><span className="s3-tnum shrink-0 text-[12px] font-semibold" style={{color:good===undefined?"var(--s3-muted)":good?"var(--s3-ok)":"var(--s3-bad)"}}>{diff===null?"—":(diff>0?"+":"")+fmt(diff,1)+"%"}</span></div>
    <div className="flex items-center justify-between gap-2"><strong className="s3-tnum text-[16px] font-semibold" style={{color:currentColor}}>{display(row.value)}</strong><strong className="s3-tnum text-[16px] font-semibold" style={{color:averageColor}}>{display(row.baseline)}</strong></div>
    <div className="relative flex h-2.5 overflow-hidden rounded-full bg-[var(--s3-nested)]" role="img" aria-label={"Konten ini "+display(row.value)+", rata-rata "+display(row.baseline)} title={actualShare===null?"Pembanding tidak tersedia atau keduanya nol":"Konten ini "+fmt(actualShare,1)+"% · Rata-rata "+fmt(100-actualShare,1)+"% dari jumlah kedua nilai"}>{actualShare!==null&&<><span className="h-full shrink-0" style={{width:actualShare+"%",background:currentColor}}/><span className="h-full flex-1" style={{background:averageColor}}/><span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[var(--s3-text)] opacity-40"/></>}</div>
  </div>;
}
function InteractionDonut({parts,total}:{parts:{label:string;value:number;color:string}[];total:number}){
  const circumference=2*Math.PI*39;
  const lengths=parts.map(p=>total>0?Math.max(0,p.value)/total*circumference:0);
  const segments=parts.map((part,i)=>({ ...part,length:lengths[i],start:lengths.slice(0,i).reduce((sum,length)=>sum+length,0) }));
  return <div className="flex min-w-0 items-center gap-4">
    <svg viewBox="0 0 100 100" className="size-[110px] shrink-0 sm:size-[120px]" role="img" aria-label={fmt(total)+" total interaksi"}><circle cx="50" cy="50" r="39" fill="none" stroke="var(--s3-nested)" strokeWidth="12"/>{segments.map(p=>{const {length,start}=p;return length>0?<circle key={p.label} cx="50" cy="50" r="39" fill="none" stroke={p.color} strokeWidth="12" strokeDasharray={length+" "+circumference} strokeDashoffset={-start} transform="rotate(-90 50 50)"/>:null;})}<text x="50" y="50" textAnchor="middle" fill="var(--s3-text)" fontSize={fmt(total).length>6?14:19} fontWeight="600">{fmt(total)}</text><text x="50" y="64" textAnchor="middle" fontSize="9" fill="var(--s3-muted)">Interaksi</text></svg>
    <div className="min-w-0 flex-1 space-y-2">{parts.map(p=><div key={p.label} className="flex min-w-0 items-center gap-2 text-[12px]"><span className="size-2 shrink-0 rounded-sm" style={{background:p.color}}/><span className="min-w-0 flex-1 text-[var(--s3-muted)]">{p.label}</span><strong className="s3-tnum shrink-0 text-[14px]">{fmt(p.value)}</strong><span className="s3-tnum min-w-[40px] shrink-0 text-right text-[var(--s3-muted)]">{total>0?pct(ratio(p.value,total)):"—"}</span></div>)}</div>
  </div>;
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
  const viewGap=viewMultiple===null?null:(viewMultiple-1)*100;
  const viewRank=m&&!row.dikecualikan&&m.views>0?1+cohort.filter(k=>k.views>m.views).length:null;
  const erRank=m&&!row.dikecualikan&&m.views>0?1+cohort.filter(k=>k.er>m.er).length:null;
  const base=m?(m.reach>0?m.reach:m.views):0;
  const baseLabel=m&&m.reach>0?"reach":"views";
  const interaction=m?sum(m)+(ig?(row.reposts??0):0):null;
  const shareRate=m?ratio(m.shares,base):null;
  const saveRate=m&&ig?ratio(m.saves,base):null;
  const video=row.format==="reels_video";
  const watch=video?(row.watchSeconds??null):null;
  const skip=video&&ig&&info?.skipRate!=null&&Number.isFinite(info.skipRate)&&info.skipRate>=0&&info.skipRate<=100?info.skipRate:null;
  const hook=video?(row.hookRate??null):null;
  const peerWatch=mean(cohort.flatMap(k=>k.watchSeconds!=null?[k.watchSeconds]:[]));
  const peerSkip=mean(cohort.flatMap(k=>k.skipRate!=null?[k.skipRate]:[]));
  const erPass=!!m&&m.er>=TARGET_ER;
  const summary=!m?"Metrik konten belum tersedia sehingga performa dan rekomendasi belum dapat dinilai.":m.views<=0?"Belum ada views positif yang tercatat. Perbandingan distribusi dan rasio belum dapat diinterpretasikan.":`${viewMultiple!==null?`Views ${fmt(Math.abs(viewGap??0),1)}% ${viewMultiple>=1?"lebih tinggi":"lebih rendah"} dibanding rata-rata ${n} konten sejenis.`:`Konten mencapai ${fmt(m.views)} views; pembanding sejenis belum cukup.`} ER ${pct(m.er)} ${erPass?"memenuhi":"belum memenuhi"} target ${TARGET_ER}%. ${viewMultiple!==null&&n>=2?(viewMultiple>=1&&erPass?"Distribusi dan interaksi sama-sama kuat; konten layak dijadikan kandidat eksperimen sekuel.":viewMultiple>=1?"Distribusi relatif kuat, tetapi interaksi belum mengikuti; prioritaskan relevansi pesan dan CTA.":erPass?"Interaksi relatif kuat meski distribusi rendah; uji variasi hook, cover dan jadwal tanpa mengubah pesan.":"Distribusi dan ER belum kuat; uji pembuka serta relevansi manfaat sebelum menambah volume."):"Gunakan target ER dan kumpulkan sampel sejenis sebelum mengubah strategi."}${skip!==null&&peerSkip!==null?` Skip awal ${pct(skip)}, dibanding rata-rata ${pct(peerSkip)}.`:""}`;
  const actions:{title:string;text:string}[]=[];
  if(m&&m.views>0){if(n>=2&&viewMultiple!==null&&viewMultiple>=1&&erPass)actions.push({title:"Buat sekuel",text:"Buat satu sekuel dengan angle lanjutan dan satu variasi pembuka. Pertahankan pesan utama."});
    else if(n>=2&&viewMultiple!==null&&viewMultiple<1&&erPass)actions.push({title:"Uji distribusi",text:"Uji dua variasi cover atau hook pada pesan yang sama."});
    else if(!erPass)actions.push({title:video?"Perkuat pembuka":"Perkuat cover",text:video?"Tampilkan manfaat atau pertanyaan utama sejak awal. Gunakan CTA yang relevan.":"Tampilkan manfaat utama di slide pertama. Gunakan pertanyaan atau CTA yang mengundang respons."});
    else actions.push({title:"Uji variasi",text:"Uji ulang topik dengan satu variabel berbeda."});
    if(skip!==null&&peerSkip!==null&&skip>peerSkip)actions.push({title:"Perbaiki retensi awal",text:"Tampilkan respons talent atau manfaat utama pada tiga detik pertama."});
    if(avgShares!==null&&m.shares<avgShares)actions.push({title:"Dorong konten yang layak dibagikan",text:"Uji contoh penggunaan, tips praktis, atau checklist yang relevan dengan topik."});
    if(row.dikecualikan)actions.push({title:"Pisahkan dari KPI",text:"Gunakan hasil ini sebagai bahan evaluasi publikasi, bukan penilaian KPI."});
  }
  const compare:Compare[]=m&&n?[{label:"Views",value:m.views,baseline:avgViews},{label:"Engagement rate",value:m.er,baseline:avgEr,unit:"%"},{label:"Likes",value:m.likes,baseline:avgLikes},{label:"Share",value:m.shares,baseline:avgShares},...(watch!==null&&peerWatch!==null?[{label:"Waktu tonton rata-rata",value:watch,baseline:peerWatch,unit:" dtk" as const}]:[]),...(skip!==null&&peerSkip!==null?[{label:"Skip < 3 detik",value:skip,baseline:peerSkip,unit:"%" as const,lowerBetter:true}]:[])]:[];
  const allMetrics=m?[{label:"Views",value:fmt(m.views)},{label:ig?"Reach":"Reach (jika tersedia)",value:m.reach>0?fmt(m.reach):"—"},{label:"Engagement rate",value:pct(m.er),good:erPass},{label:"Interaksi",value:fmt(interaction)},{label:"Likes",value:fmt(m.likes)},{label:"Komentar",value:fmt(m.comments)},{label:"Share",value:fmt(m.shares)},...(ig?[{label:"Save",value:fmt(m.saves)}]:[{label:"Likes / 1.000 views",value:m.views>0?fmt(m.likes/m.views*1000,1):"—"}])]:[];
  const parts=m?[{label:"Likes",value:m.likes,color:"var(--s3-brand)"},{label:"Komentar",value:m.comments,color:"var(--s3-social-purple, #9B82EF)"},{label:"Share",value:m.shares,color:"var(--s3-ok)"},...(ig||m.saves>0?[{label:"Save",value:m.saves,color:"var(--s3-warn)"}]:[]),...(ig&&row.reposts!=null?[{label:"Repost",value:row.reposts,color:"var(--s3-output-3)"}]:[])]:[];
  const meta=[["Platform",ig?"Instagram":"TikTok"],["Format",row.formatLabel],["Tanggal & jam publikasi",when(row.publishAt)],["PIC",row.pic||"—"],["Pillar",item?.pillar||row.pillar||"—"],["Talent",item?.talent||row.talent||"—"],["Status publikasi",row.publicationStatus||item?.content_status||"—"],["Sumber metrik",m?.sumber==="api"?"Sinkronisasi API":m?.sumber==="manual"?"Input manual":m?.sumber||"—"],["Metrik diperbarui",when(metric?.fetched_at||metric?.updated_at)],["Status KPI",row.dikecualikan?"Dikecualikan":m&&m.views>0?"Masuk perhitungan":"Belum terukur"],["Alasan pengecualian",info?.alasan||"—"],["Viral",m?m.viral?"Ya":"Tidak ditandai":"—"]];
  const insightTitle=!m||m.views<=0?"Data belum cukup":viewMultiple===null?"Ringkasan performa":viewMultiple<1&&!erPass?"Performa di bawah rata-rata":viewMultiple>=1&&erPass?"Distribusi dan engagement kuat":viewMultiple<1?"Engagement baik, distribusi perlu ditingkatkan":"Distribusi baik, engagement perlu ditingkatkan";
  return <div className="space-y-4">
    <div className="min-w-0 space-y-3">
      <div className="flex min-w-0 items-center gap-3"><ContentThumb src={row.thumb} fallbackSrc={row.fallbackThumb} title={row.title} reels={video} large/><div className="min-w-0 flex-1 space-y-1"><h3 className="break-words text-[16px] font-bold leading-snug sm:text-[19px]">{row.title}</h3><p className="text-[12px] text-[var(--s3-muted)]">{row.formatLabel} · {when(row.publishAt)}</p><div className="flex flex-wrap items-center gap-2"><ContentSourceLink url={row.url}/>{row.dikecualikan&&<span className="text-[11px] font-semibold text-[var(--s3-warn)]">Di luar KPI</span>}</div></div></div>
      {m?<div className="w-full rounded-xl bg-[var(--s3-nested)] px-2 py-3"><MetricStrip data={allMetrics.slice(0,4)} primary/></div>:<p className="rounded-xl bg-[var(--s3-nested)] p-3 text-sm text-[var(--s3-muted)]">Belum ada metrik tersimpan.</p>}
    </div>
    <div className="rounded-xl bg-[var(--s3-nested)] p-3"><div className="flex items-center gap-2"><Zap className="size-4 shrink-0 text-[var(--s3-action-text)]"/><h3 className="text-[15px] font-bold">{insightTitle}</h3></div><p className="mt-1.5 text-[13px] leading-relaxed">{summary}{m&&m.views>0&&m.comments===0&&m.shares===0?" Belum ada komentar atau share yang tercatat.":""}</p></div>
    {m&&<div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-2 lg:gap-4">
      <section className="min-w-0 space-y-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 sm:p-4">
        <h3 className="text-[16px] font-bold">Benchmark</h3>
        {n>0?<><div className="grid grid-cols-2 gap-2">{[{label:"Ranking Views",rank:viewRank},{label:"Ranking ER",rank:erRank}].map(d=><div key={d.label} className="rounded-xl bg-[var(--s3-nested)] p-2.5 text-center"><span className="text-[12px] text-[var(--s3-muted)]">{d.label}</span><strong className="s3-tnum block text-[24px] font-semibold leading-tight" style={{color:d.rank===null?"var(--s3-text)":d.rank===1?"var(--s3-ok)":d.rank>=(n+1)*.75?"var(--s3-bad)":"var(--s3-text)"}}>{d.rank===null?"—":d.rank+"/"+(n+1)}</strong></div>)}</div>
        <div className="flex flex-wrap items-center gap-3 text-[12px] font-medium"><span className="flex items-center gap-1.5" style={{color:currentColor}}><span className="size-2 rounded-full" style={{background:currentColor}}/>Konten ini</span><span className="flex items-center gap-1.5" style={{color:averageColor}}><span className="size-2 rounded-full" style={{background:averageColor}}/>Rata-rata</span><span className="ml-auto text-[11px] text-[var(--s3-muted)]">Selisih</span></div>
        <div>{compare.map(c=><Comparison key={c.label} row={c}/>)}</div>
        <p className="text-[11px] leading-snug text-[var(--s3-muted)]">{n} konten sejenis sebagai pembanding · Median views {fmt(medViews)} · Target ER {pct(TARGET_ER)}. Bar menunjukkan proporsi relatif kedua nilai; titik tengah berarti setara.</p></>:<p className="text-[12px] text-[var(--s3-muted)]">Belum ada pembanding sejenis. Ranking dan rata-rata belum tersedia.</p>}
      </section>
      <div className="grid min-w-0 gap-3 lg:gap-4">
        <section aria-label="Interaksi" className="min-w-0 space-y-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 sm:p-4">
        <h3 className="text-[16px] font-bold">Interaksi</h3>
        <InteractionDonut parts={parts} total={interaction??0}/>
         <div className="flex items-center justify-between gap-2 border-t border-[var(--s3-border)] pt-2 text-[13px]"><div><span className="font-semibold">Repost</span><span className="block text-[11px] text-[var(--s3-muted)]">{ig?"Meta Graph API · termasuk total interaksi dan ER":"Tidak tersedia dari API TikTok"}</span></div><strong className="s3-tnum text-[16px]">{fmt(row.reposts)}</strong></div>
        <div className="border-t border-[var(--s3-border)] pt-2"><MetricStrip data={[{label:"Share / 1k "+baseLabel,value:shareRate===null?"—":fmt(shareRate*10,1)},...(ig?[{label:"Save / 1k "+baseLabel,value:saveRate===null?"—":fmt(saveRate*10,1)},{label:"Views / Reach",value:m.reach>0?fmt(m.views/m.reach,2)+"×":"—"}]:[{label:"Likes / 1k views",value:m.views>0?fmt(m.likes/m.views*1000,1):"—"}])]}/></div>
        </section>
        {video&&<section aria-label="Retensi video" className="min-w-0 space-y-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 sm:p-4"><h3 className="text-[16px] font-bold">Retensi video</h3><MetricStrip data={[{label:"Hook Retention 3s",value:pct(hook)},{label:"Avg. Watch Time",value:watch===null?"—":fmt(watch,1)+" dtk"},{label:"Retention Rate",value:"—"},...(!ig?[{label:"Completion Rate",value:"—"}]:[])]}/>{skip!==null&&<div className="space-y-1"><div className="flex items-center justify-between gap-2 text-[11px]"><span className="text-[var(--s3-action-text)]">Bertahan {pct(100-skip)}</span><span className="text-[var(--s3-warn)]">Skip {pct(skip)}</span></div><div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--s3-nested)]" role="img" aria-label={"Hook retention "+pct(100-skip)+", skip "+pct(skip)}><span style={{width:(100-skip)+"%",background:"var(--s3-brand)"}}/><span className="flex-1" style={{background:"var(--s3-warn)"}}/></div></div>}<p className="text-[11px] text-[var(--s3-muted)]">Retention Rate perlu durasi video.{!ig?" Completion Rate perlu data tontonan sampai akhir.":""} — berarti data belum tersedia.</p></section>}
        <section aria-label="Rekomendasi strategi" className="min-w-0 space-y-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 sm:p-4"><h3 className="text-[16px] font-bold">Rekomendasi strategi</h3>{actions.length?actions.map((a,i)=><div key={i} className="flex min-w-0 items-start gap-2.5"><span className="s3-tnum grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--s3-soft)] text-[12px] font-semibold text-[var(--s3-action-text)]">{String(i+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><h4 className="text-[13px] font-semibold leading-snug">{a.title}</h4><p className="mt-0.5 text-[12px] leading-relaxed text-[var(--s3-muted)]">{a.text}</p></div></div>):<p className="text-[12px] text-[var(--s3-muted)]">Belum ada data untuk rekomendasi berbasis performa.</p>}</section>
      </div>
    </div>}
    <details className="group border-t border-[var(--s3-border)] pt-1"><summary className="s3-focus flex cursor-pointer list-none items-center justify-between gap-2 rounded-md py-2 text-[13px] font-semibold text-[var(--s3-muted)] [&::-webkit-details-marker]:hidden">Metadata & sumber data <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180"/></summary><dl className="grid grid-cols-2 gap-x-3 gap-y-2 pb-2 sm:grid-cols-3 lg:grid-cols-4">{meta.map(([label,value])=><div key={label} className="min-w-0"><dt className="text-[11px] text-[var(--s3-muted)]">{label}</dt><dd className="break-words text-[12px] font-medium">{value}</dd></div>)}</dl><p className="text-[11px] leading-relaxed text-[var(--s3-muted)]">Periode {period}. ER mengikuti metrik tersimpan. Snapshot kumulatif; umur publikasi dapat berbeda. Ranking menggunakan konten KPI sejenis. Analisis dari data tersimpan, tanpa API AI atau pemeriksaan media. Data kosong ditampilkan sebagai —. Sebab-akibat belum dapat dipastikan.</p></details>
  </div>;
}
