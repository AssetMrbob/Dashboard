"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { canEditTodoScope } from "@/lib/todo-operational";
import { PROJECT_FIELDS } from "@/lib/types";
import { useRouter } from "next/navigation";
import { Archive, ArrowRight, Clock, Ellipsis, Flag, LayoutGrid, List, Plus } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { CircularProgress } from "@/components/spv3/circular-progress";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { projectSummary, projectInsights } from "@/lib/insight";
import { formatDate, diffDays } from "@/lib/date";
import { KIND_LABEL, STATUS_LABEL, type Project, type Profile, type ProjectStatus, type Team } from "@/lib/types";

const COLUMNS: ProjectStatus[] = ["belum_mulai","berjalan","selesai"];
const colors = { belum_mulai: "var(--s3-muted)", berjalan: "var(--s3-brand)", selesai: "var(--s3-ok)" };
const muted = "text-[var(--s3-muted)]";
const fmt = (v: number) => v.toLocaleString("id-ID", { maximumFractionDigits: 1 });
type View = "board" | "table" | "archive";
type Props = { me: Profile; members: Profile[]; teams: Team[]; initial: Project[]; today: string; initialTheme: "light" | "dark"; fixture?: boolean; operational?: boolean };

function Bar({value}: {value:number}) {
  return <div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-brand)] transition-[width] duration-300" style={{width:`${Math.max(0,Math.min(100,value))}%`}} /></div><span className="s3-tnum w-10 text-right text-[12px] font-medium">{value}%</span></div>;
}

