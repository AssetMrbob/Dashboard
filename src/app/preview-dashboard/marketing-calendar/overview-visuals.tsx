import type { PlatformResults, CalendarPlatform } from "@/lib/marketing-calendar";

// Inner cards use a distinct solid surface and stronger neutral rim; outer shell retains existing glass.
export const performanceTile="min-w-0 rounded-xl border border-[var(--s3-line)] bg-[var(--s3-card)] shadow-[inset_0_1px_0_var(--s3-glass-sheen,transparent)]";
const muted="text-xs text-[var(--s3-muted)]";
const num=(n:number|null|undefined)=>n==null?"—":n.toLocaleString("id-ID");
const label=(d:string)=>new Date(d+"T00:00:00Z").toLocaleDateString("id-ID",{day:"numeric",month:"short",timeZone:"UTC"});

export function Progress({value,color}:{value:number;color:string}) {
  const pct=Math.max(0,Math.min(1,value))*100;
  return <div className="w-full h-1.5 overflow-hidden rounded-full bg-[var(--s3-track)]" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><div className="h-full rounded-full" style={{width:pct+"%",background:color}}/></div>;
}
export function Metric({title,value,note}:{title:string;value:string;note:string}) {
  return <div className={performanceTile+" p-3"}><p className="text-sm text-[var(--s3-muted)]">{title}</p><p className="my-1 text-2xl font-semibold tabular-nums">{value}</p><p className={muted}>{note}</p></div>;
}
export function sourceMessage(status:PlatformResults[CalendarPlatform]["status"]) {
  return status==="error"?"Gagal memuat data":status==="future"?"Belum ada hari selesai":status==="missing"?"Snapshot belum tersedia":"Data belum tersedia";
}
export function CampaignBars({rows}:{rows:{name:string;value:number|null}[]}) {
  const top=[...rows].sort((a,b)=>(b.value??-1)-(a.value??-1)).slice(0,5),max=Math.max(1,...top.map(r=>r.value??0));
  if(!top.length)return <p className={muted}>Belum ada campaign.</p>;
  return <div className="space-y-3">{top.map(r=><div key={r.name}><div className="mb-1 flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 break-words">{r.name}</span><strong className="tabular-nums shrink-0">{num(r.value)}</strong></div>{r.value!==null&&<Progress value={r.value/max} color="var(--s3-brand)"/>}</div>)}</div>;
}
export function LeadTrend({points}:{points:{date:string;value:number}[]}) {
  if(points.length<2)return null;
  const max=Math.max(1,...points.map(p=>p.value)),start=Date.parse(points[0].date),end=Date.parse(points[points.length-1].date),w=220,h=30;
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return null;
  const d=points.map((p,i)=>(i?"L":"M")+((Date.parse(p.date)-start)/(end-start)*w).toFixed(1)+" "+(h-2-p.value/max*(h-4)).toFixed(1)).join(" ");
  return <svg role="img" aria-label={"Tren leads kumulatif "+label(points[0].date)+" sampai "+label(points[points.length-1].date)} viewBox={`-2 -2 ${w+4} ${h+4}`} className="w-full h-7" preserveAspectRatio="none"><path d={d+" L"+w+" "+h+" L0 "+h+" Z"} fill="var(--s3-ok)" opacity=".12"/><path d={d} stroke="var(--s3-ok)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
