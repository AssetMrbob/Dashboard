"use client";

import { DateField } from "@/components/spv3/date-field";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { canOperateRequest } from "@/lib/request-qc-operational";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Ellipsis, Plus, Search, Sun, Moon } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { CircularProgress } from "@/components/spv3/circular-progress";
import { Card, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { addDays, formatDate } from "@/lib/date";
import { matchesTrackingPeriod, trackingPeriodOptions } from "@/lib/request-tracking-period";
import { REQUEST_STAGES, REQUEST_STAGE_LABEL, requestStage, stageNeedsPic, type MarketingRequest, type RequestStage, type RequestTracking } from "@/lib/requests";
import type { Profile } from "@/lib/types";

// Satu alur request: Waiting List → On Progress → Revision → Dealdone, atau Canceled.
const STAGE_COLOR: Record<RequestStage,string> = { waiting:"var(--s3-muted)", progress:"var(--s3-brand)", revision:"var(--s3-warn)", dealdone:"var(--s3-ok)", canceled:"var(--s3-bad)" };
const STAGES = REQUEST_STAGES.map(s=>({...s,color:STAGE_COLOR[s.id]}));
/** Pertahankan filter periode tracking publik; board internal memakai tanggal masuk untuk semua status. */
const ARCHIVE_STAGES = new Set<RequestStage>(["dealdone","canceled"]);
const muted = "text-[var(--s3-muted)]";
type Option = {value:string;label:string};
function Filter({ label, value, onChange, options }: {label:string;value:string;onChange:(v:string)=>void;options:Option[]}) {
  return <Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label} className="h-10 w-full min-w-0 text-[12px] [&>span]:truncate"><SelectValue /></SelectTrigger><SelectContent className="max-w-[calc(100vw-32px)]">{options.map(o=><SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select>;
}
function Summary({rows,active,onSelect}:{rows:RequestTracking[];active:string;onSelect:(id:string)=>void}) {
  return <>{STAGES.map(g=>{
    const count=rows.filter(r=>requestStage(r)===g.id).length;
    const pct=rows.length?count/rows.length*100:0;
    return <Card key={g.id} className={`hidden min-w-0 overflow-hidden transition-colors md:block ${active===g.id?"!border-[var(--s3-brand)] ring-1 ring-[var(--s3-brand)]":""}`}><button type="button" aria-pressed={active===g.id} aria-label={`Filter ${g.label}, ${count} request`} onClick={()=>onSelect(g.id)} className={`s3-focus grid h-full w-full min-w-0 cursor-pointer grid-rows-[auto_56px] content-center gap-2 px-2 py-3 transition-colors sm:px-3 hover:bg-[var(--s3-soft)] hover:text-[var(--s3-action-text)] active:bg-[var(--s3-soft)] ${active===g.id?"bg-[var(--s3-soft)] text-[var(--s3-action-text)]":""}`}>
      <span className="min-w-0 text-center text-[clamp(15px,1.25vw,21px)] font-extrabold uppercase leading-tight tracking-tight">{g.label}</span>
      <div className="mx-auto grid w-full max-w-[148px] min-w-0 grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] items-center gap-1 sm:gap-2">
        <strong className="s3-tnum min-w-0 text-center text-[32px] font-medium leading-none tracking-tight">{count.toLocaleString("id-ID")}</strong>
        <span aria-hidden="true" className="h-11 w-px bg-[var(--s3-border)]"/>
        <div className="flex min-w-0 items-center justify-center"><CircularProgress value={count} total={rows.length} label={g.label} size={56} stroke={6} color={g.color} hint={false} center={<span className="s3-tnum text-[12px] font-bold leading-none">{Math.round(pct)}%</span>} /></div>
      </div>
    </button></Card>;
  })}
  {/* HP: lima status dalam satu kartu ringkas (angka saja), tetap bisa ditekan untuk filter. */}
  <Card className="col-span-2 grid grid-cols-5 overflow-hidden p-1 md:hidden">{STAGES.map((g,i)=>{
    const count=rows.filter(r=>requestStage(r)===g.id).length;
    return <button key={g.id} type="button" aria-pressed={active===g.id} aria-label={`Filter ${g.label}, ${count} request`} onClick={()=>onSelect(g.id)} className={`s3-focus flex min-h-[60px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1.5 text-center ${i>0?"border-l border-[var(--s3-border)]":""} ${active===g.id?"bg-[var(--s3-soft)] text-[var(--s3-action-text)]":""}`}>
      <strong className="s3-tnum text-[20px] font-semibold leading-none" style={{color:g.color}}>{count.toLocaleString("id-ID")}</strong>
      <span className="text-[10px] font-semibold uppercase leading-tight text-[var(--s3-muted)]">{g.label}</span>
    </button>;
  })}</Card></>;
}

type Props={projectProgress?:Record<string,number>;me?:Profile;teamSlug?:string;isMarketing:boolean;canManage:boolean;initialRequestId:string|null;today:string;requests:MarketingRequest[];tracking:RequestTracking[];members:Profile[];initialTheme:"light"|"dark";publicView?:boolean;operational?:boolean;embedded?:boolean};
export function RequestPreview({me,teamSlug,isMarketing,canManage,initialRequestId,today,requests:initialRequests,tracking:initialTracking,members,initialTheme,publicView=false,operational=false,embedded=false,projectProgress={}}:Props){
  const writable=canOperateRequest(operational,publicView,canManage,!!me);
  const router=useRouter();
  const busy=useRef(false);
  const [saving,setSaving]=useState(false);
  const [requests,setRequests]=useState(initialRequests);
  const [tracking,setTracking]=useState(initialTracking);
  const [tab,setTab]=useState<"request"|"kalender">("request");
  const [division,setDivision]=useState("semua");
  const [query,setQuery]=useState("");
  // Filter tambahan untuk request internal: PIC, jenis request, prioritas.
  const [picF,setPicF]=useState("semua");
  const [typeF,setTypeF]=useState("semua");
  const [prioF,setPrioF]=useState("semua");
  const [status,setStatus]=useState("semua");
  const focused=initialTracking.find(r=>r.id===initialRequestId);
  const [period,setPeriod]=useState(focused?focused.received_on?.slice(0,7)??"semua":today.slice(0,7));
  const [month,setMonth]=useState(today.slice(0,7));
  const [selected,setSelected]=useState<string|null>(initialRequestId);
  const [copied,setCopied]=useState(false);
  const [pic,setPic]=useState(initialRequests.find(r=>r.id===initialRequestId)?.pic_id??"");
  const [date,setDate]=useState(initialRequests.find(r=>r.id===initialRequestId)?.scheduled_date??"");
  const [note,setNote]=useState("");
  // Dialog pindah status: PIC + tanggal (On Progress/Revision/Dealdone) atau alasan (Canceled).
  const [stageTo,setStageTo]=useState<{id:string;stage:RequestStage}|null>(null);
  const [notice,setNotice]=useState("");
  const [dragId,setDragId]=useState<string|null>(null);
  const [dropGroup,setDropGroup]=useState<string|null>(null);
  const [limits,setLimits]=useState<Record<string,number>>({});
  const [theme,setLocalTheme]=useState(initialTheme);
  useEffect(()=>{if(operational&&!publicView&&!busy.current){setRequests(initialRequests);setTracking(initialTracking);}},[initialRequests,initialTracking,operational,publicView]);
  // Tracking publik ikut tema pilihan pengguna (sama dengan halaman lain), bukan selalu terang.
  const {theme:storedTheme,resolvedTheme,setTheme:setStoredTheme}=useTheme();
  useEffect(()=>{
    if(!publicView||new URLSearchParams(window.location.search).has("tema"))return;
    const chosen=storedTheme==="system"||!storedTheme?resolvedTheme:storedTheme;
    if(chosen==="dark"||chosen==="light")setLocalTheme(chosen);
  },[publicView,storedTheme,resolvedTheme]);
  const setTheme=(f:(t:"light"|"dark")=>"light"|"dark")=>{const next=f(theme);setLocalTheme(next);if(publicView)setStoredTheme(next);};
  useEffect(()=>{if(!publicView)return;document.documentElement.dataset.spv3=theme;return()=>{delete document.documentElement.dataset.spv3}},[publicView,theme]);
  const divs=[...new Set([...tracking.map(r=>r.division),...requests.map(r=>r.division)])].sort((a,b)=>a.localeCompare(b,"id"));
  const divisions=[{value:"semua",label:"Semua divisi"},...divs.map(d=>({value:d,label:d}))];
  const reqById=new Map(requests.map(r=>[r.id,r]));
  const picNames=[...new Set([...tracking.map(r=>r.pic_name).filter((n):n is string=>!!n),...requests.map(r=>members.find(m=>m.id===r.pic_id)?.nickname).filter((n):n is string=>!!n)])].sort((a,b)=>a.localeCompare(b,"id"));
  const types=[...new Set(requests.map(r=>r.request_type?.trim()).filter((t):t is string=>!!t))].sort((a,b)=>a.localeCompare(b,"id"));
  const extraActive=picF!=="semua"||typeF!=="semua"||prioF!=="semua";
  const resetExtra=()=>{setPicF("semua");setTypeF("semua");setPrioF("semua");};
  const match=(r:{id?:string;title:string;division:string;requested_deadline?:string|null;pic_name?:string|null;pic_id?:string|null},name="")=>{
    if(!((division==="semua"||r.division===division)&&(!query||`${r.title} ${r.division} ${name}`.toLowerCase().includes(query.toLowerCase()))))return false;
    const full=r.id?reqById.get(r.id):undefined;
    const picName=r.pic_name??(r.pic_id?members.find(m=>m.id===r.pic_id)?.nickname:undefined)??(full?.pic_id?members.find(m=>m.id===full.pic_id)?.nickname:undefined)??null;
    if(picF!=="semua"&&(picF==="__none"?!!picName:picName!==picF))return false;
    if(typeF!=="semua"&&(full?.request_type?.trim()??"")!==typeF)return false;
    if(prioF!=="semua"&&(full?.priority??"normal")!==prioF)return false;
    return true;
  };
  const calendarRows=tracking.filter(r=>match(r,r.pic_name??""));
  const boardRows=calendarRows.filter(r=>publicView ? !ARCHIVE_STAGES.has(requestStage(r))||matchesTrackingPeriod(r,period,requestStage(r)==="dealdone"?"selesai":"masuk") : matchesTrackingPeriod(r,period,"masuk"));
  const prio=(id:string)=>({mendesak:0,tinggi:1,normal:2}[reqById.get(id)?.priority??"normal"]??2);
  const sortRows=(stage:RequestStage,rows:RequestTracking[])=>stage==="waiting"
    ?[...rows].sort((a,b)=>prio(a.id)-prio(b.id)||(a.requested_deadline??"9999").localeCompare(b.requested_deadline??"9999")||a.created_at.localeCompare(b.created_at))
    :[...rows].sort((a,b)=>(b.completed_at??b.updated_at).localeCompare(a.completed_at??a.updated_at));
  const selectedRequest=requests.find(r=>r.id===selected);
  const selectedTracking=tracking.find(r=>r.id===selected);
  const current=selectedRequest??selectedTracking;
  const person=(id:string|null)=>id?members.find(m=>m.id===id)?.nickname??null:null;
  function open(id:string){if(busy.current)return;
    // Marketing: request dibuka sebagai dokumen (seperti naskah) dengan data request di atasnya.
    if(isMarketing&&!publicView&&requests.some(x=>x.id===id)){router.push(`/preview-dashboard/request-v3/${id}${theme==="dark"?"?tema=gelap":""}`);return;}
    openDialog(id);}
  function openDialog(id:string){if(busy.current)return;const r=requests.find(x=>x.id===id);setSelected(id);setPic(r?.pic_id??"");setDate(r?.scheduled_date??"");setNote(r?.review_note??"");}
  async function syncLegacy(){
    if(!writable||!canManage||publicView||busy.current)return;
    if(!await askConfirm("Sinkronkan riwayat request dari sheet?"))return;
    busy.current=true;setSaving(true);setNotice("");
    try{
      const response=await fetch("/api/request-import",{method:"POST"});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Gagal membaca sheet.");
      const db=createClient();
      const [req,track]=await Promise.all([db.from("marketing_requests").select("*").order("created_at",{ascending:false}).returns<MarketingRequest[]>(),db.from("marketing_request_tracking").select("*").order("created_at",{ascending:false}).returns<RequestTracking[]>()]);
      if(req.error||track.error)throw new Error("Sinkronisasi selesai. Muat ulang untuk melihat hasil.");
      setRequests(req.data??[]);setTracking(track.data??[]);
      setNotice(`Sinkronisasi selesai: ${result.imported} request baru, ${result.updated} riwayat diperbarui.`);
    }catch(err){setNotice(pesanError(err));}finally{busy.current=false;setSaving(false);if(writable)router.refresh();}
  }
  /** Pindah status lewat server (email progres ke pemohon ikut terkirim). */
  async function moveStage(id:string,stage:RequestStage,extra:{pic?:string;date?:string;note?:string}={}){
    if(!canManage||publicView||busy.current)return false;
    const original=requests.find(r=>r.id===id);
    if(!original)return false;
    if(!writable||!me){
      const status=stage==="progress"?"dikerjakan":stage==="revision"?"revisi":stage==="dealdone"?"selesai":"antrian";
      const review_status=stage==="canceled"?"ditolak":stage==="waiting"?"menunggu":"disetujui";
      const keep=stage==="canceled";
      setRequests(old=>old.map(r=>r.id===id?{...r,...(keep?{}:{status}),review_status,pic_id:extra.pic??r.pic_id,scheduled_date:extra.date??r.scheduled_date}:r));
      setTracking(old=>old.map(r=>r.id===id?{...r,...(keep?{}:{status}),review_status,pic_name:extra.pic?person(extra.pic):r.pic_name,scheduled_date:extra.date??r.scheduled_date}:r));
      setNotice("Perubahan simulasi lokal — tidak disimpan.");setStageTo(null);return true;
    }
    busy.current=true;setSaving(true);setNotice("");
    let persisted=false;
    try{
      const response=await fetch("/api/request-progress",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"stage",id,stage,...extra,expected:original.updated_at})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error??"Perubahan gagal disimpan.");
      persisted=true;
      const db=createClient();
      const [actual,publicRow]=await Promise.all([db.from("marketing_requests").select("*").eq("id",id).single<MarketingRequest>(),db.from("marketing_request_tracking").select("*").eq("id",id).single<RequestTracking>()]);
      if(actual.error||publicRow.error||!actual.data||!publicRow.data)throw new Error("Muat ulang untuk melihat hasil tersimpan.");
      const saved=actual.data, tracked=publicRow.data;
      setRequests(old=>old.map(r=>r.id===id?saved:r));setTracking(old=>old.some(r=>r.id===id)?old.map(r=>r.id===id?tracked:r):[tracked,...old]);
      setNotice(result.emailSent?`Dipindah ke ${REQUEST_STAGE_LABEL[stage]}. Email progres terkirim ke pemohon.`:`Request tersimpan di ${REQUEST_STAGE_LABEL[stage]}.`);
      setStageTo(null);return true;
    }catch(err){setNotice((persisted?"Perubahan tersimpan, tetapi pembacaan ulang gagal. ":"Perubahan belum tersimpan. ")+pesanError(err));return false;}
    finally{busy.current=false;setSaving(false);if(writable)router.refresh();}
  }
  /** Mulai pindah status: buka dialog bila perlu PIC/tanggal atau alasan; selain itu cukup konfirmasi. */
  async function requestMove(id:string,stage:RequestStage,presetDate?:string){
    const r=requests.find(x=>x.id===id);if(!r||!canManage||publicView)return;
    const from=requestStage(r);
    if(from===stage&&!presetDate)return;
    const needPlan=stageNeedsPic(stage)&&(from==="waiting"||from==="canceled"||!r.pic_id||!r.scheduled_date);
    if(stage==="canceled"||needPlan||presetDate){setPic(r.pic_id??"");setDate(presetDate??r.scheduled_date??today);setNote("");setSelected(null);setStageTo({id,stage});return;}
    if(!await askConfirm(`Pindahkan "${r.title}" ke ${REQUEST_STAGE_LABEL[stage]}?`))return;
    await moveStage(id,stage);
  }
  function startDrag(e:React.DragEvent,id:string){if(!canManage||publicView||busy.current){e.preventDefault();return;}e.dataTransfer.setData("text/request-id",id);e.dataTransfer.effectAllowed="move";setDragId(id);setDropGroup(null);}
  function endDrag(){setDragId(null);setDropGroup(null);}
  function boardOver(e:React.DragEvent,id:string){if(canManage&&!publicView&&dragId){e.preventDefault();e.dataTransfer.dropEffect="move";setDropGroup(id);}}
  function boardLeave(e:React.DragEvent,id:string){if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDropGroup(old=>old===id?null:old);}
  function boardDrop(e:React.DragEvent,stage:RequestStage){
    e.preventDefault();
    const requestId=e.dataTransfer.getData("text/request-id");endDrag();
    if(!canManage||publicView||!requestId)return;
    void requestMove(requestId,stage);
  }
  function drop(e:React.DragEvent,day:string){e.preventDefault();endDrag();const id=e.dataTransfer.getData("text/request-id");const r=requests.find(x=>x.id===id);if(!canManage||!r)return;const st=requestStage(r);if(st==="dealdone"||st==="canceled")return;setPic(r.pic_id??"");setDate(day);setNote("");setStageTo({id,stage:st==="waiting"?"progress":st});}
  const first=new Date(`${month}-01T00:00:00Z`);const start=addDays(`${month}-01`,-((first.getUTCDay()+6)%7));const last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
  const end=addDays(last.toISOString().slice(0,10),6-((last.getUTCDay()+6)%7));const days:string[]=[];for(let d=start;d<=end;d=addDays(d,1))days.push(d);
  const monthLabel=new Intl.DateTimeFormat("id-ID",{month:"long",year:"numeric",timeZone:"UTC"}).format(first);
  const shift=(delta:number)=>{const d=new Date(first);d.setUTCMonth(d.getUTCMonth()+delta);setMonth(d.toISOString().slice(0,7));};
  const planned=calendarRows.filter(r=>r.scheduled_date&&requestStage(r)!=="canceled");
  const resetLimits=()=>setLimits({});
  function selectSummary(id:string){setTab("request");setStatus(s=>s===id?"semua":id);setSelected(null);resetLimits();}
  const body=<div className="min-w-0 space-y-4">
    <PageHeader title={publicView?"Tracking Request":"Request"} indicator={<PreviewIndicator>{writable?"OPERASIONAL":publicView?"PREVIEW · READ ONLY":"PREVIEW · SIMULASI"}</PreviewIndicator>} action={<>

      {publicView&&<Button size="sm" variant="secondary" aria-label="Ganti tema" onClick={()=>setTheme(t=>t==="light"?"dark":"light")}>{theme==="dark"?<Sun className="size-4"/>:<Moon className="size-4"/>}</Button>}
    </>}/>
    <div className="grid min-w-0 grid-cols-2 items-stretch gap-3 md:grid-cols-3 2xl:grid-cols-[repeat(5,minmax(0,1fr))_minmax(156px,0.85fr)] xl:grid-cols-[repeat(5,minmax(0,1fr))_minmax(146px,0.85fr)]">
      <Summary rows={boardRows} active={status} onSelect={selectSummary}/>
      <div className="col-span-2 flex min-w-0 flex-row gap-2 self-stretch md:col-span-1 md:flex-col">
        {!publicView&&<Button asChild variant="secondary" className="h-auto min-h-10 w-full flex-1 border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-[13px] font-semibold hover:bg-[var(--s3-soft)]"><Link href="/preview-dashboard/request-tracking-v3">Link Tracking</Link></Button>}
        <Button asChild variant="primary" className="h-auto min-h-10 w-full flex-1 whitespace-normal px-2 text-center text-[13px] font-semibold"><Link href="/form-request"><Plus className="size-4"/>Isi Form Request</Link></Button>
      </div>
    </div>
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-3">
      {!publicView&&isMarketing&&<div className="s3-nested flex flex-wrap gap-1 p-1">{(["request","kalender"] as const).map(t=><Button key={t} size="sm" variant={tab===t?"secondary":"ghost"} className={tab===t?"bg-[var(--s3-card)] shadow-sm":""} onClick={()=>{setTab(t);setSelected(null);resetLimits()}}>{t==="request"?"Request":"Kalender"}</Button>)}</div>}
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2"><div className="relative w-full sm:w-44"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-[var(--s3-muted)]"/><Input aria-label="Cari request" value={query} placeholder="Cari request" className="h-10 pl-9" onChange={e=>{setQuery(e.target.value);resetLimits()}}/></div><div className="w-full sm:w-44"><Filter label="Filter divisi" value={division} options={divisions} onChange={v=>{setDivision(v);resetLimits()}}/></div></div>
    </div>
    {!publicView&&<div className="grid min-w-0 grid-cols-2 items-end gap-2 md:grid-cols-3 xl:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.35fr)_auto]">
      <Filter label="Filter PIC" value={picF} options={[{value:"semua",label:"Semua PIC"},{value:"__none",label:"Belum ada PIC"},...picNames.map(n=>({value:n,label:n}))]} onChange={v=>{setPicF(v);resetLimits()}}/>
      {types.length>0&&<Filter label="Filter jenis request" value={typeF} options={[{value:"semua",label:"Semua jenis"},...types.map(t=>({value:t,label:t}))]} onChange={v=>{setTypeF(v);resetLimits()}}/>}
      <Filter label="Filter prioritas" value={prioF} options={[{value:"semua",label:"Semua prioritas"},{value:"mendesak",label:"Mendesak"},{value:"tinggi",label:"Tinggi"},{value:"normal",label:"Normal"}]} onChange={v=>{setPrioF(v);resetLimits()}}/>
       {tab==="request"&&<Filter label="Periode request masuk" value={period} options={trackingPeriodOptions(tracking,today,"masuk")} onChange={v=>{setPeriod(v);resetLimits()}}/>}
       <div className="flex flex-wrap items-center justify-end gap-2">{extraActive&&<Button size="sm" variant="ghost" className="h-10" onClick={()=>{resetExtra();resetLimits()}}>Reset filter</Button>}{tab==="request"&&canManage&&<Button size="sm" variant="secondary" className="h-10 whitespace-nowrap" disabled={!writable||saving} onClick={()=>void syncLegacy()}>{saving?"Memproses…":"Sinkronkan sheet"}</Button>}</div>
    </div>}
     {tab==="request"&&publicView&&<div className="flex flex-wrap items-end gap-3"><div className="w-full sm:w-64"><Filter label="Periode Dealdone dan Canceled" value={period} options={trackingPeriodOptions(tracking,today)} onChange={v=>{setPeriod(v);resetLimits()}}/></div><p className={`m-0 text-[12px] ${muted}`}>Periode hanya untuk kolom Dealdone dan Canceled. Waiting List, On Progress, dan Revision selalu tampil semua.</p></div>}
    {notice&&<p role="status" className="s3-nested p-3 text-xs">{notice}</p>}

    {tab==="request"&&<div className="min-w-0 overflow-x-auto"><div className={status!=="semua"?"grid max-w-[380px] grid-cols-1 items-stretch gap-3":"grid grid-cols-1 items-stretch gap-3 md:min-w-[1080px] md:grid-cols-5"}>{STAGES.filter(g=>status==="semua"||g.id===status).map(g=>{const items=sortRows(g.id,boardRows.filter(r=>requestStage(r)===g.id));const full=(id:string)=>reqById.get(id);return <section key={g.id} aria-label={g.label} onDragOver={e=>boardOver(e,g.id)} onDragLeave={e=>boardLeave(e,g.id)} onDrop={e=>boardDrop(e,g.id)} className={`s3-nested min-w-0 space-y-3 p-3 md:min-h-[300px] ${dropGroup===g.id?"!border-[var(--s3-brand)] !bg-[var(--s3-soft)]":""}`}><div className="flex items-center gap-2 px-1"><span className="size-2 rounded-full" style={{background:g.color}}/><h2 className="text-[13px] font-bold">{g.label}</h2><span className={`ml-auto text-xs ${muted}`}>{items.length}</span></div>{items.slice(0,limits[g.id]??12).map(r=>{const f=full(r.id);return <Card key={r.id} className={`space-y-3 rounded-[14px] p-3.5 ${r.id===initialRequestId?"ring-2 ring-[var(--s3-brand)]":""} ${canManage&&!publicView&&f?"cursor-grab active:cursor-grabbing":""} ${dragId===r.id?"opacity-50":""}`} draggable={canManage&&!publicView&&!!f} onDragStart={e=>startDrag(e,r.id)} onDragEnd={endDrag}><button className="s3-focus block w-full cursor-pointer text-left" data-open-href={publicView?undefined:`/preview-dashboard/request-v3/${r.id}?tampilan=halaman${theme==="dark"?"&tema=gelap":""}`} onClick={()=>open(r.id)}><div className="flex items-center justify-between gap-2 text-[11px]"><span className={`min-w-0 truncate ${muted}`}>{r.division}{f?.request_type?` · ${f.request_type}`:""}</span>{f&&f.priority!=="normal"&&<span className="shrink-0" style={{color:f.priority==="mendesak"?"var(--s3-bad)":"var(--s3-warn)"}}>{f.priority==="mendesak"?"Mendesak":"Tinggi"}</span>}</div><h3 className="mt-2 line-clamp-3 text-[14px] font-semibold leading-snug" title={r.title}>{r.title}</h3><div className={`mt-2 flex items-center gap-1.5 text-xs ${muted}`}><CalendarDays className="size-3.5"/>{r.requested_deadline?"Deadline "+formatDate(r.requested_deadline):"Tanpa deadline"}</div>{r.scheduled_date&&g.id!=="canceled"&&<p className={`mt-1 text-xs ${muted}`}>Jadwal {formatDate(r.scheduled_date)}</p>}{!publicView&&projectProgress[r.id]!==undefined&&<div className="mt-3 flex items-center gap-2"><div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-action)]" style={{width:projectProgress[r.id]+"%"}}/></div><span className="text-[11px] tabular-nums">{projectProgress[r.id]}%</span></div>}<div className="mt-3 flex items-center gap-2 border-t border-[var(--s3-border)] pt-3"><Avatar name={r.pic_name??"Belum ada PIC"} src={publicView?null:members.find(m=>m.nickname===r.pic_name)?.avatar_url} size={23}/><span className="min-w-0 flex-1 truncate text-[12px]">{r.pic_name??"Belum ada PIC"}</span><Ellipsis className="size-4 shrink-0 text-[var(--s3-muted)]"/></div></button></Card>})}{!items.length&&<p className={`p-3 text-center text-xs ${muted}`}>Belum ada request</p>}{items.length>(limits[g.id]??12)&&<Button size="sm" variant="secondary" className="w-full" onClick={()=>setLimits(o=>({...o,[g.id]:(o[g.id]??12)+12}))}>Tampilkan lagi · {items.length-(limits[g.id]??12)}</Button>}</section>})}</div></div>}
    {(tab==="kalender"||publicView)&&<Card className="min-w-0 space-y-3 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle>Kalender Request</CardTitle><div className="flex items-center gap-2"><Button size="sm" variant="ghost" aria-label="Bulan sebelumnya" onClick={()=>shift(-1)}><ChevronLeft className="size-4"/></Button><span className="text-[13px] font-semibold capitalize">{monthLabel}</span><Button size="sm" variant="ghost" aria-label="Bulan berikutnya" onClick={()=>shift(1)}><ChevronRight className="size-4"/></Button><Button size="sm" variant="secondary" onClick={()=>setMonth(today.slice(0,7))}>Bulan ini</Button></div></div>
    <div className="grid gap-2 md:hidden">{planned.filter(r=>r.scheduled_date?.startsWith(month)).map(r=><Button key={r.id} variant="secondary" className="h-auto justify-start whitespace-normal p-3 text-left" onClick={()=>open(r.id)}>{formatDate(r.scheduled_date!)} · {r.title} · {r.pic_name??"—"}</Button>)}</div><div className="hidden overflow-hidden rounded-xl border border-[var(--s3-border)] md:grid md:grid-cols-7">{["Sen","Sel","Rab","Kam","Jum","Sab","Min"].map(d=><div key={d} className="bg-[var(--s3-nested)] p-2 text-xs font-semibold text-[var(--s3-muted)]">{d}</div>)}{days.map(d=><div key={d} className={`min-h-24 min-w-0 border-r border-t border-[var(--s3-border)] p-1.5 ${d.startsWith(month)?"":"bg-[var(--s3-nested)]"}`} onDragOver={e=>{if(canManage&&tab==="kalender")e.preventDefault()}} onDrop={e=>{if(tab==="kalender")drop(e,d)}}><div className={`mb-1 text-xs font-semibold ${d===today?"text-[var(--s3-action-text)]":muted}`}>{Number(d.slice(8))}</div>{planned.filter(r=>r.scheduled_date===d).map(r=><button key={r.id} className="s3-focus mb-1 block w-full rounded-md bg-[var(--s3-soft)] p-1.5 text-left text-[11px] text-[var(--s3-action-text)]" onClick={()=>open(r.id)}><span className="block line-clamp-2 font-semibold">{r.title}</span><span className="block truncate">{r.pic_name??"—"}</span></button>)}</div>)}</div>{!planned.some(r=>r.scheduled_date?.startsWith(month))&&<p className={`text-xs ${muted}`}>Belum ada jadwal untuk bulan ini.</p>}
    {tab==="kalender"&&canManage&&<div className="space-y-2"><h3 className="text-sm font-semibold">Waiting List</h3><p className={`m-0 text-xs ${muted}`}>Geser ke tanggal untuk mulai dikerjakan (pilih PIC).</p><div className="flex flex-wrap gap-2">{sortRows("waiting",calendarRows.filter(r=>requestStage(r)==="waiting")).filter(r=>reqById.has(r.id)).map(r=><button key={r.id} draggable onDragStart={e=>e.dataTransfer.setData("text/request-id",r.id)} onClick={()=>open(r.id)} className="s3-focus max-w-[260px] cursor-grab truncate rounded-lg border border-[var(--s3-border)] bg-[var(--s3-nested)] px-3 py-2 text-xs font-semibold" title={r.title}>{r.title}</button>)}</div></div>}</Card>}
    <Dialog open={!!current} onOpenChange={v=>{if(!v&&!busy.current)setSelected(null)}}><DialogContent open={!!current} title={current?.title??"Detail Request"} description={current?.division} size="lg" className="lg:w-[720px]">{current&&<div className="space-y-4">{writable&&notice&&<p role="status" className="s3-nested p-2 text-xs">{notice}</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[{n:"Masuk",v:current.received_on?formatDate(current.received_on):"Belum tercatat"},{n:"Deadline",v:current.requested_deadline?formatDate(current.requested_deadline):"—"},{n:"Status",v:REQUEST_STAGE_LABEL[requestStage(current)]},{n:"Jadwal",v:current.scheduled_date?formatDate(current.scheduled_date):"—"},{n:"PIC",v:selectedTracking?.pic_name??(selectedRequest?person(selectedRequest.pic_id):null)??"—"}].map(f=><div key={f.n} className="s3-nested p-3"><p className={`text-xs ${muted}`}>{f.n}</p><p className="mt-1 text-sm font-semibold">{f.v}</p></div>)}</div>
      {current&&<div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(`${window.location.origin}/tracking-request?r=${current.id}`);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{setCopied(false)}}}>{copied?"Link tersalin":"Salin link tracking"}</Button><span className={`text-xs ${muted}`}>Bagikan ke pemohon untuk memantau progres tanpa login.</span></div>}
      {selectedTracking?.status==="selesai"&&<p className="text-xs">Selesai: {selectedTracking.completed_at?formatDate(selectedTracking.completed_at):"Belum tercatat"}</p>}
      {(!selectedRequest||!isMarketing||publicView)&&<div className="s3-nested space-y-2 p-3"><h3 className="text-sm font-bold">Brief lengkap</h3><p className="text-xs text-[var(--s3-muted)]">{publicView||!isMarketing?"Brief dan file bahan tersedia di workspace internal untuk tim Marketing yang memiliki akses.":"Detail brief belum tersedia pada data request ini."}</p>{publicView&&<Button asChild variant="secondary" size="sm"><Link href={`/preview-dashboard/request-v3?r=${encodeURIComponent(current.id)}`}>Buka workspace internal</Link></Button>}</div>}
      {selectedRequest&&isMarketing&&!publicView&&<><div className="flex flex-wrap items-start justify-between gap-2"><p className={`m-0 text-xs ${muted}`}>Dokumen request (isi, komentar, QC) ada di halaman request.</p><Button asChild variant="secondary" size="sm"><Link href={`/preview-dashboard/request-v3/${selectedRequest.id}${theme==="dark"?"?tema=gelap":""}`}>Buka halaman request</Link></Button></div><div className="space-y-1"><h3 className="text-sm font-bold">Informasi pemohon</h3><p className="text-sm">{selectedRequest.requester_name||"Belum tercatat"} · {selectedRequest.division}</p><p className={`text-xs ${muted}`}>{[selectedRequest.requester_email,selectedRequest.requester_phone].filter(Boolean).join(" · ")||"Kontak belum tercatat"}</p><p className={`text-xs ${muted}`}>{[selectedRequest.request_type,selectedRequest.deliverable,selectedRequest.priority].filter(Boolean).join(" · ")}</p></div><div className="grid grid-cols-2 gap-3 text-sm"><div>Jumlah: {selectedRequest.quantity||"—"}</div><div>Tujuan: {selectedRequest.purpose||"—"}</div></div><div><h3 className="text-sm font-bold">Brief lengkap</h3><p className="mt-2 whitespace-pre-wrap text-sm">{selectedRequest.brief?.trim()||"Brief belum tercatat pada request ini."}</p></div>{[{label:"Buka referensi",url:selectedRequest.reference_url},{label:"Buka file bahan",url:selectedRequest.reference_file_url},{label:"Buka hasil",url:selectedRequest.result_url}].filter(x=>/^https?:\/\//i.test(x.url)).map(x=><a key={x.label} href={x.url} target="_blank" rel="noopener noreferrer" className="block text-sm text-[var(--s3-action-text)] underline">{x.label}</a>)}{selectedRequest.review_note&&<p className="s3-nested p-3 text-sm">{selectedRequest.review_note}</p>}
      {canManage&&<div className="space-y-2 border-t border-[var(--s3-border)] pt-3"><h3 className="text-sm font-bold">Status request</h3><div className="flex flex-wrap items-center gap-2"><div className="w-full sm:w-56"><Filter label="Pindah status" value={requestStage(selectedRequest)} onChange={v=>void requestMove(selectedRequest.id,v as RequestStage)} options={STAGES.map(g=>({value:g.id,label:g.label}))}/></div>{stageNeedsPic(requestStage(selectedRequest))&&<Button size="sm" variant="secondary" disabled={saving} onClick={()=>{setPic(selectedRequest.pic_id??"");setDate(selectedRequest.scheduled_date??today);setSelected(null);setStageTo({id:selectedRequest.id,stage:requestStage(selectedRequest)})}}>Ubah PIC & jadwal</Button>}</div></div>}</>}
    </div>}</DialogContent></Dialog>
    <Dialog open={!!stageTo} onOpenChange={v=>{if(!v&&!busy.current)setStageTo(null)}}><DialogContent open={!!stageTo} title={stageTo?`Pindah ke ${REQUEST_STAGE_LABEL[stageTo.stage]}`:"Pindah status"} description={requests.find(r=>r.id===stageTo?.id)?.title}>{stageTo&&<div className="space-y-3">{stageTo.stage==="canceled"?<><label className="block text-sm font-semibold" htmlFor="alasan-cancel">Alasan (opsional, ikut dikirim ke email pemohon)</label><textarea id="alasan-cancel" value={note} onChange={e=>setNote(e.target.value)} rows={3} maxLength={2000} className="s3-focus w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 text-sm"/></>:<><p className={`m-0 text-xs ${muted}`}>Pilih siapa yang mengerjakan dan tanggal pengerjaannya. Request masuk ke kalender dan project PIC.</p><div className="grid gap-2 sm:grid-cols-2"><Select value={pic||undefined} onValueChange={setPic}><SelectTrigger aria-label="PIC" className="w-full"><SelectValue placeholder="Pilih PIC"/></SelectTrigger><SelectContent>{members.filter(m=>m.active).map(m=><SelectItem key={m.id} value={m.id}>{m.nickname}</SelectItem>)}</SelectContent></Select><DateField ariaLabel="Tanggal pengerjaan" clearable={false} value={date} onChange={setDate}/></div></>}{notice&&<p role="status" className="s3-nested p-2 text-xs">{notice}</p>}<div className="flex justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={()=>setStageTo(null)}>Batal</Button><Button variant={stageTo.stage==="canceled"?"danger":"primary"} disabled={saving||(stageTo.stage!=="canceled"&&(!pic||!date))} onClick={()=>void moveStage(stageTo.id,stageTo.stage,stageTo.stage==="canceled"?{note}:{pic,date})}>{saving?"Menyimpan…":stageTo.stage==="canceled"?"Batalkan request":"Simpan"}</Button></div></div>}</DialogContent></Dialog>
  </div>;
  if(embedded)return body;
  return publicView?<main data-spv3={theme} className="min-h-dvh bg-[var(--s3-canvas)] px-4 py-6 text-[var(--s3-text)] sm:px-6"><div className="mx-auto max-w-[1440px]">{body}</div></main>:<AppShell role={me?.role} teamSlug={teamSlug} activeHref="/request" initialTheme={initialTheme}>{body}</AppShell>;
}
