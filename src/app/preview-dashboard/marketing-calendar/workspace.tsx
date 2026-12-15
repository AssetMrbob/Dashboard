"use client";
import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Layers, Megaphone, Users, Clock, Pencil, Link2, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { actualQuantity, monthRange, type Plan, type PlanProject, calendarPlatforms, platformLabel, publishingDetected, comparablePerformance, type PlatformResults, type CalendarPlatform } from "@/lib/marketing-calendar";
import { savePlan, deletePlan } from "./actions";
import "./calendar-surface.css";
import { Progress, Metric, CampaignBars, LeadTrend, sourceMessage, performanceTile } from "./overview-visuals";

const card="s3-surface calendar-card min-w-0 p-4";
const muted="text-xs text-[var(--s3-muted)]";
const field="s3-focus w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 py-2 text-sm";
const num=(n:number|null|undefined)=>n==null?"—":n.toLocaleString("id-ID");
const label=(d:string)=>new Date(d+"T00:00:00Z").toLocaleDateString("id-ID",{day:"numeric",month:"short",timeZone:"UTC"});
type Draft=Omit<Plan,"id">&{id:string|null};
export function CalendarWorkspace({month,today,plans,projects,sources,leadTrend,canEdit,planError,projectError}:{month:string;today:string;plans:Plan[];projects:PlanProject[];sources:PlatformResults;leadTrend:{date:string;value:number}[];canEdit:boolean;planError:boolean;projectError:boolean}) {
  const router=useRouter(), params=useSearchParams(), [draft,setDraft]=useState<Draft|null>(null),[error,setError]=useState(""),[pending,startTransition]=useTransition(),[confirmDelete,setConfirmDelete]=useState(false),[platform,setPlatform]=useState<CalendarPlatform|"all">("all");
  const tab=params.get("tab")==="planning"?"planning":"overview";
  const kindFilter=params.get("kind")==="publishing"?"publishing":params.get("kind")==="production"?"production":"all";
  const navigateTab=(next:string,kind?:string)=>{const q=new URLSearchParams(params.toString());if(next==="planning")q.set("tab","planning");else q.delete("tab");if(next==="planning"&&kind&&kind!=="all")q.set("kind",kind);else q.delete("kind");router.replace("?"+q.toString(),{scroll:false});};
  const performance=sources.meta.data;
  const aggregate=comparablePerformance(sources,platform);
  const range=monthRange(month,today), production=plans.filter(p=>p.kind==="production"), publishing=plans.filter(p=>p.kind==="publishing");
  const byProject=(p:Plan)=>projects.find(x=>x.id===p.project_id);
  const done=(p:Plan)=>actualQuantity(p,byProject(p));
  const detected=(p:Plan)=>publishingDetected(p,sources);
  const observedPublishing=publishing.filter(p=>p.ads_platform&&sources[p.ads_platform].data&&p.ads_campaign).length;
  const total=production.reduce((s,p)=>s+p.quantity,0), known=production.filter(p=>done(p)!==null), complete=known.reduce((s,p)=>s+(done(p)??0),0);
  const published=publishing.filter(detected).length;
  const overdue=plans.filter(p=>p.planned_date<today&&(p.kind==="production"?done(p)!==p.quantity&&!((byProject(p)?.status==="selesai")&&done(p)===null):!detected(p))).length;
  const move=(delta:number)=>{const d=new Date(range.start+"T00:00:00Z");d.setUTCMonth(d.getUTCMonth()+delta);const q=new URLSearchParams(params.toString());q.set("month",d.toISOString().slice(0,7));router.push("?"+q.toString());};
  const open=(kind:Plan["kind"],p?:Plan)=>{setError("");setConfirmDelete(false);setDraft(p??{id:null,kind,title:"",quantity:1,asset_type:kind==="production"?"video":null,planned_date:today.startsWith(month)?today:range.start,project_id:null,production_id:null,ads_campaign:null,ads_platform:kind==="publishing"?"meta":null});};
  const change=(patch:Partial<Draft>)=>setDraft(d=>d?{...d,...patch}:d);
  const submit=()=>{if(!draft)return;setError("");startTransition(async()=>{try{const result=await savePlan(draft,params.get("mode"));if(result.error)setError(result.error);else{setDraft(null);router.refresh();}}catch{setError("Tidak dapat menyimpan planning.");}});};
  const remove=()=>{if(!draft?.id)return;const id=draft.id;startTransition(async()=>{try{const result=await deletePlan(id,params.get("mode"));if(result.error)setError(result.error);else{setDraft(null);router.refresh();}}catch{setError("Tidak dapat menghapus planning.");}});};
  const href=(path:string,extra:Record<string,string>={})=>{const q=new URLSearchParams(extra);for(const k of ["mode","tema"]){const v=params.get(k);if(v)q.set(k,v);}return path+"?"+q.toString();};
  const overdueProduction=production.filter(p=>p.planned_date<today&&done(p)!==p.quantity&&!((byProject(p)?.status==="selesai")&&done(p)===null)).length;
  const overduePublishing=overdue-overdueProduction;
  const stats=[
    {title:"Production",icon:Layers,value:planError?"—":(known.length===production.length?num(complete):known.length?num(complete)+"+":"—")+" / "+num(total),hint:planError?"Data tidak tersedia":known.length<production.length?"Realisasi belum lengkap":num(total-complete)+" aset tersisa",color:"var(--s3-brand)",bar:!planError&&known.length===production.length?(total?complete/total:0):null},
    {title:"Ads Publishing",icon:Megaphone,value:planError?"—":(observedPublishing===publishing.length?num(published):published?num(published)+"+":"—")+" / "+num(publishing.length),hint:planError?"Data tidak tersedia":observedPublishing<publishing.length?"Belum semua terverifikasi":num(publishing.length-published)+" rencana belum tayang",color:"var(--s3-warn-fill)",bar:!planError&&observedPublishing===publishing.length?(publishing.length?published/publishing.length:0):null},
    {title:"Total Leads",icon:Users,value:num(performance?.leads),hint:performance?label(performance.start)+" – "+label(performance.end)+" · Meta":"Data Meta belum tersedia",color:"var(--s3-ok)",bar:null},
    {title:"Needs Attention",icon:Clock,value:planError?"—":num(overdue),hint:"Lewat jadwal / belum terverifikasi",color:"var(--s3-warn)",bar:null}
  ];
  const renderPlan=(p:Plan,editable:boolean)=>{
    const project=byProject(p),actual=done(p);
    return <div key={p.id} className="flex items-start gap-3 border-t border-[var(--s3-border)] py-3">
      <div className="shrink-0 w-12 rounded-lg bg-[var(--s3-nested)] py-1.5 text-center text-xs font-semibold" style={{color:p.kind==="production"?"var(--s3-action-text)":"var(--s3-warn)"}}>{label(p.planned_date)}</div>
      <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{p.title}</p><p className={muted}>{p.quantity} {p.asset_type??"Ads"} · {p.kind==="production"?(actual!==null?actual+"/"+p.quantity+" selesai":project?project.progress+"% project":"Belum terhubung"):((p.ads_platform?platformLabel[p.ads_platform]+" · ":"")+(detected(p)?"Terdeteksi tayang":p.ads_campaign?"Belum terverifikasi":"Terjadwal"))}</p>
      {editable&&project&&<Link className="inline-flex items-center gap-1 text-xs text-[var(--s3-action-text)] hover:underline" href={href("/preview-dashboard/project-v3",{p:project.id})}><Link2 size={12}/> {project.title}</Link>}
      {editable&&p.kind==="publishing"&&p.ads_campaign&&<p className={muted+" break-words"}>{p.ads_campaign}</p>}
      {p.kind==="production"&&actual!==null&&<div className="mt-2"><Progress value={actual/p.quantity} color="var(--s3-brand)"/></div>}</div>
      {editable&&canEdit&&<Button size="icon" variant="ghost" aria-label={"Edit "+p.title} onClick={()=>open(p.kind,p)}><Pencil size={15}/></Button>}
    </div>;
  };
  const selected=platform==="all"?null:sources[platform].data;
  // API conversion totals come from all served ads, including unnamed campaigns (provided by source summary).
  const resultValue=selected?.platform==="meta"?selected.leads:selected?.conversions??null;
  return <div className="marketing-calendar space-y-4 py-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold tracking-tight">Marketing Calendar</h1><div className="flex items-center gap-1"><Button variant="ghost" size="icon" aria-label="Bulan sebelumnya" onClick={()=>move(-1)}><ChevronLeft size={18}/></Button><h2 className="text-base font-semibold tabular-nums">{new Date(range.start+"T00:00:00Z").toLocaleDateString("id-ID",{month:"long",year:"numeric",timeZone:"UTC"})}</h2><Button variant="ghost" size="icon" aria-label="Bulan berikutnya" onClick={()=>move(1)}><ChevronRight size={18}/></Button></div></div>
    <Tabs value={tab} onValueChange={v=>navigateTab(v)}>
      <TabsList aria-label="Marketing Calendar" className="calendar-tabs"><TabsTrigger value="overview">Overview</TabsTrigger><TabsTrigger value="planning">Planning</TabsTrigger></TabsList>
      <TabsContent value="overview" className="!mt-3 space-y-4">
        {planError&&<p role="alert" className="text-sm text-[var(--s3-warn)]">Data planning belum dapat dimuat.</p>}
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map(s=><section key={s.title} className={card+" flex min-h-[132px] flex-col gap-2"}><div className="flex items-center gap-2 text-sm text-[var(--s3-muted)]"><s.icon size={16} className="shrink-0" style={{color:s.color}}/>{s.title}</div><div className="text-[clamp(20px,2vw,28px)] font-semibold tabular-nums leading-tight">{s.value}</div>
          <div className="flex min-h-7 flex-1 items-center">{s.bar!==null?<Progress value={s.bar} color={s.color}/>:s.title==="Total Leads"&&leadTrend.length>=2?<LeadTrend points={leadTrend}/>:s.title==="Needs Attention"&&!planError&&overdue>0?<div className="flex w-full items-center gap-1" aria-label={overdueProduction+" production, "+overduePublishing+" publishing"}>{overdueProduction>0&&<span className="h-1.5 rounded-full bg-[var(--s3-brand)]" style={{flex:overdueProduction}}/>}{overduePublishing>0&&<span className="h-1.5 rounded-full bg-[var(--s3-warn-fill)]" style={{flex:overduePublishing}}/>}</div>:<span className={muted}>{s.title==="Total Leads"?"Belum ada riwayat tren":s.title==="Needs Attention"&&!planError?"Tidak ada peringatan":""}</span>}</div>
          <p className={muted}>{s.hint}</p></section>)}</div>
        <section aria-label="Planning bulan ini" className="grid gap-3 lg:grid-cols-2">{(["production","publishing"] as const).map(kind=>{
          const list=kind==="production"?production:publishing;
          const preview=[...list].sort((a,b)=>a.planned_date.localeCompare(b.planned_date)).slice(0,3);
          return <section key={kind} className={card+" flex flex-col"}><div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-semibold">{kind==="production"?<Layers size={18} className="text-[var(--s3-brand)]"/>:<Megaphone size={18} className="text-[var(--s3-warn)]"/>}{kind==="production"?"Production Planning":"Publishing Planning"}</h2><div className="flex shrink-0 items-center gap-1"><Button type="button" variant="ghost" size="icon" className="!size-9" aria-label={"Lihat semua "+kind+" planning"} title={"Lihat semua "+kind+" planning"} onClick={()=>navigateTab("planning",kind)}><ArrowUpRight size={16}/></Button></div></div>
          <p className={muted+" mb-2"}>{planError?"Data tidak tersedia":num(list.length)+" rencana bulan ini"}</p>
          <div className="flex-1">{preview.length?preview.map(p=>renderPlan(p,false)):<p className={muted+" py-2"}>{planError?"Gagal memuat planning":"Belum ada planning."}</p>}</div>
          {canEdit&&<Button type="button" variant="secondary" className="calendar-quick-add mt-3 w-full justify-center" aria-label={"Tambah "+kind} title={"Tambah "+kind} onClick={()=>open(kind)}><Plus size={20}/></Button>}
          </section>;
        })}</section>
        <section className={card+" space-y-4"}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold">Monthly Performance</h2><Link className="text-xs text-[var(--s3-action-text)] hover:underline" href={href("/preview-dashboard/creative-v3",platform==="all"||platform==="meta"?(performance?{s:String(performance.snapshotId)}:{}):{platform})}>Creative Iklan <span aria-hidden>→</span></Link></div>
          <Tabs value={platform} onValueChange={v=>setPlatform(v as CalendarPlatform|"all")}><TabsList aria-label="Platform iklan" className="calendar-tabs flex w-fit max-w-full">{(["all",...calendarPlatforms] as const).map(p=><TabsTrigger className="px-3" key={p} value={p}>{p==="all"?"All Platforms":platformLabel[p]}</TabsTrigger>)}</TabsList></Tabs>
          {platform==="all"?<><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Metric title="Iklan tayang" value={num(aggregate.served)} note="Terdeteksi dari impresi"/>
            <Metric title="CTR di atas 1%" value={num(aggregate.aboveCtr)} note="Iklan lolos target"/>
            <Metric title="Rasio lolos CTR" value={aggregate.served&&aggregate.aboveCtr!==null?(aggregate.aboveCtr/aggregate.served*100).toFixed(1)+"%":"—"} note="Dari iklan terdeteksi"/>
          </div>
          {(aggregate.partial||!aggregate.comparable)&&<p role="status" className={muted}>{aggregate.values.length===0?"Data iklan belum tersedia.":!aggregate.comparable?"Periode berbeda · lihat masing-masing platform.":"Data tersedia dari "+aggregate.values.length+" dari 3 platform."}</p>}
          <div className="grid gap-3 md:grid-cols-3">{calendarPlatforms.map(p=>{const data=sources[p].data;return <button key={p} type="button" onClick={()=>setPlatform(p)} className={performanceTile+" s3-focus p-3 text-left transition-colors hover:bg-[var(--s3-soft)]"}><div className="flex items-center justify-between gap-2"><span className="font-semibold text-sm">{platformLabel[p]}</span><ChevronRight size={16} className="text-[var(--s3-muted)] shrink-0"/></div><p className="mt-2 text-lg font-semibold tabular-nums">{data?num(data.served):"—"} <span className={muted}>iklan</span></p>{data?<><Progress value={data.served?data.aboveCtr/data.served:0} color="var(--s3-brand)"/><p className={muted+" mt-1"}>{num(data.aboveCtr)} lolos CTR · {label(data.start)}–{label(data.end)}</p></>:<p className={muted}>{sourceMessage(sources[p].status)}</p>}</button>})}</div></>:selected?<><p className={muted}>{label(selected.start)} – {label(selected.end)} · {platformLabel[selected.platform]}</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><Metric title="Iklan tayang" value={num(selected.served)} note="Terdeteksi dari impresi"/><Metric title="CTR di atas 1%" value={num(selected.aboveCtr)} note="Iklan lolos target"/><Metric title={selected.platform==="meta"?"Total Leads":"Total Konversi"} value={num(resultValue)} note={selected.platform==="meta"?"Hasil Meta":"Konversi dilaporkan platform"}/></div>
            <div className="grid gap-3 lg:grid-cols-2"><div className={performanceTile+" p-3"}><h3 className="font-semibold text-sm">Campaign Performance</h3><p className={muted+" mb-3"}>{selected.platform==="meta"?"Leads per campaign":"Konversi per campaign"}</p><CampaignBars rows={selected.campaigns.map(c=>({name:c.name,value:selected.platform==="meta"?c.leads:c.conversions}))}/></div>
            <div className={performanceTile+" p-3"}><h3 className="font-semibold text-sm">Top Performing Ads</h3><p className={muted+" mb-3"}>{selected.platform==="meta"?"Diurutkan berdasarkan leads":"Diurutkan berdasarkan klik"}</p>{selected.top.length===0?<p className={muted}>Belum ada iklan untuk dirangking.</p>:selected.top.map((a,i)=><div key={i} className="flex items-center gap-3 border-t border-[var(--s3-border)] py-3"><span className="text-sm font-semibold text-[var(--s3-muted)] tabular-nums">{String(i+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><p className="text-sm font-medium break-words">{a.name||"Tanpa nama"}</p><p className={muted}>CTR {a.ctr===null?"—":a.ctr.toFixed(2)+"%"}</p></div><div className="text-right"><strong className="text-lg tabular-nums">{num(selected.platform==="meta"?a.leads:a.clicks)}</strong><p className={muted}>{selected.platform==="meta"?"leads":"klik"}</p></div></div>)}</div></div></>:<div className={performanceTile+" p-5"}><p className="font-semibold text-sm">Data {platformLabel[platform as CalendarPlatform]} belum tersedia</p><p className={muted+" mt-1"}>{sourceMessage(sources[platform as CalendarPlatform].status)}.</p></div>}
        </section>
      </TabsContent>
      <TabsContent value="planning" className="!mt-3 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap"><h2 className="text-base font-semibold">Manage Planning</h2><Tabs value={kindFilter} onValueChange={v=>navigateTab("planning",v)}><TabsList aria-label="Jenis planning" className="calendar-tabs"><TabsTrigger value="all">Semua</TabsTrigger><TabsTrigger value="production">Production</TabsTrigger><TabsTrigger value="publishing">Publishing</TabsTrigger></TabsList></Tabs></div>
        {planError&&<p role="alert" className="text-sm text-[var(--s3-warn)]">Planning belum dapat dimuat.</p>}
        <div className={kindFilter==="all"?"grid gap-3 lg:grid-cols-2":"grid gap-3"}>{(["production","publishing"] as const).filter(k=>kindFilter==="all"||k===kindFilter).map(kind=>{
          const list=kind==="production"?production:publishing;
          return <section key={kind} className={card}><div className="mb-3 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-semibold">{kind==="production"?<Layers size={17} className="text-[var(--s3-brand)]"/>:<Megaphone size={17} className="text-[var(--s3-warn)]"/>}{kind==="production"?"Production":"Publishing"}</h2>{canEdit&&<Button size="icon" variant="secondary" aria-label={"Tambah "+kind} onClick={()=>open(kind)}><Plus size={18}/></Button>}</div>{list.length?list.map(p=>renderPlan(p,true)):<p className={muted+" py-3"}>{planError?"Data tidak tersedia":"Belum ada planning."}</p>}</section>;
        })}</div>
      </TabsContent>
    </Tabs>
    <Dialog open={!!draft} onOpenChange={v=>{if(!v&&!pending)setDraft(null);}}><DialogContent open={!!draft} title={draft?.id?"Edit planning":draft?.kind==="production"?"Add Production":"Add Publishing"} className="md:max-w-[460px] md:w-full">
    {draft&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();submit();}}><label className="block text-sm">Nama<input className={field} required maxLength={160} value={draft.title} onChange={e=>change({title:e.target.value})}/></label><div className="grid grid-cols-2 gap-2">{draft.kind==="production"&&<label className="text-sm">Jenis<select className={field} value={draft.asset_type??"video"} onChange={e=>change({asset_type:e.target.value as Plan["asset_type"]})}><option value="video">Video</option><option value="desain">Desain</option><option value="naskah">Naskah</option></select></label>}<label className="text-sm">Jumlah<input className={field} type="number" min={1} max={10000} required value={draft.quantity||""} onChange={e=>change({quantity:Number(e.target.value)})}/></label></div>
    {draft.kind==="publishing"&&<label className="block text-sm">Platform<select className={field} required value={draft.ads_platform??""} onChange={e=>change({ads_platform:e.target.value as CalendarPlatform,ads_campaign:null})}>{calendarPlatforms.map(p=><option key={p} value={p}>{platformLabel[p]}</option>)}</select></label>}
    <label className="block text-sm">{draft.kind==="production"?"Deadline":"Tanggal tayang"}<input className={field} type="date" required min={range.start} max={range.end} value={draft.planned_date} onChange={e=>change({planned_date:e.target.value})}/></label>
    <details open={!!(draft.project_id||draft.production_id||draft.ads_campaign)}><summary className="cursor-pointer text-sm text-[var(--s3-muted)]">Hubungkan data (opsional)</summary><div className="mt-2 space-y-2">{draft.kind==="production"?<label className="block text-sm">Marketing Project<select className={field} value={draft.project_id??""} onChange={e=>change({project_id:e.target.value||null})}><option value="">Hubungkan nanti</option>{draft.project_id&&!projects.some(p=>p.id===draft.project_id)&&<option value={draft.project_id}>Project sebelumnya</option>}{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select>{projectError&&<span className={muted}>Project gagal dimuat.</span>}</label>:<><label className="block text-sm">Production<select className={field} value={draft.production_id??""} onChange={e=>change({production_id:e.target.value||null})}><option value="">Hubungkan nanti</option>{draft.production_id&&!production.some(p=>p.id===draft.production_id)&&<option value={draft.production_id}>Produksi sebelumnya</option>}{production.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label><label className="block text-sm">Campaign<select className={field} value={draft.ads_campaign??""} onChange={e=>change({ads_campaign:e.target.value||null})}><option value="">Hubungkan nanti</option>{draft.ads_campaign&&!sources[draft.ads_platform??"meta"].data?.campaigns.some(c=>c.name===draft.ads_campaign)&&<option>{draft.ads_campaign}</option>}{sources[draft.ads_platform??"meta"].data?.campaigns.map(c=><option key={c.name}>{c.name}</option>)}</select></label></>}</div></details>
    {error&&<p role="alert" className="text-sm text-[var(--s3-bad)]">{error}</p>}
    {confirmDelete?<div className="flex flex-wrap gap-2"><p className="w-full text-sm">Hapus planning ini? Project dan data Ads tidak ikut terhapus.</p><Button type="button" variant="secondary" onClick={()=>setConfirmDelete(false)}>Batal</Button><Button type="button" variant="danger" disabled={pending} onClick={remove}>Hapus</Button></div>:<div className="flex justify-end gap-2">{draft.id&&<Button type="button" variant="danger" onClick={()=>setConfirmDelete(true)}>Hapus</Button>}<Button type="button" variant="secondary" disabled={pending} onClick={()=>setDraft(null)}>Batal</Button><Button type="submit" disabled={pending||!draft.title.trim()||draft.quantity<1}>{pending?"Menyimpan…":"Simpan"}</Button></div>}</form>}
    </DialogContent></Dialog>
  </div>;
}
