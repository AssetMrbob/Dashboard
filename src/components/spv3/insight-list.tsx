"use client";

import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { Zap, ChevronRight, Target, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export type InsightEntry={title:string;summary:string;context:string;finding:string;action:string;actions?:string[];success?:string;limits?:string;post?:{id:string;title:string;thumb?:string|null;format?:string;url?:string|null;fallbackThumb?:string|null};comparison?:{label:string;value:number;display:string}[];comparisonLabel?:string;strategy?:{label:string;from:number;to:number}[];metrics?:{label:string;value:string;status?:"positif"|"perhatian"|"netral"}[];tone?:"ok"|"warn"|"bad"|"brand"};
/** Narrative on page, compact analytical tabs with no nested card borders in the dialog. */
export function InsightList({items,period,narrative,title="Insight Performa",dialogClassName,renderPost,showExperiment=true,className,deepInsightPreview=false}:{items:InsightEntry[];period?:string;narrative:string;title?:string;dialogClassName?:string;renderPost?:(post:NonNullable<InsightEntry["post"]>)=>ReactNode;showExperiment?:boolean;className?:string;deepInsightPreview?:boolean}) {
  const [open,setOpen]=useState(false);
  const [deepMode,setDeepMode]=useState(false);
  const [selected,setSelected]=useState(0);
  const item=items[Math.min(selected,Math.max(0,items.length-1))];
  const colors=["var(--s3-brand)","var(--s3-social-purple, #9B82EF)","var(--s3-ok)","var(--s3-warn)","var(--s3-muted)"];
  const comparison=(item?.comparison??[]).filter(m=>Number.isFinite(m.value));
  const max=Math.max(1,...comparison.map(m=>Math.max(0,m.value)));
  const metrics=(item?.metrics??[]).filter(m=>!comparison.some(c=>c.label===m.label&&(m.value===c.display||m.value===c.display+" / konten")));
  const actions=item?.actions?.length?item.actions:item?[item.action]:[];
  return <>
    <Card className={clsx("min-w-0 space-y-2.5 p-3 sm:p-4",className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><Zap className="size-5 shrink-0 text-[var(--s3-action-text)]"/><h3 className="text-[16px] font-bold">Insight</h3></div>
        <Button type="button" variant="ghost" size="sm" onClick={()=>{setDeepMode(false);setSelected(0);setOpen(true);}} disabled={!items.length}>Detail analisis <ChevronRight className="size-4 shrink-0"/></Button>
      </div>
      <p className="text-[13px] leading-relaxed text-[var(--s3-text)] sm:text-[14px]">{narrative}</p>
      {deepInsightPreview&&<div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--s3-border)] pt-2"><span className="text-[11px] text-[var(--s3-muted)]">Smart Insight · Data dan aturan</span><Button size="sm" type="button" disabled={!items.length} onClick={()=>{setDeepMode(true);setSelected(0);setOpen(true);}}><Sparkles className="size-4"/>Deep Insight</Button></div>}
    </Card>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent open={open} title={deepMode?"Deep Insight — Simulasi":title} description={period??"Analisis periode terpilih"} size="xl" className={dialogClassName}>
        {item&&<div className="min-w-0 space-y-4">
          {deepMode&&<p role="status" className="rounded-xl bg-[var(--s3-nested)] px-4 py-3 text-[13px] text-[var(--s3-muted)]">Uji tampilan menggunakan insight deterministik dari data periode terpilih. Belum ada analisis AI aktual, panggilan API, atau biaya. Angka dan rekomendasi di bawah tetap berasal dari sistem existing.</p>}
          <div className="rounded-xl bg-[var(--s3-nested)] px-4 py-3">
            <div className="flex items-start gap-2"><Zap className="mt-0.5 size-5 shrink-0 text-[var(--s3-action-text)]"/><div className="min-w-0"><h4 className="text-[15px] font-bold leading-snug">{item.title}</h4><p className="mt-1 text-[13px] leading-relaxed text-[var(--s3-muted)]">{narrative}</p></div></div>
          </div>
          {items.length>1&&<div className="flex min-w-0 gap-1 overflow-x-auto rounded-xl bg-[var(--s3-nested)] p-1" role="group" aria-label="Pilih analisis">{items.map((it,i)=><button key={i} type="button" aria-pressed={selected===i} onClick={()=>setSelected(i)} className={clsx("s3-focus flex min-w-max flex-1 items-center justify-center rounded-lg px-3 py-2.5 text-[13px] font-semibold transition-colors",selected===i?"bg-[var(--s3-soft)] text-[var(--s3-action-text)]":"text-[var(--s3-muted)] hover:text-[var(--s3-text)]")}>{it.context}</button>)}</div>}
          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:gap-0">
            <section className="min-w-0 space-y-3 md:pr-5">
              <h4 className="text-[16px] font-bold">{item.comparisonLabel??(comparison.length?"Perbandingan performa":"Bukti performa")}</h4>
              {item.post&&renderPost?.(item.post)}
              {comparison.length>0&&<div className="space-y-3">{comparison.map((m,i)=><div key={i} className="space-y-1.5"><div className="flex items-baseline justify-between gap-2"><span className="min-w-0 break-words text-[12px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum shrink-0 text-[21px] font-semibold leading-tight" style={{color:colors[i%colors.length]}}>{m.display}</strong></div><div className="h-3 overflow-hidden rounded-md bg-[var(--s3-nested)]"><div className="h-full rounded-md" style={{width:Math.max(0,m.value)/max*100+"%",background:colors[i%colors.length]}}/></div></div>)}</div>}
              {metrics.length>0&&<div className={clsx("grid min-w-0 gap-x-3 gap-y-2",metrics.length===1?"grid-cols-1":"grid-cols-2",comparison.length&&"border-t border-[var(--s3-border)] pt-3")}>{metrics.map(m=><div key={m.label} className="min-w-0"><span className="block text-[11px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum block break-words text-[22px] font-semibold leading-tight" style={{color:m.status==="positif"?"var(--s3-ok)":m.status==="perhatian"?"var(--s3-warn)":"var(--s3-text)"}}>{m.value}</strong></div>)}</div>}
              <p className="text-[13px] leading-relaxed text-[var(--s3-muted)]">{item.finding}</p>
            </section>
            <section className="min-w-0 space-y-3 border-t border-[var(--s3-border)] pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
              <h4 className="text-[16px] font-bold">Rekomendasi strategi</h4>
              {!!item.strategy?.length&&<div className="grid grid-cols-2 gap-2">{item.strategy.map((m,i)=><div key={m.label} className="rounded-xl bg-[var(--s3-nested)] p-3 text-center"><span className="block text-[12px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum block text-[25px] font-semibold leading-tight" style={{color:colors[i%colors.length]}}>{m.from} → {m.to}</strong></div>)}</div>}
              <div className="space-y-2">{actions.map((action,i)=><div key={i} className="flex items-start gap-2.5 text-[13px] leading-relaxed"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--s3-brand)]"/><span>{action}</span></div>)}</div>
              {showExperiment&&<div className="flex items-start gap-2 border-t border-[var(--s3-border)] pt-3"><Target className="mt-0.5 size-4 shrink-0 text-[var(--s3-ok)]"/><div className="min-w-0 space-y-1"><h5 className="text-[12px] font-semibold text-[var(--s3-ok)]">Target eksperimen</h5><p className="text-[13px] leading-snug">{item.success??"Bandingkan hasil dengan baseline pada sampel dan umur publikasi yang sebanding."}</p></div></div>}
            </section>
          </div>
          <p className="border-t border-[var(--s3-border)] pt-3 text-[11px] leading-relaxed text-[var(--s3-muted)]">{item.limits??"Temuan deskriptif; sebab-akibat belum dapat dipastikan hanya dari metrik agregat."} · Analisis berbasis data dan aturan, belum AI aktual.</p>
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
