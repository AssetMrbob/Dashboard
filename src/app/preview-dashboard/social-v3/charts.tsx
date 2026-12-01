"use client";

import { useId, useState } from "react";
import { Area, Bar, CartesianGrid, ComposedChart, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "motion/react";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { DonutChart } from "@/components/spv3/charts";
import { Button } from "@/components/ui/button";
import { DUR } from "@/components/spv3/motion";
import { angka, ringkas, type Seri, type Potongan } from "@/components/performa/chart";
import { skala } from "@/lib/performa";
export { angka, ringkas, type Seri };

export function GrafikWaktu({ x, judulTitik, seri, target, tinggi=220, dariNol=true, label, tampilTabel=true, tooltipOnly=[], kosong="Belum ada data untuk periode ini." }: {
  x: string[]; judulTitik?: string[]; seri: Seri[]; target?: {nilai:number;label:string;sumbu?:"kiri"|"kanan"}; tinggi?:number; dariNol?:boolean; label:string; tampilTabel?:boolean; tooltipOnly?:string[]; kosong?:string;
}) {
  const id=useId().replace(/:/g,"");
  const reduce=useReducedMotion();
  const [showTable,setShowTable]=useState(false);
  const data=x.map((_,i)=>({idx:i,...Object.fromEntries(seri.map((s,j)=>["s"+j,s.nilai[i]??null]))}));
  const colors=seri.map((s,i)=>{
    const name=s.nama.toLowerCase();
    if(s.putus)return "var(--s3-warn)";
    if(/loss|keluar|dilewati|skip/.test(name))return "var(--s3-bad)";
    if(/net|bersih|^er$|engagement rate|lama tonton/.test(name))return "var(--s3-ok)";
    if(/reach|jangkauan/.test(name))return "var(--s3-social-purple, #9475ef)";
    return ["var(--s3-brand)","var(--s3-social-purple, #9475ef)","var(--s3-ok)","var(--s3-warn)","var(--s3-bad)"][i%5];
  });
  const config:ChartConfig=Object.fromEntries(seri.map((s,i)=>["s"+i,{label:s.nama,color:colors[i]}]));
  const plotted=seri.filter(s=>!tooltipOnly.includes(s.nama));
  const right=plotted.some(s=>s.sumbu==="kanan")||target?.sumbu==="kanan";
  const axis=(side:"kiri"|"kanan")=>{
    const ss=plotted.filter(s=>(s.sumbu??"kiri")===side);
    const vals=ss.flatMap(s=>s.nilai).filter((n):n is number=>n!==null&&Number.isFinite(n));
    if(target&&(target.sumbu??"kiri")===side)vals.push(target.nilai);
    let min=vals.length?Math.min(...vals):0,max=vals.length?Math.max(...vals):1;
    if(side==="kanan"||dariNol||ss.some(s=>s.jenis==="batang")){min=Math.min(0,min);max=Math.max(max,0)*1.08||1;}
    else {const pad=Math.max((max-min)*.2,1);min-=pad;max+=pad;}
    return skala(min,max);
  };
  const left=axis("kiri"),r=axis("kanan");
  const axisFmt=(side:"kiri"|"kanan",n:number)=>!dariNol&&side==="kiri"?angka(n):(/gain|loss|net/i.test(seri.find(s=>(s.sumbu??"kiri")===side)?.nama??"")?ringkas(n):(seri.find(s=>(s.sumbu??"kiri")===side)?.format?.(n)??ringkas(n)));
  if(!x.length||!seri.some(s=>s.nilai.some(v=>v!==null)))return <div className="s3-nested grid min-h-24 place-items-center p-3 text-center text-[12px] text-muted">{kosong}</div>;
  return <div className="min-w-0 space-y-1.5">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
      {seri.map((s,i)=>tooltipOnly.includes(s.nama)?null:<span key={i} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{background:colors[i]}}/>{s.nama}</span>)}
      {target&&<span className="flex items-center gap-1.5"><span className="w-3 border-t border-dashed border-[var(--s3-warn)]"/>{target.label}</span>}
    </div>
    <div role="img" aria-label={label} className="min-w-0">
      <ChartContainer config={config} style={{height:Math.min(tinggi,260)}}>
        <ComposedChart data={data} margin={{top:8,right:8,left:0,bottom:0}}>
          <defs>{seri.map((_,i)=><linearGradient key={i} id={id+"fill"+i} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={colors[i]} stopOpacity={i===0?.26:.12}/><stop offset="100%" stopColor={colors[i]} stopOpacity={0}/></linearGradient>)}</defs>
          <CartesianGrid vertical={false}/>
          <XAxis dataKey="idx" tickFormatter={v=>x[Number(v)]??""} tickLine={false} axisLine={false} minTickGap={24} tickMargin={8} tick={{fontSize:11,fill:"var(--s3-muted)"}}/>
          <YAxis yAxisId="kiri" domain={[left.min,left.max]} ticks={left.tanda} tickFormatter={n=>axisFmt("kiri",n)} width={52} tickLine={false} axisLine={false} tick={{fontSize:11,fill:"var(--s3-muted)"}}/>
          {right&&<YAxis yAxisId="kanan" orientation="right" domain={[r.min,r.max]} ticks={r.tanda} tickFormatter={n=>axisFmt("kanan",n)} width={42} tickLine={false} axisLine={false} tick={{fontSize:11,fill:"var(--s3-muted)"}}/>}
          <Tooltip filterNull={false} cursor={{stroke:"var(--s3-brand)",strokeDasharray:"3 3"}} content={({active,label:l})=>{
            const i=Number(l);
            if(!active||!Number.isInteger(i)||i<0||i>=x.length)return null;
            return <div className="min-w-[132px] rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 py-2 text-[12px] shadow-lg"><strong className="mb-1 block">{judulTitik?.[i]??x[i]}</strong>{seri.map((s,j)=><div key={j} className="flex items-center justify-between gap-4"><span className="flex items-center gap-1.5 text-[var(--s3-muted)]"><span className="size-2 rounded-full" style={{background:colors[j]}}/>{s.nama}</span><strong className="s3-tnum">{s.nilai[i]==null?"—":s.format?.(s.nilai[i]!)??angka(s.nilai[i]!,2)}</strong></div>)}</div>;
          }}/>
          {target&&<ReferenceLine yAxisId={target.sumbu??"kiri"} y={target.nilai} stroke="var(--s3-warn)" strokeDasharray="4 4"/>}
          {seri.map((s,i)=>tooltipOnly.includes(s.nama)?null:s.jenis==="batang"?<Bar key={i} dataKey={"s"+i} name={s.nama} yAxisId={s.sumbu??"kiri"} fill={colors[i]} radius={[5,5,0,0]} maxBarSize={32} isAnimationActive={!reduce} animationDuration={DUR.chart}/>:<Area key={i} dataKey={"s"+i} name={s.nama} yAxisId={s.sumbu??"kiri"} type="monotone" stroke={colors[i]} strokeWidth={s.putus?1.5:2.5} strokeDasharray={s.putus?"4 4":undefined} fill={s.putus||seri.some(q=>q.jenis==="batang")?"none":"url(#"+id+"fill"+i+")"} dot={false} activeDot={{r:4,stroke:"var(--s3-card)",strokeWidth:2}} connectNulls={false} isAnimationActive={!reduce} animationDuration={DUR.chart}/>)}
        </ComposedChart>
      </ChartContainer>
    </div>
    {tampilTabel&&<div className="flex justify-end"><Button variant="ghost" size="sm" onClick={()=>setShowTable(v=>!v)}>{showTable?"Sembunyikan angka":"Lihat angka"}</Button></div>}
    {tampilTabel&&showTable&&<div className="max-h-72 overflow-auto rounded-xl border border-[var(--s3-border)]"><table className="w-full text-[12px] s3-tnum"><thead className="sticky top-0 bg-[var(--s3-nested)]"><tr><th className="p-2 text-left">Tanggal</th>{seri.map((s,i)=><th key={i} className="p-2 text-right">{s.nama}</th>)}</tr></thead><tbody>{x.map((v,i)=><tr key={i} className="border-t border-[var(--s3-border)]"><td className="p-2">{judulTitik?.[i]??v}</td>{seri.map((s,j)=><td key={j} className="p-2 text-right">{s.nilai[i]==null?"—":s.format?.(s.nilai[i]!)??angka(s.nilai[i]!,2)}</td>)}</tr>)}</tbody></table></div>}
  </div>;
}
const palette=["var(--s3-brand)","var(--s3-social-purple)","var(--s3-muted)","var(--s3-warn)","var(--s3-ok)"];
export function Donat({data,label,satuan}:{data:Potongan[];label:string;satuan:string}){
  const total=data.reduce((sum,d)=>sum+d.nilai,0);
  if(total<=0)return <p className="p-3 text-center text-xs text-muted">Belum ada data.</p>;
  return <DonutChart data={data.map((d,i)=>({key:String(i),label:d.nama,value:d.nilai,color:palette[i%palette.length]}))} size={130} ariaLabel={label} center={<div><strong className="s3-tnum block text-xl font-semibold">{ringkas(total)}</strong><span className="text-[11px] text-muted">{satuan}</span></div>}/>;
}
export function BatangBaris({data,warna}:{data:{label:string;nilai:number;teks:string}[];warna:string}){
  if(!data.length)return <p className="p-3 text-center text-xs text-muted">Belum ada data.</p>;
  const max=Math.max(1,...data.map(d=>d.nilai));
  return <div className="space-y-2">{data.map(d=><div key={d.label} className="grid grid-cols-[minmax(48px,auto)_minmax(0,1fr)_auto] items-center gap-2 text-[12px]">
    <span className="font-medium text-[var(--s3-text)]">{d.label}</span>
    <span className="h-2 overflow-hidden rounded-full bg-[var(--s3-nested)]"><span className="block h-full rounded-full" style={{width:`${Math.max(0,d.nilai)/max*100}%`,background:warna==="#8b5cf6"?"var(--s3-social-purple)":warna}}/></span>
    <strong className="s3-tnum min-w-[42px] text-right font-semibold">{d.teks}</strong>
  </div>)}</div>;
}