export function WeeklyPreview({me,members,teams,initial,today,initialTheme,fixture=false,operational=false}:Props) {
  const router=useRouter();
  const writable=operational&&!fixture;
  const busy=useRef(false);
  const [saving,setSaving]=useState(false);
  const [progressDraft,setProgressDraft]=useState("");
  const [projects,setProjects]=useState(initial);
  const [view,setView]=useState<View>("board");
  const [team,setTeam]=useState("all");
  const [member,setMember]=useState("all");
  const [detail,setDetail]=useState<string|null>(null);
  const [insight,setInsight]=useState(false);
  const [drag,setDrag]=useState<string|null>(null);
  const [newOpen,setNewOpen]=useState(false);
  const [newTitle,setNewTitle]=useState("");
  const [newOwner,setNewOwner]=useState(me.id);
  const [newStatus,setNewStatus]=useState<ProjectStatus>("belum_mulai");
  const [newDeadline,setNewDeadline]=useState("");
  const [message,setMessage]=useState("");
  const visible=useMemo(()=>projects.filter(p=>(team==="all"||p.team_id===team)&&(member==="all"||p.user_id===member)),[projects,team,member]);
  const sum=projectSummary(visible,today);
  const insights=projectInsights(sum);
  const people=members.filter(m=>team==="all"||m.team_id===team);
  const active=visible.filter(p=>!p.archived).sort((a,b)=>(a.deadline??"9999-12-31").localeCompare(b.deadline??"9999-12-31")||a.sort_order-b.sort_order);
  const display=view==="archive"?visible.filter(p=>p.archived):view==="table"?visible:active;
  const selected=projects.find(p=>p.id===detail);
  const myTeam=teams.find(t=>t.id===me.team_id);
  const canEdit=(p:Project)=>canEditTodoScope(me,{id:p.user_id,team_id:p.team_id})&&(!writable||(!p.request_id&&!saving));
  const openDetail=(id:string)=>{if(busy.current)return;const p=projects.find(x=>x.id===id);if(p){setProgressDraft(String(p.progress));setDetail(id);}};
  const owners=members.filter(m=>canEditTodoScope(me,m)&&(!writable||m.active));
  async function update(id:string, patch:Partial<Pick<Project,"status"|"progress"|"archived">>) {
    const p=projects.find(x=>x.id===id);
    if(!p||!canEdit(p)||busy.current)return;
    if(writable){
      if(!p.updated_at)return setMessage("Versi project tidak tersedia. Muat ulang halaman.");
      if(patch.progress!==undefined&&(!Number.isInteger(patch.progress)||patch.progress<0||patch.progress>100))return setMessage("Progress harus bilangan bulat 0–100.");
      if(!window.confirm("Simpan perubahan project ke database aktual?"))return;
      busy.current=true;setSaving(true);setMessage("");
      try{
        const result=await createClient().from("projects").update(patch).eq("id",id).eq("user_id",p.user_id).eq("updated_at",p.updated_at).is("request_id",null).select(PROJECT_FIELDS).single<Project>();
        if(result.error||!result.data)throw result.error??new Error("Project berubah atau tidak dapat diakses.");
        const saved=result.data;
        setProjects(old=>old.map(x=>x.id===id?saved:x));
        setProgressDraft(String(saved.progress));setMessage("Perubahan project tersimpan.");
      }catch(err){setMessage("Project belum tersimpan. "+pesanError(err)+" Muat ulang bila data berubah.");}
      finally{busy.current=false;setSaving(false);}
      return;
    }
    setProjects(old=>old.map(x=>x.id===id?{...x,...patch}:x));
    setMessage("Perubahan simulasi lokal — tidak disimpan ke database.");
  }
  function openNew(status:ProjectStatus="belum_mulai") {
    if(busy.current)return;
    setNewTitle("");setNewOwner(owners.find(m=>m.id===member)?.id??owners.find(m=>m.id===me.id)?.id??owners[0]?.id??"");setNewStatus(status);setNewDeadline("");setNewOpen(true);
  }
  async function create() {
    const owner=owners.find(m=>m.id===newOwner);
    if(!newTitle.trim()||newTitle.trim().length>300||!owner||busy.current)return;
    if(writable){
      if(!window.confirm("Buat project baru pada database aktual?"))return;
      busy.current=true;setSaving(true);setMessage("");
      try{
        const result=await createClient().from("projects").insert({user_id:owner.id,title:newTitle.trim(),status:newStatus,deadline:newDeadline||null}).select(PROJECT_FIELDS).single<Project>();
        if(result.error||!result.data)throw result.error??new Error("Project tidak dikembalikan.");
        const saved=result.data;
        setProjects(old=>[...old,saved]);setNewOpen(false);setTeam("all");setMember("all");setView("board");setMessage("Project baru tersimpan.");
      }catch(err){setMessage("Project belum dibuat. "+pesanError(err));}
      finally{busy.current=false;setSaving(false);}
      return;
    }
    const id=crypto.randomUUID();
    const p:Project={id,user_id:owner.id,team_id:owner.team_id,title:newTitle.trim(),status:newStatus,progress:0,kind:"lainnya",deadline:newDeadline||null,started_at:null,completed_at:null,target_value:null,actual_value:null,target_unit:"",approval:"tidak_perlu",approved_by:null,approved_at:null,icon:"",content:[],source:"preview",archived:false,sort_order:projects.length,created_at:today,updated_at:today};
    setProjects(old=>[...old,p]);setNewOpen(false);setTeam("all");setMember("all");setView("board");setMessage("Project contoh ditambahkan secara lokal.");
  }
  const note=(p:Project)=>{
    if(!p.deadline||p.status==="selesai")return null;
    const n=diffDays(today,p.deadline);
    return n<0?<span className="text-[11px] text-[var(--s3-bad)]">Terlambat {-n} hari</span>:n<=2?<span className="text-[11px] text-[var(--s3-warn)]">{n===0?"Hari ini":`${n} hari lagi`}</span>:null;
  };
  return <AppShell role={me.role} teamSlug={myTeam?.slug} activeHref="/target-mingguan" initialTheme={initialTheme} dataFixture={fixture}>
    <PageHeader title="Weekly Target" indicator={<PreviewIndicator>{fixture?"DATA CONTOH":writable?"OPERASIONAL LOKAL":"DATA AKTUAL · SIMULASI"}</PreviewIndicator>} action={<>{me.role==="super_admin"&&<Button variant="secondary" size="sm" onClick={()=>router.push(`/preview-dashboard/weekly-target-v3${fixture?"":"?mode=fixture"}${document.documentElement.dataset.spv3==="dark"?(fixture?"?":"&")+"tema=gelap":""}`)}>{fixture?"Data aktual":"Data contoh"}</Button>}{owners.length>0&&<Button size="sm" onClick={()=>openNew()}><Plus className="size-4" />Project baru</Button>}</>} />
    {writable&&<p className="s3-nested p-3 text-[12px] text-[var(--s3-warn)]">Perubahan disimpan ke database terhubung. Gunakan project pengujian. Project yang terhubung Marketing Request tetap read-only sampai integrasi Request.</p>}
    <div className="flex flex-wrap items-center gap-2">
      {me.role==="super_admin"&&teams.length>1&&<div className="s3-nested flex flex-wrap gap-1 p-1">{[{id:"all",name:"Semua tim"},...teams].map(t=><Button key={t.id} size="sm" variant={team===t.id?"secondary":"ghost"} className={team===t.id?"bg-[var(--s3-card)] shadow-sm":""} onClick={()=>{setTeam(t.id);setMember("all")}}>{t.name}</Button>)}</div>}
      {members.length>1&&<Select value={member} onValueChange={setMember}><SelectTrigger aria-label="Filter anggota"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Semua anggota</SelectItem>{people.map(p=><SelectItem key={p.id} value={p.id}>{p.nickname}</SelectItem>)}</SelectContent></Select>}
    </div>
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Card className="flex min-w-0 flex-col gap-3 p-4"><h2 className="text-[13px] font-semibold">Target selesai</h2><div className="flex items-center gap-3"><CircularProgress value={sum.selesai} total={sum.active} size={78} stroke={7} hint={false} center={<strong className="s3-tnum text-[16px]">{sum.selesai}/{sum.active}</strong>} /><div className="min-w-0 flex-1 space-y-2">{COLUMNS.map(c=><div key={c} className="flex items-center gap-1.5 text-[11px]"><span className="size-1.5 shrink-0 rounded-full" style={{background:colors[c]}}/><span className={muted}>{STATUS_LABEL[c]}</span><strong className="ml-auto s3-tnum">{active.filter(p=>p.status===c).length}</strong></div>)}</div></div></Card>
      <Card className="flex flex-col gap-3 p-4"><h2 className="text-[13px] font-semibold">Rata-rata progress</h2><strong className="s3-tnum text-[30px] leading-none">{sum.active?sum.avgProgress+"%":"—"}</strong>{sum.active>0&&<Bar value={sum.avgProgress}/>}<p className={`mt-auto text-[12px] ${muted}`}>Semua target aktif</p></Card>
      <Card className="flex flex-col gap-3 p-4"><h2 className="flex items-center justify-between text-[13px] font-semibold">Lewat deadline <Clock className="size-4 text-[var(--s3-muted)]"/></h2><strong className={`s3-tnum text-[30px] leading-none ${sum.telat.length?"text-[var(--s3-bad)]":""}`}>{sum.telat.length}</strong><p className={`mt-auto text-[12px] ${muted}`}>{sum.mepet.length} jatuh tempo dalam 2 hari</p></Card>
      <Card className="flex flex-col gap-3 p-4"><h2 className="text-[13px] font-semibold">Kedisiplinan project</h2><strong className="s3-tnum text-[30px] leading-none">{sum.kedisiplinan===null?"—":sum.kedisiplinan+"%"}</strong>{sum.kedisiplinan!==null&&<Bar value={sum.kedisiplinan}/>}<p className={`mt-auto text-[12px] ${muted}`}>{sum.kedisiplinan===null?"Belum ada penyelesaian dengan deadline":`${sum.tepat} dari ${sum.berDeadline} selesai ≥ 2 hari sebelum deadline`}</p></Card>
    </div>
    <Card className="flex flex-wrap items-center gap-3 p-4"><Flag className="size-4 shrink-0 text-[var(--s3-action-text)]"/><div className="min-w-0 flex-1"><h2 className="text-[13px] font-semibold">Insight Weekly Target</h2><p className={`mt-1 text-[12px] ${muted}`}>{insights[0]?.text??"Belum ada insight."}</p></div><Button variant="link" size="sm" onClick={()=>setInsight(true)}>Lihat detail <ArrowRight className="size-4"/></Button></Card>
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="s3-nested flex gap-1 p-1">{([{id:"board",label:"Board",icon:LayoutGrid},{id:"table",label:"Tabel",icon:List},{id:"archive",label:"Arsip",icon:Archive}] as const).map(t=><Button key={t.id} size="sm" variant={view===t.id?"secondary":"ghost"} className={view===t.id?"bg-[var(--s3-card)] shadow-sm":""} onClick={()=>setView(t.id)}><t.icon className="size-4"/>{t.label}</Button>)}</div><span className={`text-[12px] ${muted}`}>{display.length} target · {message||(writable?"data aktual":"simulasi lokal")}</span></div>
    {view==="table"?<Card className="min-w-0 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-[13px]"><thead className="bg-[var(--s3-nested)] text-[var(--s3-muted)]"><tr>{["Project","PIC","Kategori","Progress","Deadline","Status"].map(n=><th key={n} className="px-3 py-3 text-left font-medium">{n}</th>)}</tr></thead><tbody>{display.map(p=><tr key={p.id} className="border-t border-[var(--s3-border)]"><td className="p-3"><Button variant="link" className="h-auto whitespace-normal px-0 text-left" onClick={()=>openDetail(p.id)}>{p.title||"Tanpa judul"}</Button></td><td>{members.find(m=>m.id===p.user_id)?.nickname??"—"}</td><td>{KIND_LABEL[p.kind]}</td><td className="min-w-[105px] pr-3"><Bar value={p.progress}/></td><td>{p.deadline?formatDate(p.deadline):"—"}</td><td>{STATUS_LABEL[p.status]}{p.archived&&<span className="ml-1 text-[11px] text-[var(--s3-muted)]">· Arsip</span>}</td></tr>)}</tbody></table>{!display.length&&<p className="p-6 text-center text-sm text-[var(--s3-muted)]">Belum ada project.</p>}</div></Card>:
    <div className="grid min-w-0 items-start gap-3 lg:grid-cols-3">{COLUMNS.map(c=><section key={c} aria-label={STATUS_LABEL[c]} className="s3-nested min-w-0 space-y-3 p-3" onDragOver={e=>{if(drag)e.preventDefault()}} onDrop={e=>{e.preventDefault();if(drag)update(drag,{status:c});setDrag(null)}}>
      <header className="flex items-center gap-2 px-1"><span className="size-2 rounded-full" style={{background:colors[c]}}/><h2 className="text-[13px] font-semibold">{STATUS_LABEL[c]}</h2><span className={`ml-auto text-[12px] ${muted}`}>{display.filter(p=>p.status===c).length}</span></header>
      {display.filter(p=>p.status===c).map(p=>{const owner=members.find(m=>m.id===p.user_id);return <Card key={p.id} className="space-y-3 rounded-[14px] p-3.5" draggable={canEdit(p)} onDragStart={()=>setDrag(p.id)} onDragEnd={()=>setDrag(null)}>
        <div className="flex items-center justify-between gap-2"><span className={`text-[11px] ${muted}`}>{KIND_LABEL[p.kind]}{p.request_id?" · Request":""}</span><Button variant="ghost" size="sm" className="size-7 px-0" aria-label={`Detail ${p.title}`} onClick={()=>openDetail(p.id)}><Ellipsis className="size-4"/></Button></div>
        <button type="button" className="s3-focus block w-full cursor-pointer text-left text-[14px] font-semibold" onClick={()=>openDetail(p.id)}>{p.title||"Tanpa judul"}</button>
        <Bar value={p.progress}/>{p.target_value!==null&&<p className={`text-[11px] ${muted}`}>{fmt(p.actual_value??0)} / {fmt(p.target_value)} {p.target_unit}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--s3-border)] pt-3"><div className="flex min-w-0 items-center gap-1.5"><Avatar name={owner?.nickname??"—"} src={fixture?null:owner?.avatar_url} size={23}/><span className="truncate text-[12px]">{owner?.nickname??"—"}</span></div><span className={`text-[12px] ${muted}`}>{p.deadline?formatDate(p.deadline):"—"}</span>{note(p)}</div>
      </Card>})}
      {owners.length>0&&view==="board"&&<Button variant="ghost" className="w-full justify-start text-[var(--s3-muted)]" size="sm" onClick={()=>openNew(c)}><Plus className="size-4"/>Project baru</Button>}
      {!display.some(p=>p.status===c)&&view==="archive"&&<p className="p-3 text-center text-xs text-[var(--s3-muted)]">Kosong</p>}
    </section>)}</div>}
    <Dialog open={insight} onOpenChange={setInsight}><DialogContent open={insight} title="Weekly Target Insight"><div className="space-y-3">{insights.map((i,index)=><p key={index} className="s3-nested p-3 text-sm">{i.text}</p>)}</div></DialogContent></Dialog>
    <Dialog open={!!selected} onOpenChange={open=>{if(!open&&!busy.current)setDetail(null)}}><DialogContent open={!!selected} title={selected?.title||"Detail project"} size="lg" className="lg:w-[640px]">{selected&&<div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">{[{n:"PIC",v:members.find(m=>m.id===selected.user_id)?.nickname??"—"},{n:"Kategori",v:KIND_LABEL[selected.kind]},{n:"Deadline",v:selected.deadline?formatDate(selected.deadline):"—"},{n:"Status",v:STATUS_LABEL[selected.status]}].map(x=><div key={x.n} className="s3-nested p-3"><p className={`text-xs ${muted}`}>{x.n}</p><p className="mt-1 text-sm font-semibold">{x.v}</p></div>)}</div>
      <Bar value={selected.progress}/>{canEdit(selected)&&<><label className="block space-y-1 text-sm">Progress (%)<Input type="number" min={0} max={100} step={1} disabled={saving} value={writable?progressDraft:selected.progress} onChange={e=>writable?setProgressDraft(e.target.value):update(selected.id,{progress:Math.min(100,Math.max(0,Number(e.target.value)||0))})}/></label>{writable&&<Button size="sm" disabled={saving||!progressDraft.trim()||!Number.isInteger(Number(progressDraft))||Number(progressDraft)<0||Number(progressDraft)>100||Number(progressDraft)===selected.progress} onClick={()=>update(selected.id,{progress:Number(progressDraft)})}>Simpan progress</Button>}<Select value={selected.status} disabled={saving} onValueChange={v=>update(selected.id,{status:v as ProjectStatus})}><SelectTrigger aria-label="Status project"><SelectValue/></SelectTrigger><SelectContent>{COLUMNS.map(c=><SelectItem key={c} value={c}>{STATUS_LABEL[c]}</SelectItem>)}</SelectContent></Select><Button variant="secondary" disabled={saving} onClick={()=>update(selected.id,{archived:!selected.archived})}>{selected.archived?"Keluarkan dari arsip":"Arsipkan"}</Button></>}
      {writable&&message&&<p role="status" className="text-[12px] text-[var(--s3-muted)]">{message}</p>}{writable&&selected.request_id&&<p className="text-[12px] text-[var(--s3-warn)]">Project terhubung Marketing Request; perubahan melalui alur existing.</p>}{writable?<Button asChild variant="secondary" size="sm"><Link href={`/target-mingguan/${selected.id}`}>Buka editor project existing</Link></Button>:<p className="text-[12px] text-[var(--s3-muted)]">Detail ini simulasi. Editor dokumen project existing tetap tersedia pada aplikasi lama.</p>}
    </div>}</DialogContent></Dialog>
    <Dialog open={newOpen} onOpenChange={open=>{if(!busy.current)setNewOpen(open)}}><DialogContent open={newOpen} title="Project baru" size="lg" className="lg:w-[550px]"><div className="space-y-3"><label className="block space-y-1 text-sm">Nama project<Input value={newTitle} onChange={e=>setNewTitle(e.target.value)} /></label><Select value={newOwner} onValueChange={setNewOwner}><SelectTrigger aria-label="PIC"><SelectValue placeholder="PIC"/></SelectTrigger><SelectContent>{owners.map(m=><SelectItem key={m.id} value={m.id}>{m.nickname}</SelectItem>)}</SelectContent></Select><Select value={newStatus} onValueChange={v=>setNewStatus(v as ProjectStatus)}><SelectTrigger aria-label="Status"><SelectValue/></SelectTrigger><SelectContent>{COLUMNS.map(c=><SelectItem key={c} value={c}>{STATUS_LABEL[c]}</SelectItem>)}</SelectContent></Select><label className="block space-y-1 text-sm">Deadline<Input type="date" value={newDeadline} onChange={e=>setNewDeadline(e.target.value)}/></label>{writable&&message&&<p role="status" className="text-[12px] text-[var(--s3-muted)]">{message}</p>}<Button disabled={saving||!newTitle.trim()||newTitle.trim().length>300||!newOwner} onClick={create}>{saving?"Menyimpan…":writable?"Buat project":"Buat simulasi"}</Button></div></DialogContent></Dialog>
  </AppShell>;
}
