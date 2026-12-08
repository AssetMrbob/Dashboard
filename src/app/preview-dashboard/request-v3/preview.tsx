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
import { matchesTrackingPeriod, trackingPeriodOptions, type TrackingDateKind } from "@/lib/request-tracking-period";
import { REQUEST_STATUS_LABEL, REVIEW_STATUS_LABEL, type MarketingRequest, type RequestStatus, type RequestTracking, type ReviewStatus } from "@/lib/requests";
import type { Profile } from "@/lib/types";

const GROUPS = [
  { id: "waiting", label: "Waiting", color: "var(--s3-muted)" },
  { id: "dikerjakan", label: "On Progress", color: "var(--s3-brand)" },
  { id: "revisi", label: "Revision", color: "var(--s3-warn)" },
  { id: "selesai", label: "Deal Done", color: "var(--s3-ok)" },
] as const;
const SUMMARY_GROUPS = [...GROUPS, { id: "ditolak", label: "Ditolak", color: "var(--s3-bad)" }] as const;
const QUEUE = [
  { id: "menunggu", label: "Crosscheck", color: "var(--s3-warn)" },
  { id: "perlu_info", label: "Perlu tindak lanjut", color: "var(--s3-warn)" },
  { id: "disetujui", label: "Siap dijadwalkan", color: "var(--s3-brand)" },
  { id: "ditolak", label: "Ditolak", color: "var(--s3-bad)" },
] as const;
const group = (r: RequestTracking) => r.review_status === "ditolak" ? "ditolak" : r.status === "antrian" || r.status === "dijadwalkan" ? "waiting" : r.status;
const reviewGroup = (r: MarketingRequest) => r.review_status;
const muted = "text-[var(--s3-muted)]";
type Option = {value:string;label:string};
function Filter({ label, value, onChange, options }: {label:string;value:string;onChange:(v:string)=>void;options:Option[]}) {
  return <Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label} className="h-10 w-full min-w-0 text-[12px] [&>span]:truncate"><SelectValue /></SelectTrigger><SelectContent className="max-w-[calc(100vw-32px)]">{options.map(o=><SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select>;
}
function Summary({rows,active,onSelect}:{rows:RequestTracking[];active:string;onSelect:(id:string)=>void}) {
  return <>{SUMMARY_GROUPS.map(g=>{
    const count=rows.filter(r=>group(r)===g.id).length;
    const pct=rows.length?count/rows.length*100:0;
    return <Card key={g.id} className={`min-w-0 overflow-hidden transition-colors ${active===g.id?"!border-[var(--s3-brand)] ring-1 ring-[var(--s3-brand)]":""}`}><button type="button" aria-pressed={active===g.id} aria-label={`Filter ${g.label}, ${count} request`} onClick={()=>onSelect(g.id)} className={`s3-focus grid h-full w-full min-w-0 cursor-pointer grid-rows-[auto_56px] content-center gap-2 px-2 py-3 transition-colors sm:px-3 hover:bg-[var(--s3-soft)] hover:text-[var(--s3-action-text)] active:bg-[var(--s3-soft)] ${active===g.id?"bg-[var(--s3-soft)] text-[var(--s3-action-text)]":""}`}>
      <span className="min-w-0 text-center text-[clamp(15px,1.25vw,21px)] font-extrabold uppercase leading-tight tracking-tight">{g.label}</span>
      <div className="mx-auto grid w-full max-w-[148px] min-w-0 grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] items-center gap-1 sm:gap-2">
        <strong className="s3-tnum min-w-0 text-center text-[32px] font-medium leading-none tracking-tight">{count.toLocaleString("id-ID")}</strong>
        <span aria-hidden="true" className="h-11 w-px bg-[var(--s3-border)]"/>
        <div className="flex min-w-0 items-center justify-center"><CircularProgress value={count} total={rows.length} label={g.label} size={56} stroke={6} color={g.color} hint={false} center={<span className="s3-tnum text-[12px] font-bold leading-none">{Math.round(pct)}%</span>} /></div>
      </div>
    </button></Card>;
  })}</>;
}

type Props={me?:Profile;teamSlug?:string;isMarketing:boolean;canManage:boolean;initialRequestId:string|null;today:string;requests:MarketingRequest[];tracking:RequestTracking[];members:Profile[];initialTheme:"light"|"dark";publicView?:boolean;operational?:boolean};
export function RequestPreview({me,teamSlug,isMarketing,canManage,initialRequestId,today,requests:initialRequests,tracking:initialTracking,members,initialTheme,publicView=false,operational=false}:Props){
  const writable=canOperateRequest(operational,publicView,canManage,!!me);
  const router=useRouter();
  const busy=useRef(false);
  const [saving,setSaving]=useState(false);
  const [requests,setRequests]=useState(initialRequests);
  const [tracking,setTracking]=useState(initialTracking);
  const [tab,setTab]=useState<"antrean"|"kalender"|"tracking">(isMarketing&&!publicView?"antrean":"tracking");
  const [division,setDivision]=useState("semua");
  const [query,setQuery]=useState("");
  // Filter tambahan untuk tracking: PIC, jenis request, prioritas, rentang deadline.
  const [picF,setPicF]=useState("semua");
  const [typeF,setTypeF]=useState("semua");
  const [prioF,setPrioF]=useState("semua");
  const [dlFrom,setDlFrom]=useState("");
  const [dlTo,setDlTo]=useState("");
  const [status,setStatus]=useState("semua");
  const focused=initialTracking.find(r=>r.id===initialRequestId);
  const [period,setPeriod]=useState(focused?focused.received_on?.slice(0,7)??"semua":today.slice(0,7));
  const [kind,setKind]=useState<TrackingDateKind>("masuk");
  const [month,setMonth]=useState(today.slice(0,7));
  const [selected,setSelected]=useState<string|null>(initialRequestId);
  const [copied,setCopied]=useState(false);
  const [pic,setPic]=useState(initialRequests.find(r=>r.id===initialRequestId)?.pic_id??"");
  const [date,setDate]=useState(initialRequests.find(r=>r.id===initialRequestId)?.scheduled_date??"");
  const [note,setNote]=useState(initialRequests.find(r=>r.id===initialRequestId)?.review_note??"");
  const [notice,setNotice]=useState("");
  const [dragId,setDragId]=useState<string|null>(null);
  const [dropGroup,setDropGroup]=useState<string|null>(null);
  const [limits,setLimits]=useState<Record<string,number>>({});
  const [theme,setLocalTheme]=useState(initialTheme);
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
  const extraActive=picF!=="semua"||typeF!=="semua"||prioF!=="semua"||!!dlFrom||!!dlTo;
  const resetExtra=()=>{setPicF("semua");setTypeF("semua");setPrioF("semua");setDlFrom("");setDlTo("");};
  const match=(r:{id?:string;title:string;division:string;requested_deadline?:string|null;pic_name?:string|null;pic_id?:string|null},name="")=>{
    if(!((division==="semua"||r.division===division)&&(!query||`${r.title} ${r.division} ${name}`.toLowerCase().includes(query.toLowerCase()))))return false;
    const full=r.id?reqById.get(r.id):undefined;
    const picName=r.pic_name??(r.pic_id?members.find(m=>m.id===r.pic_id)?.nickname:undefined)??(full?.pic_id?members.find(m=>m.id===full.pic_id)?.nickname:undefined)??null;
    if(picF!=="semua"&&(picF==="__none"?!!picName:picName!==picF))return false;
    if(typeF!=="semua"&&(full?.request_type?.trim()??"")!==typeF)return false;
    if(prioF!=="semua"&&(full?.priority??"normal")!==prioF)return false;
    const dl=r.requested_deadline??full?.requested_deadline??null;
    if(dlFrom&&(!dl||dl<dlFrom))return false;
    if(dlTo&&(!dl||dl>dlTo))return false;
    return true;
  };
  const calendarRows=tracking.filter(r=>match(r,r.pic_name??""));
  const periodRows=calendarRows.filter(r=>matchesTrackingPeriod(r,period,kind));
  const filtered=periodRows.filter(r=>status==="semua"||group(r)===status).sort((a,b)=>(kind==="selesai"?b.completed_at??b.created_at:b.received_on??b.created_at).localeCompare(kind==="selesai"?a.completed_at??a.created_at:a.received_on??a.created_at));
  const queue=requests.filter(r=>r.status==="antrian"&&match(r)).sort((a,b)=>({mendesak:0,tinggi:1,normal:2}[a.priority]-{mendesak:0,tinggi:1,normal:2}[b.priority])||(a.requested_deadline??"9999").localeCompare(b.requested_deadline??"9999")||a.created_at.localeCompare(b.created_at));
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
    }catch(err){setNotice(pesanError(err));}finally{busy.current=false;setSaving(false);}
  }
  async function patch(id:string,change:Partial<MarketingRequest>,track:Partial<RequestTracking>){
    if(!canManage||publicView||busy.current)return false;
    if(writable&&me){
      const original=requests.find(r=>r.id===id);
      if(!original||!original.updated_at)return false;
      const scheduling=change.scheduled_date!==undefined;
      if(scheduling&&(!change.scheduled_date||!change.pic_id||!members.some(m=>m.id===change.pic_id&&m.active)||original.review_status!=="disetujui"||original.status==="selesai"))return false;
      if(change.review_status!==undefined&&(original.scheduled_date||original.status!=="antrian"))return false;
      if(!scheduling&&change.status!==undefined&&(original.review_status!=="disetujui"||!original.scheduled_date||!original.pic_id||change.status==="antrian"))return false;
      if(!await askConfirm("Simpan perubahan request?"))return false;
      busy.current=true;setSaving(true);setNotice("");
      let persisted=false;
      let emailSent=false;
      try{
        const db=createClient();
        // Simpan lewat server supaya pemohon mendapat email progres (jadwal, status, crosscheck).
        const post=async(payload:Record<string,unknown>)=>{const response=await fetch("/api/request-progress",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...payload,id,expected:original.updated_at})});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error??"Perubahan gagal disimpan.");return Boolean(result.emailSent);};
        if(scheduling)emailSent=await post({action:"plan",date:change.scheduled_date,pic:change.pic_id});
        else if(change.review_status!==undefined&&change.review_status!=="menunggu")emailSent=await post({action:"review",review:change.review_status,note:change.review_note??original.review_note??""});
        else if(change.status!==undefined)emailSent=await post({action:"status",status:change.status});
        else{
          const payload=change.review_status!==undefined?{review_status:change.review_status,review_note:change.review_note??original.review_note,reviewed_by:me.id,reviewed_at:new Date().toISOString()}:{status:change.status};
          const result=await db.from("marketing_requests").update(payload).eq("id",id).eq("updated_at",original.updated_at).select("id").single();
          if(result.error||!result.data)throw result.error??new Error("Request berubah atau tidak dapat diakses.");
        }
        persisted=true;
        const [actual,publicRow]=await Promise.all([db.from("marketing_requests").select("*").eq("id",id).single<MarketingRequest>(),db.from("marketing_request_tracking").select("*").eq("id",id).single<RequestTracking>()]);
        if(actual.error||publicRow.error||!actual.data||!publicRow.data)throw new Error("Muat ulang untuk melihat hasil tersimpan.");
        const saved=actual.data, tracked=publicRow.data;
        setRequests(old=>old.map(r=>r.id===id?saved:r));setTracking(old=>old.some(r=>r.id===id)?old.map(r=>r.id===id?tracked:r):[tracked,...old]);
        setNotice(emailSent?"Perubahan tersimpan. Email progres terkirim ke pemohon.":"Perubahan request tersimpan.");setSelected(null);return true;
      }catch(err){setNotice((persisted?"Perubahan tersimpan, tetapi pembacaan ulang gagal. ":"Perubahan belum dapat dikonfirmasi. ")+pesanError(err));return false;}
      finally{busy.current=false;setSaving(false);}
    }
    setRequests(old=>old.map(r=>r.id===id?{...r,...change}:r));
    setTracking(old=>old.map(r=>r.id===id?{...r,...track}:r));
    setNotice("Perubahan simulasi lokal — tidak disimpan.");setSelected(null);return true;
  }
  function review(review_status:ReviewStatus){if(selectedRequest)patch(selectedRequest.id,{review_status,review_note:note},{review_status});}
  async function plan(){if(!selectedRequest||selectedRequest.review_status!=="disetujui"||!date||!pic||!members.some(m=>m.id===pic))return;if(await patch(selectedRequest.id,{scheduled_date:date,pic_id:pic,status:"dijadwalkan"},{scheduled_date:date,pic_name:person(pic),status:"dijadwalkan"})){setTab("kalender");setMonth(date.slice(0,7));}}
  function moveStatus(r:MarketingRequest,next:RequestStatus){
    if(!canManage||publicView||r.review_status==="ditolak"||!r.scheduled_date||!r.pic_id||next==="antrian"||r.status===next)return;
    const completed_at=next==="selesai"?(r.completed_at??new Date().toISOString()):null;
    patch(r.id,{status:next,completed_at},{status:next,completed_at});
  }
  function changeStatus(v:string){if(selectedRequest&&["dijadwalkan","dikerjakan","revisi","selesai"].includes(v))moveStatus(selectedRequest,v as RequestStatus);}
  function startDrag(e:React.DragEvent,id:string){if(!canManage||publicView||busy.current){e.preventDefault();return;}e.dataTransfer.setData("text/request-id",id);e.dataTransfer.effectAllowed="move";setDragId(id);setDropGroup(null);}
  function endDrag(){setDragId(null);setDropGroup(null);}
  function boardOver(e:React.DragEvent,id:string){if(canManage&&!publicView&&dragId){e.preventDefault();e.dataTransfer.dropEffect="move";setDropGroup(id);}}
  function boardLeave(e:React.DragEvent,id:string){if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDropGroup(old=>old===id?null:old);}
  function boardDrop(e:React.DragEvent,id:string,board:"queue"|"tracking"){
    e.preventDefault();
    const requestId=e.dataTransfer.getData("text/request-id");endDrag();
    if(!canManage||publicView||!requestId)return;
    const r=requests.find(x=>x.id===requestId);if(!r)return;
    if(board==="queue"){
      if(r.status!=="antrian"||reviewGroup(r)===id)return;
      if(id!=="menunggu"&&id!=="perlu_info"&&id!=="disetujui"&&id!=="ditolak")return;
      const next:ReviewStatus=id;
      if(next==="perlu_info"||next==="ditolak"){open(r.id);setNotice(next==="ditolak"?"Konfirmasi penolakan di detail request.":"Tambahkan catatan lalu pilih Perlu info pada detail request.");return;}
      patch(r.id,{review_status:next},{review_status:next});
    }else{
      if(r.review_status==="ditolak"||id==="ditolak")return;
      if(!r.scheduled_date||!r.pic_id){open(r.id);setNotice("Request harus lolos crosscheck dan memiliki jadwal serta PIC sebelum status pengerjaan diubah.");return;}
      if(id==="waiting"||id==="dikerjakan"||id==="revisi"||id==="selesai")moveStatus(r,id==="waiting"?"dijadwalkan":id);
    }
  }
  function drop(e:React.DragEvent,day:string){e.preventDefault();endDrag();const id=e.dataTransfer.getData("text/request-id");const r=requests.find(x=>x.id===id);if(canManage&&r?.review_status==="disetujui"&&r.status!=="selesai"){open(id);setDate(day);setTab("kalender");}}
  const first=new Date(`${month}-01T00:00:00Z`);const start=addDays(`${month}-01`,-((first.getUTCDay()+6)%7));const last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
  const end=addDays(last.toISOString().slice(0,10),6-((last.getUTCDay()+6)%7));const days:string[]=[];for(let d=start;d<=end;d=addDays(d,1))days.push(d);
  const monthLabel=new Intl.DateTimeFormat("id-ID",{month:"long",year:"numeric",timeZone:"UTC"}).format(first);
  const shift=(delta:number)=>{const d=new Date(first);d.setUTCMonth(d.getUTCMonth()+delta);setMonth(d.toISOString().slice(0,7));};
  const planned=calendarRows.filter(r=>r.scheduled_date&&(tab!=="tracking"||status==="semua"||group(r)===status));
  const resetLimits=()=>setLimits({});
  function selectSummary(id:string){
    const next=tab==="tracking"&&status===id?"semua":id;
    if(tab!=="tracking"){setPeriod("semua");setKind("masuk");}
    else if(next!=="selesai"&&next!=="semua")setKind("masuk");
    setTab("tracking");setStatus(next);setSelected(null);resetLimits();
  }
  const body=<div className="min-w-0 space-y-4">
    <PageHeader title={publicView?"Tracking Request":"Request"} indicator={<PreviewIndicator>{writable?"OPERASIONAL":publicView?"PREVIEW · READ ONLY":"PREVIEW · SIMULASI"}</PreviewIndicator>} action={<>

      {publicView&&<Button size="sm" variant="secondary" aria-label="Ganti tema" onClick={()=>setTheme(t=>t==="light"?"dark":"light")}>{theme==="dark"?<Sun className="size-4"/>:<Moon className="size-4"/>}</Button>}
    </>}/>
    <div className="grid min-w-0 grid-cols-2 items-stretch gap-3 md:grid-cols-3 2xl:grid-cols-[repeat(5,minmax(0,1fr))_minmax(156px,0.85fr)] xl:grid-cols-[repeat(5,minmax(0,1fr))_minmax(146px,0.85fr)]">
      <Summary rows={tab==="tracking"?periodRows:calendarRows} active={tab==="tracking"?status:"semua"} onSelect={selectSummary}/>
      <div className="flex min-w-0 flex-col self-stretch gap-2">
        {!publicView&&<Button asChild variant="secondary" className="h-auto min-h-10 w-full flex-1 border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-[13px] font-semibold hover:bg-[var(--s3-soft)]"><Link href="/preview-dashboard/request-tracking-v3">Link Tracking</Link></Button>}
        <Button asChild variant="primary" className="h-auto min-h-10 w-full flex-1 whitespace-normal px-2 text-center text-[13px] font-semibold"><Link href="/form-request"><Plus className="size-4"/>Isi Form Request</Link></Button>
      </div>
    </div>
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-3">
      {!publicView&&<div className="s3-nested flex flex-wrap gap-1 p-1">{(isMarketing?["antrean","kalender","tracking"] as const:["tracking"] as const).map(t=><Button key={t} size="sm" variant={tab===t?"secondary":"ghost"} className={tab===t?"bg-[var(--s3-card)] shadow-sm":""} onClick={()=>{setTab(t);setStatus("semua");setSelected(null);resetLimits()}}>{t==="antrean"?"Request Masuk":t==="kalender"?"Kalender":"Tracking"}</Button>)}</div>}
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2"><div className="relative w-full sm:w-44"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-[var(--s3-muted)]"/><Input aria-label="Cari request" value={query} placeholder="Cari request" className="h-10 pl-9" onChange={e=>{setQuery(e.target.value);resetLimits()}}/></div><div className="w-full sm:w-44"><Filter label="Filter divisi" value={division} options={divisions} onChange={v=>{setDivision(v);resetLimits()}}/></div></div>
    </div>
    {!publicView&&<div className="grid min-w-0 grid-cols-2 items-end gap-2 md:grid-cols-3 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
      <Filter label="Filter PIC" value={picF} options={[{value:"semua",label:"Semua PIC"},{value:"__none",label:"Belum ada PIC"},...picNames.map(n=>({value:n,label:n}))]} onChange={v=>{setPicF(v);resetLimits()}}/>
      {types.length>0&&<Filter label="Filter jenis request" value={typeF} options={[{value:"semua",label:"Semua jenis"},...types.map(t=>({value:t,label:t}))]} onChange={v=>{setTypeF(v);resetLimits()}}/>}
      <Filter label="Filter prioritas" value={prioF} options={[{value:"semua",label:"Semua prioritas"},{value:"mendesak",label:"Mendesak"},{value:"tinggi",label:"Tinggi"},{value:"normal",label:"Normal"}]} onChange={v=>{setPrioF(v);resetLimits()}}/>
      <label className={`flex min-w-0 flex-col gap-1 text-[11px] ${muted}`}>Deadline dari<DateField value={dlFrom} onChange={v=>{setDlFrom(v);resetLimits()}} ariaLabel="Deadline dari" placeholder="Semua"/></label>
      <label className={`flex min-w-0 flex-col gap-1 text-[11px] ${muted}`}>Deadline sampai<DateField value={dlTo} onChange={v=>{setDlTo(v);resetLimits()}} ariaLabel="Deadline sampai" placeholder="Semua" min={dlFrom||undefined}/></label>
      {extraActive&&<Button size="sm" variant="ghost" className="h-10" onClick={()=>{resetExtra();resetLimits()}}>Reset filter</Button>}
    </div>}
    {tab==="tracking"&&<><div className="grid min-w-0 gap-2 sm:grid-cols-3"><Filter label="Status tracking" value={status} options={[{value:"semua",label:"Semua status"},...SUMMARY_GROUPS.map(g=>({value:g.id,label:g.label}))]} onChange={v=>{setStatus(v);if(v!=="selesai")setKind("masuk");resetLimits()}}/><Filter label="Jenis tanggal" value={kind} options={[{value:"masuk",label:"Tanggal masuk"},{value:"selesai",label:"Tanggal selesai"}]} onChange={v=>{setKind(v as TrackingDateKind);if(v==="selesai")setStatus("selesai");resetLimits()}}/><Filter label="Filter periode" value={period} options={trackingPeriodOptions(tracking,today)} onChange={v=>{setPeriod(v);resetLimits()}}/></div><p className={`text-[12px] ${muted}`}>Berdasarkan tanggal {kind==="masuk"?"masuk":"selesai"}. Arsip tanpa tanggal dapat dilihat melalui Semua waktu.{status==="semua"&&periodRows.some(r=>r.review_status==="ditolak")&&<> · Request ditolak tersedia melalui filter <button type="button" className="s3-focus font-semibold text-[var(--s3-action-text)] hover:underline" onClick={()=>selectSummary("ditolak")}>Ditolak</button>.</>}</p></>}
    {notice&&<p role="status" className="s3-nested p-3 text-xs">{notice}</p>}
    {tab==="antrean"&&isMarketing&&<><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-3"><CardTitle>Request Masuk</CardTitle>{canManage&&<span className="text-[11px] text-[var(--s3-muted)]">Geser kartu untuk crosscheck</span>}</div>{canManage&&<Button size="sm" variant="secondary" disabled={!writable||saving} onClick={()=>void syncLegacy()}>{saving?"Memproses…":"Sinkronkan sheet"}</Button>}</div><div className="min-w-0 overflow-x-auto"><div className="grid min-w-[850px] grid-cols-4 items-stretch gap-3">{QUEUE.map(g=>{const items=queue.filter(r=>reviewGroup(r)===g.id);return <section key={g.id} aria-label={g.label} onDragOver={e=>boardOver(e,g.id)} onDragLeave={e=>boardLeave(e,g.id)} onDrop={e=>boardDrop(e,g.id,"queue")} className={`s3-nested min-h-[300px] min-w-0 space-y-3 p-3 ${dropGroup===g.id?"!border-[var(--s3-brand)] !bg-[var(--s3-soft)]":""}`}><div className="flex items-center gap-2 px-1"><span className="size-2 rounded-full" style={{background:g.color}}/><h2 className="text-[13px] font-bold">{g.label}</h2><span className={`ml-auto text-xs ${muted}`}>{items.length}</span></div>{items.slice(0,limits[g.id]??12).map(r=><Card key={r.id} className={`space-y-3 rounded-[14px] p-3.5 ${canManage&&!publicView?"cursor-grab active:cursor-grabbing":""} ${dragId===r.id?"opacity-50":""}`} draggable={canManage&&!publicView} onDragStart={e=>startDrag(e,r.id)} onDragEnd={endDrag}><button className="s3-focus block w-full cursor-pointer text-left" onClick={()=>open(r.id)}><div className="flex items-center justify-between gap-2 text-[11px]"><span className={muted}>{r.division} · {r.request_type||"Request"}</span>{r.priority!=="normal"&&<span style={{color:r.priority==="mendesak"?"var(--s3-bad)":"var(--s3-warn)"}}>{r.priority==="mendesak"?"Mendesak":"Tinggi"}</span>}</div><h3 className="mt-2 text-[14px] font-semibold leading-snug">{r.title}</h3><p className={`mt-2 text-xs ${muted}`}>{r.requested_deadline?"Deadline "+formatDate(r.requested_deadline):"Tanpa deadline"}</p><div className="mt-3 flex items-center justify-between gap-1 border-t border-[var(--s3-border)] pt-3 text-[11px]"><span className={muted}>{REVIEW_STATUS_LABEL[r.review_status]}</span><Ellipsis className="size-4 text-[var(--s3-muted)]"/></div></button></Card>)}{!items.length&&<p className={`p-3 text-center text-xs ${muted}`}>Belum ada request</p>}{items.length>(limits[g.id]??12)&&<Button size="sm" variant="secondary" className="w-full" onClick={()=>setLimits(o=>({...o,[g.id]:(o[g.id]??12)+12}))}>Tampilkan lagi</Button>}</section>})}</div></div></>}
    {tab==="tracking"&&<div className="min-w-0 overflow-x-auto"><div className={status==="ditolak"?"grid max-w-[360px] grid-cols-1 items-stretch gap-3":"grid min-w-[850px] grid-cols-4 items-stretch gap-3"}>{(status==="ditolak"?SUMMARY_GROUPS.filter(g=>g.id==="ditolak"):GROUPS).map(g=>{const items=filtered.filter(r=>group(r)===g.id);return <section key={g.id} aria-label={g.label} onDragOver={e=>boardOver(e,g.id)} onDragLeave={e=>boardLeave(e,g.id)} onDrop={e=>boardDrop(e,g.id,"tracking")} className={`s3-nested min-h-[300px] min-w-0 space-y-3 p-3 ${dropGroup===g.id?"!border-[var(--s3-brand)] !bg-[var(--s3-soft)]":""}`}><div className="flex items-center gap-2 px-1"><span className="size-2 rounded-full" style={{background:g.color}}/><h2 className="text-[13px] font-bold">{g.label}</h2><span className={`ml-auto text-xs ${muted}`}>{items.length}</span></div>{items.slice(0,limits[g.id]??12).map(r=><Card key={r.id} className={`space-y-3 rounded-[14px] p-3.5 ${r.id===initialRequestId?"ring-2 ring-[var(--s3-brand)]":""} ${canManage&&!publicView&&requests.some(x=>x.id===r.id&&x.scheduled_date&&x.pic_id)?"cursor-grab active:cursor-grabbing":""} ${dragId===r.id?"opacity-50":""}`} draggable={g.id!=="ditolak"&&canManage&&!publicView&&requests.some(x=>x.id===r.id&&!!x.scheduled_date&&!!x.pic_id)} onDragStart={e=>startDrag(e,r.id)} onDragEnd={endDrag}><button className="s3-focus block w-full cursor-pointer text-left" onClick={()=>open(r.id)}><div className="flex flex-wrap justify-between gap-1 text-[11px]"><span className={muted}>{r.division}</span>{g.id==="waiting"&&<span className="text-[var(--s3-action-text)]">{r.status==="dijadwalkan"?"Terjadwal":REVIEW_STATUS_LABEL[r.review_status]}</span>}</div><h3 className="mt-2 text-[14px] font-semibold leading-snug">{r.title}</h3><div className={`mt-2 flex items-center gap-1.5 text-xs ${muted}`}><CalendarDays className="size-3.5"/>{r.requested_deadline?"Deadline "+formatDate(r.requested_deadline):"Tanpa deadline"}</div><div className="mt-3 flex items-center gap-2 border-t border-[var(--s3-border)] pt-3"><Avatar name={r.pic_name??"Belum ada PIC"} src={publicView?null:members.find(m=>m.nickname===r.pic_name)?.avatar_url} size={23}/><span className="min-w-0 flex-1 truncate text-[12px]">{r.pic_name??"Belum ada PIC"}</span><Ellipsis className="size-4 shrink-0 text-[var(--s3-muted)]"/></div></button></Card>)}{!items.length&&<p className={`p-3 text-center text-xs ${muted}`}>Belum ada request</p>}{items.length>(limits[g.id]??12)&&<Button size="sm" variant="secondary" className="w-full" onClick={()=>setLimits(o=>({...o,[g.id]:(o[g.id]??12)+12}))}>Tampilkan lagi · {items.length-(limits[g.id]??12)}</Button>}</section>})}</div></div>}
    {(tab==="kalender"||tab==="tracking")&&<Card className="min-w-0 space-y-3 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle>Kalender Request</CardTitle><div className="flex items-center gap-2"><Button size="sm" variant="ghost" aria-label="Bulan sebelumnya" onClick={()=>shift(-1)}><ChevronLeft className="size-4"/></Button><span className="text-[13px] font-semibold capitalize">{monthLabel}</span><Button size="sm" variant="ghost" aria-label="Bulan berikutnya" onClick={()=>shift(1)}><ChevronRight className="size-4"/></Button><Button size="sm" variant="secondary" onClick={()=>setMonth(today.slice(0,7))}>Bulan ini</Button></div></div>
    <div className="grid gap-2 md:hidden">{planned.filter(r=>r.scheduled_date?.startsWith(month)).map(r=><Button key={r.id} variant="secondary" className="h-auto justify-start whitespace-normal p-3 text-left" onClick={()=>open(r.id)}>{formatDate(r.scheduled_date!)} · {r.title} · {r.pic_name??"—"}</Button>)}</div><div className="hidden overflow-hidden rounded-xl border border-[var(--s3-border)] md:grid md:grid-cols-7">{["Sen","Sel","Rab","Kam","Jum","Sab","Min"].map(d=><div key={d} className="bg-[var(--s3-nested)] p-2 text-xs font-semibold text-[var(--s3-muted)]">{d}</div>)}{days.map(d=><div key={d} className={`min-h-24 min-w-0 border-r border-t border-[var(--s3-border)] p-1.5 ${d.startsWith(month)?"":"bg-[var(--s3-nested)]"}`} onDragOver={e=>{if(canManage&&tab==="kalender")e.preventDefault()}} onDrop={e=>{if(tab==="kalender")drop(e,d)}}><div className={`mb-1 text-xs font-semibold ${d===today?"text-[var(--s3-action-text)]":muted}`}>{Number(d.slice(8))}</div>{planned.filter(r=>r.scheduled_date===d).map(r=><button key={r.id} className="s3-focus mb-1 block w-full rounded-md bg-[var(--s3-soft)] p-1.5 text-left text-[11px] text-[var(--s3-action-text)]" onClick={()=>open(r.id)}><span className="block line-clamp-2 font-semibold">{r.title}</span><span className="block truncate">{r.pic_name??"—"}</span></button>)}</div>)}</div>{!planned.some(r=>r.scheduled_date?.startsWith(month))&&<p className={`text-xs ${muted}`}>Belum ada jadwal untuk bulan ini.</p>}
    {tab==="kalender"&&canManage&&<div className="space-y-2"><h3 className="text-sm font-semibold">Siap dijadwalkan</h3><div className="flex flex-wrap gap-2">{queue.filter(r=>r.review_status==="disetujui").map(r=><button key={r.id} draggable onDragStart={e=>e.dataTransfer.setData("text/request-id",r.id)} onClick={()=>open(r.id)} className="s3-focus cursor-grab rounded-lg border border-[var(--s3-border)] bg-[var(--s3-nested)] px-3 py-2 text-xs font-semibold">{r.title}</button>)}</div></div>}</Card>}
    <Dialog open={!!current} onOpenChange={v=>{if(!v&&!busy.current)setSelected(null)}}><DialogContent open={!!current} title={current?.title??"Detail Request"} description={current?.division} size="lg" className="lg:w-[720px]">{current&&<div className="space-y-4">{writable&&notice&&<p role="status" className="s3-nested p-2 text-xs">{notice}</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[{n:"Masuk",v:current.received_on?formatDate(current.received_on):"Belum tercatat"},{n:"Deadline",v:current.requested_deadline?formatDate(current.requested_deadline):"—"},{n:"Status",v:REQUEST_STATUS_LABEL[current.status]},{n:"Jadwal",v:current.scheduled_date?formatDate(current.scheduled_date):"—"},{n:"PIC",v:selectedTracking?.pic_name??(selectedRequest?person(selectedRequest.pic_id):null)??"—"},{n:"Crosscheck",v:REVIEW_STATUS_LABEL[current.review_status]}].map(f=><div key={f.n} className="s3-nested p-3"><p className={`text-xs ${muted}`}>{f.n}</p><p className="mt-1 text-sm font-semibold">{f.v}</p></div>)}</div>
      {current&&<div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(`${window.location.origin}/tracking-request?r=${current.id}`);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{setCopied(false)}}}>{copied?"Link tersalin":"Salin link tracking"}</Button><span className={`text-xs ${muted}`}>Bagikan ke pemohon untuk memantau progres tanpa login.</span></div>}
      {selectedTracking?.status==="selesai"&&<p className="text-xs">Selesai: {selectedTracking.completed_at?formatDate(selectedTracking.completed_at):"Belum tercatat"}</p>}
      {(!selectedRequest||!isMarketing||publicView)&&<div className="s3-nested space-y-2 p-3"><h3 className="text-sm font-bold">Brief lengkap</h3><p className="text-xs text-[var(--s3-muted)]">{publicView||!isMarketing?"Brief dan file bahan tersedia di workspace internal untuk tim Marketing yang memiliki akses.":"Detail brief belum tersedia pada data request ini."}</p>{publicView&&<Button asChild variant="secondary" size="sm"><Link href={`/preview-dashboard/request-v3?r=${encodeURIComponent(current.id)}`}>Buka workspace internal</Link></Button>}</div>}
      {selectedRequest&&isMarketing&&!publicView&&<><div className="flex flex-wrap items-start justify-between gap-2"><p className={`m-0 text-xs ${muted}`}>Dokumen request (isi, komentar, QC) ada di halaman request.</p><Button asChild variant="secondary" size="sm"><Link href={`/preview-dashboard/request-v3/${selectedRequest.id}${theme==="dark"?"?tema=gelap":""}`}>Buka halaman request</Link></Button></div><div className="space-y-1"><h3 className="text-sm font-bold">Informasi pemohon</h3><p className="text-sm">{selectedRequest.requester_name||"Belum tercatat"} · {selectedRequest.division}</p><p className={`text-xs ${muted}`}>{[selectedRequest.requester_email,selectedRequest.requester_phone].filter(Boolean).join(" · ")||"Kontak belum tercatat"}</p><p className={`text-xs ${muted}`}>{[selectedRequest.request_type,selectedRequest.deliverable,selectedRequest.priority].filter(Boolean).join(" · ")}</p></div><div className="grid grid-cols-2 gap-3 text-sm"><div>Jumlah: {selectedRequest.quantity||"—"}</div><div>Tujuan: {selectedRequest.purpose||"—"}</div></div><div><h3 className="text-sm font-bold">Brief lengkap</h3><p className="mt-2 whitespace-pre-wrap text-sm">{selectedRequest.brief?.trim()||"Brief belum tercatat pada request ini."}</p></div>{[{label:"Buka referensi",url:selectedRequest.reference_url},{label:"Buka file bahan",url:selectedRequest.reference_file_url},{label:"Buka hasil",url:selectedRequest.result_url}].filter(x=>/^https?:\/\//i.test(x.url)).map(x=><a key={x.label} href={x.url} target="_blank" rel="noopener noreferrer" className="block text-sm text-[var(--s3-action-text)] underline">{x.label}</a>)}{selectedRequest.review_note&&<p className="s3-nested p-3 text-sm">{selectedRequest.review_note}</p>}
      {canManage&&!selectedRequest.scheduled_date&&selectedRequest.status!=="selesai"&&<div className="space-y-2 border-t border-[var(--s3-border)] pt-3"><h3 className="text-sm font-bold">Crosscheck Leader</h3><textarea aria-label="Catatan crosscheck" value={note} onChange={e=>setNote(e.target.value)} rows={2} className="s3-focus w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 text-sm" placeholder="Catatan untuk pemohon"/><div className="flex flex-wrap gap-2"><Button size="sm" variant="danger" disabled={saving} onClick={()=>review("ditolak")}>Tolak</Button><Button size="sm" variant="secondary" disabled={saving} onClick={()=>review("perlu_info")}>Perlu info</Button><Button size="sm" disabled={saving} onClick={()=>review("disetujui")}>Setujui</Button></div></div>}
      {canManage&&selectedRequest.review_status==="disetujui"&&selectedRequest.status!=="selesai"&&<div className="space-y-3 border-t border-[var(--s3-border)] pt-3"><h3 className="text-sm font-bold">Jadwalkan dan tentukan PIC</h3><div className="grid gap-2 sm:grid-cols-2"><Select value={pic||undefined} onValueChange={setPic}><SelectTrigger aria-label="PIC" className="w-full"><SelectValue placeholder="Pilih PIC"/></SelectTrigger><SelectContent>{members.map(m=><SelectItem key={m.id} value={m.id}>{m.nickname}</SelectItem>)}</SelectContent></Select><DateField ariaLabel="Tanggal jadwal" clearable={false} value={date} onChange={setDate}/></div><Button disabled={saving||!date||!pic} onClick={plan}>{saving?"Menyimpan…":writable?"Simpan jadwal":"Simpan jadwal (simulasi)"}</Button><p className="text-xs text-[var(--s3-muted)]">{writable?"Jadwal terhubung ke kalender dan Target Mingguan.":"Jadwal belum dapat disimpan."}</p></div>}
      {canManage&&selectedRequest.scheduled_date&&<Filter label="Perbarui status" value={selectedRequest.status} onChange={changeStatus} options={["dijadwalkan","dikerjakan","revisi","selesai"].map(s=>({value:s,label:REQUEST_STATUS_LABEL[s as RequestStatus]}))}/>}</>}
    </div>}</DialogContent></Dialog>
  </div>;
  return publicView?<main data-spv3={theme} className="min-h-dvh bg-[var(--s3-canvas)] px-4 py-6 text-[var(--s3-text)] sm:px-6"><div className="mx-auto max-w-[1440px]">{body}</div></main>:<AppShell role={me?.role} teamSlug={teamSlug} activeHref="/request" initialTheme={initialTheme}>{body}</AppShell>;
}
