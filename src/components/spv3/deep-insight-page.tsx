"use client";

import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, Sparkles, CircleCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/spv3/page-header";
import type { InsightEntry } from "@/components/spv3/insight-list";
import { prepareDeepFacts, type DeepReply, type DeepResult, type DeepFacts } from "@/lib/deep-insight-contract";

const numberFormat=new Intl.NumberFormat("id-ID",{maximumFractionDigits:1});
function headline(item:InsightEntry){
  const [a,b]=item.comparison??[];
  if(a&&b&&Number.isFinite(a.value)&&Number.isFinite(b.value)&&b.value>0&&a.value>=0){
    if(item.context==="Efisiensi produksi"&&item.comparison?.length===2&&/unggul/.test(item.title))return {value:(a.value>=b.value?"+":"")+numberFormat.format((a.value/b.value-1)*100)+"%",label:"vs format pembanding"};
    if(item.context==="Distribusi konten")return {value:numberFormat.format(a.value/b.value)+"×",label:"Rata-rata views KPI"};
  }
  return null;
}

export function DeepInsightPage({items,period,scope,onBack,request,renderPost,usageHref}:{items:InsightEntry[];period:string;scope:string;onBack:()=>void;request?:(facts:DeepFacts)=>Promise<DeepReply>;renderPost?:(post:NonNullable<InsightEntry["post"]>)=>ReactNode;usageHref?:string}){
  const facts=prepareDeepFacts(items);
  const factsKey=JSON.stringify(facts);
  const [reply,setReply]=useState<{key:string;result:DeepReply}|null>(null);
  const result=reply?.key===factsKey?reply.result:null;
  const [busy,setBusy]=useState(false);
  const running=useRef(false);
  async function run(){
    if(!request||running.current||!facts.length||result?.ok)return;
    running.current=true;setBusy(true);
    try{setReply({key:factsKey,result:await request(facts)});}
    catch{setReply({key:factsKey,result:{ok:false,error:"Analisis gagal. Data dan Smart Insight tetap tersedia."}});}
    finally{running.current=false;setBusy(false);}
  }
  return <div className="min-w-0 space-y-3 pb-3">
    <Button type="button" variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-4"/>Social Media Performance</Button>
    <PageHeader title="Deep Insight" date={period} action={<Button type="button" size="sm" onClick={run} disabled={!request||!facts.length||busy||!!result?.ok}><Sparkles className="size-4"/>{busy?"Menganalisis…":result?.ok?"Analisis tersedia":"Jalankan AI"}</Button>}/>
    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[var(--s3-muted)]"><span>{scope}</span><span role="status" className="flex items-center gap-1">{result?.ok?<><CircleCheck className="size-3.5 text-[var(--s3-ok)]"/>{result.cached?"AI tersedia · dari cache, tanpa biaya":"AI tersedia"}</>:request?busy?"Sedang menganalisis":"Klik Jalankan AI · memakai kuota API":"Smart Insight · AI belum aktif"}{usageHref&&<a href={usageHref} className="s3-focus ml-2 text-[var(--s3-action-text)] underline-offset-2 hover:underline">Penggunaan AI</a>}</span></div>
    {result&&!result.ok&&<p role="status" className="s3-surface px-3 py-2 text-[13px] text-[var(--s3-warn)]">{result.error}</p>}
    {!items.length&&<p className="s3-surface p-4 text-[13px] text-[var(--s3-muted)]">Belum ada data untuk dianalisis.</p>}
    {items.map((item,index)=><Topic key={index+":"+item.context} item={item} ai={result?.ok?result.data.sections.find(s=>s.index===index):undefined} renderPost={renderPost}/>)}
    <details className="px-1 text-[11px] text-[var(--s3-muted)]"><summary className="cursor-pointer">Sumber & batasan analisis</summary><p className="mt-2">{result?.ok?result.model+" · Interpretasi AI berdasarkan metrik agregat yang dikirim dari laporan.":"Smart Insight berdasarkan aturan sistem."} Angka KPI tetap dihitung sistem; AI tidak memverifikasi sumber atau menonton video. Panggilan API hanya saat tombol Jalankan AI ditekan; hasil untuk data, periode, dan akses yang sama memakai cache bersama.</p></details>
  </div>;
}

