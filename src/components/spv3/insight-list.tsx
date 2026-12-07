"use client";

import { useRef, useState, type ReactNode } from "react";
import { prepareDeepFacts, type DeepFacts, type DeepReply, type DeepResult } from "@/lib/deep-insight-contract";
import clsx from "clsx";
import { Zap, ChevronRight, ChevronDown, Target, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export type InsightEntry={title:string;summary:string;context:string;finding:string;action:string;actions?:string[];success?:string;limits?:string;post?:{id:string;title:string;thumb?:string|null;format?:string;url?:string|null;fallbackThumb?:string|null};comparison?:{label:string;value:number;display:string}[];comparisonLabel?:string;strategy?:{label:string;from:number;to:number}[];metrics?:{label:string;value:string;status?:"positif"|"perhatian"|"netral"}[];tone?:"ok"|"warn"|"bad"|"brand"};
/** Shared narrative and independently expandable analytical sections, using the Daily Report disclosure pattern. */
export function InsightList({items,period,narrative,title="Insight Performa",dialogClassName,renderPost,showExperiment=true,className,deepInsightPreview=false,deepInsightRequest,onDeepInsight}:{items:InsightEntry[];period?:string;narrative:string;title?:string;dialogClassName?:string;renderPost?:(post:NonNullable<InsightEntry["post"]>)=>ReactNode;showExperiment?:boolean;className?:string;deepInsightPreview?:boolean;deepInsightRequest?:(facts:DeepFacts)=>Promise<DeepReply>;onDeepInsight?:()=>void}) {
  const [open,setOpen]=useState(false);
  const [deepMode,setDeepMode]=useState(false);
  const facts=prepareDeepFacts(items);
  const factsKey=JSON.stringify(facts);
  const running=useRef(false);
  const [busy,setBusy]=useState(false);
  const [reply,setReply]=useState<{key:string;result:DeepReply}|null>(null);
  const result=reply?.key===factsKey?reply.result:null;
  const run=async()=>{
    if(!deepInsightRequest||running.current||!facts.length||result?.ok)return;
    running.current=true;setBusy(true);
    try {setReply({key:factsKey,result:await deepInsightRequest(facts)});}
    catch {setReply({key:factsKey,result:{ok:false,error:"Permintaan gagal. Smart Insight tetap tersedia."}});}
    finally {running.current=false;setBusy(false);}
  };
  return <>
    <Card className={clsx("min-w-0 space-y-2 p-3 sm:p-4",className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><Zap className="size-5 shrink-0 text-[var(--s3-action-text)]"/><h3 className="text-[16px] font-bold">Insight</h3></div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="ghost" size="sm" onClick={()=>{setDeepMode(false);setOpen(true);}} disabled={!items.length}>Detail analisis <ChevronRight className="size-4 shrink-0"/></Button>
          {deepInsightPreview&&<Button size="sm" type="button" className="!bg-[var(--s3-output-3)] font-semibold !text-white hover:!bg-[var(--s3-output-4)]" disabled={!items.length} onClick={()=>{if(onDeepInsight){onDeepInsight();return;}setDeepMode(true);setOpen(true);}}><Sparkles className="size-4"/>Deep Insight</Button>}
        </div>
      </div>
      <p className="line-clamp-2 text-[13px] leading-relaxed text-[var(--s3-text)] sm:text-[14px]" title={narrative}>{narrative}</p>
    </Card>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent open={open} title={deepMode?(deepInsightRequest?"Deep Insight":"Deep Insight — Simulasi"):title} description={period??"Analisis periode terpilih"} size="xl" className={dialogClassName}>
        {!!items.length&&<div className="min-w-0 space-y-3">
          {deepMode&&<div className="rounded-xl bg-[var(--s3-nested)] px-4 py-3 text-[13px] text-[var(--s3-muted)] space-y-2">
            {deepInsightRequest?<><div className="flex flex-wrap items-center justify-between gap-2"><span>OpenAI · Uji lokal · Metrik agregat terpilih</span><Button size="sm" disabled={busy||!facts.length||!!result?.ok} onClick={run}><Sparkles className="size-4"/>{busy?"Menganalisis…":result?.ok?"Analisis tersedia":"Jalankan AI"}</Button></div><p>Panggilan berbayar hanya saat tombol ditekan. Tidak mengubah angka KPI.</p>{!facts.length&&<p>Belum ada metrik terukur yang didukung.</p>}{result&&!result.ok&&<p role="status" className="text-[var(--s3-warn)]">{result.error}</p>}{result?.ok&&<p role="status">Analisis AI tersedia di section terkait · {result.model}. Interpretasi berdasarkan metrik laporan, bukan verifikasi ulang sumber data.</p>}</>:<p role="status">Simulasi · Analisis berdasarkan data dan aturan existing, tanpa panggilan API.</p>}
          </div>}
          <div className="rounded-xl bg-[var(--s3-nested)] px-4 py-3">
            <div className="flex items-start gap-2"><Zap className="mt-0.5 size-5 shrink-0 text-[var(--s3-action-text)]"/><div className="min-w-0"><h4 className="text-[15px] font-bold leading-snug">Ringkasan insight</h4><p className="mt-1 text-[13px] leading-relaxed text-[var(--s3-muted)]">{narrative}</p></div></div>
          </div>
          {items.map((item,index)=><InsightSection key={index+":"+item.context} item={item} initiallyOpen={index===0} renderPost={renderPost} showExperiment={showExperiment} ai={deepMode&&result?.ok?result.data.sections.find(s=>s.index===index):undefined}/>)}
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}

/** Each topic is its own surface. Native details supports keyboard interaction
 * and lets multiple topics remain open at once without changing the modal layout. */
function InsightSection({item,initiallyOpen,renderPost,showExperiment,ai}:{item:InsightEntry;initiallyOpen:boolean;renderPost?:(post:NonNullable<InsightEntry["post"]>)=>ReactNode;showExperiment:boolean;ai?:DeepResult["sections"][number]}) {
  const colors=["var(--s3-brand)","var(--s3-social-purple, #9B82EF)","var(--s3-ok)","var(--s3-warn)","var(--s3-muted)"];
  const comparison=(item.comparison??[]).filter(m=>Number.isFinite(m.value));
  const max=Math.max(1,...comparison.map(m=>Math.max(0,m.value)));
  const metrics=(item.metrics??[]).filter(m=>!comparison.some(c=>c.label===m.label&&(m.value===c.display||m.value===c.display+" / konten")));
  const actions=item.actions?.length?item.actions:[item.action];
  return <details open={initiallyOpen} className="s3-surface group min-w-0 overflow-hidden">
    <summary className="s3-focus flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
      <Zap className="size-[18px] shrink-0 text-[var(--s3-action-text)]" aria-hidden/>
      <span className="min-w-0 flex-1"><span className="block text-[12px] font-medium text-[var(--s3-muted)]">{item.context}</span><strong className="block break-words text-[15px] font-semibold leading-snug">{item.title}</strong></span>
      <ChevronDown className="size-4 shrink-0 text-[var(--s3-muted)] transition-transform group-open:rotate-180" aria-hidden/>
    </summary>
    <div className="min-w-0 space-y-3 border-t border-[var(--s3-border)] px-4 py-3">
          <div className="flex min-w-0 flex-col gap-3">
            <section className="min-w-0 space-y-3">
              <h4 className="text-[16px] font-bold">{item.comparisonLabel??(comparison.length?"Perbandingan performa":"Bukti performa")}</h4>
              {item.post&&renderPost?.(item.post)}
              {comparison.length>0&&<div className="space-y-3">{comparison.map((m,i)=><div key={i} className="space-y-1.5"><div className="flex items-baseline justify-between gap-2"><span className="min-w-0 break-words text-[12px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum shrink-0 text-[21px] font-semibold leading-tight" style={{color:colors[i%colors.length]}}>{m.display}</strong></div><div className="h-3 overflow-hidden rounded-md bg-[var(--s3-nested)]"><div className="h-full rounded-md" style={{width:Math.max(0,m.value)/max*100+"%",background:colors[i%colors.length]}}/></div></div>)}</div>}
              {metrics.length>0&&<div className={clsx("flex min-w-0 flex-col gap-2",comparison.length&&"border-t border-[var(--s3-border)] pt-3")}>{metrics.map(m=><div key={m.label} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><span className="min-w-0 break-words text-[12px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum block break-words text-[22px] font-semibold leading-tight" style={{color:m.status==="positif"?"var(--s3-ok)":m.status==="perhatian"?"var(--s3-warn)":"var(--s3-text)"}}>{m.value}</strong></div>)}</div>}
              <p className="text-[13px] leading-relaxed text-[var(--s3-muted)]">{item.finding}</p>
            </section>
            <section className="min-w-0 space-y-3 border-t border-[var(--s3-border)] pt-3">
              <h4 className="text-[16px] font-bold">Rekomendasi strategi</h4>
              {!!item.strategy?.length&&<div className="flex min-w-0 flex-col gap-2">{item.strategy.map((m,i)=><div key={m.label} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-xl bg-[var(--s3-nested)] px-3 py-2"><span className="min-w-0 break-words text-[12px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum block text-[25px] font-semibold leading-tight" style={{color:colors[i%colors.length]}}>{m.from} → {m.to}</strong></div>)}</div>}
              <div className="space-y-2">{actions.map((action,i)=><div key={i} className="flex items-start gap-2.5 text-[13px] leading-relaxed"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--s3-brand)]"/><span>{action}</span></div>)}</div>
              {showExperiment&&<div className="flex items-start gap-2 border-t border-[var(--s3-border)] pt-3"><Target className="mt-0.5 size-4 shrink-0 text-[var(--s3-ok)]"/><div className="min-w-0 space-y-1"><h5 className="text-[12px] font-semibold text-[var(--s3-ok)]">Target eksperimen</h5><p className="text-[13px] leading-snug">{item.success??"Bandingkan hasil dengan baseline pada sampel dan umur publikasi yang sebanding."}</p></div></div>}
            </section>
          </div>
          {ai&&<section className="space-y-3 border-t border-[var(--s3-border)] pt-3"><h4 className="flex items-center gap-2 text-[16px] font-bold"><Sparkles className="size-4 text-[var(--s3-action-text)]"/>Interpretasi AI</h4><p className="text-[13px] leading-relaxed">{ai.interpretation}</p><h4 className="text-[15px] font-semibold">Rekomendasi AI</h4><div className="space-y-2">{ai.recommendations.map((action,i)=><div key={i} className="flex items-start gap-2.5 text-[13px] leading-relaxed"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--s3-brand)]"/><span>{action}</span></div>)}</div></section>}
          <p className="border-t border-[var(--s3-border)] pt-3 text-[11px] leading-relaxed text-[var(--s3-muted)]">{item.limits??"Temuan deskriptif; sebab-akibat belum dapat dipastikan hanya dari metrik agregat."} · Bukti dan rekomendasi sistem berbasis data dan aturan. {ai?"Interpretasi AI ditampilkan terpisah.":"Belum ada interpretasi AI aktual."}</p>
    </div>
  </details>;
}