function Topic({item,ai,renderPost}:{item:InsightEntry;ai?:DeepResult["sections"][number];renderPost?:(post:NonNullable<InsightEntry["post"]>)=>ReactNode}){
  const comparison=(item.comparison??[]).filter(m=>Number.isFinite(m.value));
  const max=Math.max(1,...comparison.map(m=>Math.max(0,m.value)));
  const highlight=headline(item);
  const recommendations=ai?.recommendations??(item.actions?.length?item.actions:[item.action]);
  const colors=["var(--s3-brand)","var(--s3-warn)","var(--s3-muted)"];
  return <details open className="s3-surface group min-w-0 overflow-hidden">
    <summary className="s3-focus flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
      <div className="min-w-0 flex-1"><span className="block text-[12px] text-[var(--s3-muted)]">{item.context}</span><strong className="block text-[15px] font-semibold leading-snug">{item.title}</strong></div><ChevronDown className="size-4 shrink-0 text-[var(--s3-muted)] transition-transform group-open:rotate-180"/>
    </summary>
    <div className="space-y-3 border-t border-[var(--s3-border)] p-3">
      {comparison.length>0?<div className={highlight?"grid min-w-0 grid-cols-1 items-stretch gap-2 md:grid-cols-[minmax(112px,1fr)_minmax(0,9fr)]":"grid min-w-0 grid-cols-1 gap-2"}>
        {highlight&&<div className="s3-nested flex min-w-0 flex-col items-center justify-center gap-1 p-2 text-center"><strong className="s3-tnum text-[clamp(19px,2vw,26px)] font-semibold leading-none text-[var(--s3-action-text)]">{highlight.value}</strong><span className="text-[11px] leading-tight text-[var(--s3-muted)]">{highlight.label}</span></div>}
        <div className="s3-nested min-w-0 space-y-2 p-3" aria-label={item.comparisonLabel??"Perbandingan performa"}>{comparison.map((m,i)=><div key={i} className="space-y-1"><div className="flex flex-wrap items-baseline justify-between gap-2"><span className="text-[12px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum text-[15px] font-semibold" style={{color:colors[i%colors.length]}}>{m.display}</strong></div><div className="h-2 overflow-hidden rounded-full bg-[var(--s3-border)]"><div className="h-full rounded-full" style={{width:Math.max(0,m.value)/max*100+"%",background:colors[i%colors.length]}}/></div></div>)}</div>
      </div>:!!item.metrics?.length&&<div className="s3-nested flex flex-wrap gap-x-6 gap-y-2 p-3">{item.metrics.map(m=><div key={m.label} className="min-w-0"><span className="block text-[11px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum block text-[18px] font-semibold">{m.value}</strong></div>)}</div>}
      {ai&&<p className="text-[13px] leading-relaxed">{ai.interpretation}</p>}
      <div className="s3-nested space-y-2 p-3"><h4 className="flex items-center gap-2 text-[14px] font-semibold">{ai?<Sparkles className="size-4 text-[var(--s3-action-text)]"/>:<Zap className="size-4 text-[var(--s3-action-text)]"/>}{ai?"Rekomendasi AI":"Rekomendasi sistem"}</h4>{recommendations.map((action,i)=><div key={i} className="flex items-start gap-2 text-[13px] leading-relaxed"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--s3-brand)]"/><span>{action}</span></div>)}</div>
      <details className="group/evidence text-[12px] text-[var(--s3-muted)]"><summary className="s3-focus flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden">Detail data & batasan<ChevronDown className="size-3.5 transition-transform group-open/evidence:rotate-180"/></summary><div className="mt-2 space-y-2">{item.post&&renderPost?.(item.post)}<p>{item.finding}</p>{comparison.length>0&&item.metrics?.map(m=><div key={m.label} className="flex justify-between gap-2"><span>{m.label}</span><strong className="text-[var(--s3-text)]">{m.value}</strong></div>)}{item.limits&&<p>{item.limits}</p>}</div></details>
    </div>
  </details>;
}
