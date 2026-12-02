"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search, ChartNoAxesCombined, ListTodo, CalendarDays, ShieldCheck, Settings } from "lucide-react";
import type { Role,Team } from "@/lib/types";
import { useRouter } from "next/navigation";
import { editPreviewMember,togglePreviewMember,resetPreviewMemberPassword,createPreviewMember,deletePreviewMember } from "./actions";
import type { MemberStat } from "@/lib/dashboard";
import { formatTime } from "@/lib/date";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CircularProgress } from "@/components/spv3/circular-progress";
import { Meter } from "@/components/spv3/meter";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";

export type DirectoryMember={
  id:string;name:string;fullName:string;job:string;role:Role;teamId:string|null;teamName:string;avatar:string|null;active:boolean;fillsDaily:boolean;isSelf:boolean;email?:string;version?:string;
  score:number|null;validated:number;indicatorCount:number;stat:MemberStat|null;pending:number|null;
};
const ROLE:Record<Role,string>={super_admin:"Super Admin",leader:"Leader",member:"Member"};
const fmt=new Intl.NumberFormat("id-ID",{maximumFractionDigits:1});
function MetricLine({label,value,total}:{label:string;value:number|undefined;total:number|undefined}){
  return <div className="min-w-0 space-y-0.5">
    <div className="flex flex-wrap items-baseline justify-between gap-1.5 text-[13px]"><span className="text-[var(--s3-muted)]">{label}</span><strong className="s3-tnum font-semibold">{value===undefined?"—":<>{fmt.format(value)}<span className="text-[12px] font-medium text-[var(--s3-muted)]">/{fmt.format(total??0)}</span></>}</strong></div>
    {value!==undefined&&total!==undefined&&total>0&&value<=total&&<Meter value={value} total={total} label={label} className="h-1.5"/>}
  </div>;
}
function DataRow({label,children}:{label:string;children:React.ReactNode}){
  return <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[var(--s3-border)] py-2 text-[13px] last:border-b-0"><span className="text-[var(--s3-muted)]">{label}</span><span className="min-w-0 break-words text-right font-medium">{children}</span></div>;
}
function RouteRow({href,label,icon:Icon}:{href:string;label:string;icon:typeof ListTodo}){
  return <Link href={href} className="s3-focus flex min-h-11 items-center gap-2.5 rounded-xl px-2 text-[13px] font-medium hover:bg-[var(--s3-nested)]"><Icon className="size-4 shrink-0 text-[var(--s3-muted)]"/><span className="flex-1">{label}</span><ChevronRight className="size-4 text-[var(--s3-muted)]"/></Link>;
}

function NewAccountForm({teams}:{teams:Team[]}) {
  const router=useRouter();
  const [role,setRole]=useState<Role>("member");
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState("");
  const busy=useRef(false);
  return <form className="space-y-3" onSubmit={async e=>{
    e.preventDefault();if(busy.current)return;
    const form=e.currentTarget;const data=new FormData(form);
    if(!window.confirm("Buat akun baru dengan role dan tim yang dipilih?"))return;
    busy.current=true;setPending(true);setNotice("");
    try{const result=await createPreviewMember(data);setNotice(result.message);if(result.ok){form.reset();setRole("member");router.refresh();}}
    catch{setNotice("Status pembuatan akun belum dapat dikonfirmasi. Muat ulang daftar sebelum mencoba lagi.");}
    finally{busy.current=false;setPending(false);}
  }}>
    <fieldset disabled={pending} className="space-y-2">
      <label className="block text-xs">Nama lengkap<Input name="full_name" required maxLength={100}/></label>
      <label className="block text-xs">Nama panggilan<Input name="nickname" required maxLength={40}/></label>
      <label className="block text-xs">Jabatan<Input name="job_title" maxLength={100}/></label>
      <label className="block text-xs">Email login<Input name="email" type="email" required maxLength={254}/></label>
      <label className="block text-xs">Role<select name="role" value={role} onChange={e=>setRole(e.target.value as Role)} className="s3-focus block h-10 w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-sm">{(["member","leader","super_admin"] as Role[]).map(r=><option key={r} value={r}>{ROLE[r]}</option>)}</select></label>
      {role==="super_admin"?<input type="hidden" name="team_id" value=""/>:<label className="block text-xs">Tim<select name="team_id" required defaultValue="" className="s3-focus block h-10 w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-sm"><option value="">Pilih tim</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="fills_daily" defaultChecked/>Wajib To-do &amp; laporan harian</label>
    </fieldset>
    <p className="text-xs text-[var(--s3-muted)]">Password awal unik dibuat otomatis. Sampaikan hanya kepada pemilik akun.</p>
    <Button type="submit" disabled={pending}>{pending?"Membuat…":"Buat akun"}</Button>
    {notice&&<p role="status" className="break-words text-xs">{notice}</p>}
  </form>;
}
function MemberAccountForm({member:m,teams}:{member:DirectoryMember;teams:Team[]}){
  const router=useRouter();
  const [editing,setEditing]=useState(false);
  const [role,setRole]=useState<Role>(m.role);
  const [teamId,setTeamId]=useState(m.teamId??"");
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState("");
  const busy=useRef(false);
  const run=async(fn:()=>Promise<{ok:boolean;message:string}>)=>{
    if(busy.current)return;
    busy.current=true;setPending(true);setNotice("");
    try{const result=await fn();setNotice(result.message);if(result.ok){setEditing(false);router.refresh();}}
    catch{setNotice("Perubahan belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi.");}
    finally{busy.current=false;setPending(false);}
  };
  return <div className="s3-nested space-y-3 p-3">
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" disabled={pending} onClick={()=>{setRole(m.role);setTeamId(m.teamId??"");setEditing(v=>!v);setNotice("");}}>{editing?"Batal edit":"Edit anggota"}</Button>
      {!m.isSelf&&<Button size="sm" variant="secondary" disabled={pending||editing} onClick={()=>{if(window.confirm((m.active?"Nonaktifkan ":"Aktifkan ")+m.name+" pada database aktual?"))void run(()=>togglePreviewMember(m.id,!m.active,m.version!));}}>{m.active?"Nonaktifkan":"Aktifkan"}</Button>}
    </div>
    {!m.isSelf&&!editing&&<Button size="sm" variant="secondary" disabled={pending||!m.version} onClick={()=>{if(m.version&&window.confirm("Reset password "+m.name+"? Password lama tidak akan berlaku."))void run(async()=>{const result=await resetPreviewMemberPassword(m.id,m.version!);return result.ok?{ok:true,message:"Password sementara (sampaikan secara privat): "+result.message}:result;});}}>Reset password</Button>}
    {!m.isSelf&&!m.active&&!editing&&<Button size="sm" variant="secondary" disabled={pending||!m.version} onClick={()=>{if(m.version&&window.confirm("Hapus permanen akun "+m.name+"? Riwayat terkait dapat terdampak. Tindakan tidak dapat dibatalkan.")&&window.prompt("Ketik nama panggilan akun untuk konfirmasi")===m.name)void run(()=>deletePreviewMember(m.id,m.version!));}}>Hapus akun</Button>}
    {editing&&<form className="space-y-3" onSubmit={e=>{
      e.preventDefault();if(busy.current||!m.version)return;
      const form=new FormData(e.currentTarget);
      if(!window.confirm("Simpan perubahan akun "+m.name+"? Role, tim dan kewajiban laporan dapat berubah."))return;
      void run(()=>editPreviewMember(form,m.version!));
    }}>
      <input type="hidden" name="id" value={m.id}/>
      <fieldset disabled={pending} className="space-y-2">
        <label className="block text-xs">Nama lengkap<Input name="full_name" defaultValue={m.fullName} required maxLength={100}/></label>
        <label className="block text-xs">Nama panggilan<Input name="nickname" defaultValue={m.name} required maxLength={40}/></label>
        <label className="block text-xs">Jabatan<Input name="job_title" defaultValue={m.job} maxLength={100}/></label>
        <label className="block text-xs">Email login<Input name="email" type="email" defaultValue={m.email??""} required maxLength={254}/></label>
        <label className="block text-xs">Role<select name="role" value={role} onChange={e=>setRole(e.target.value as Role)} className="s3-focus block h-10 w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-sm">{(m.isSelf?["super_admin"] as Role[]:["member","leader","super_admin"] as Role[]).map(r=><option key={r} value={r}>{ROLE[r]}</option>)}</select></label>
        <input type="hidden" name="team_id" value={role==="super_admin"?"":teamId}/>
        <label className="block text-xs">Tim<select value={role==="super_admin"?"":teamId} disabled={role==="super_admin"} onChange={e=>setTeamId(e.target.value)} required={role!=="super_admin"} className="s3-focus block h-10 w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-sm"><option value="">Pilih tim</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="fills_daily" defaultChecked={m.fillsDaily}/>Wajib To-do & laporan harian</label>
      </fieldset>
      <Button type="submit" size="sm" disabled={pending}>{pending?"Menyimpan…":"Simpan anggota"}</Button>
    </form>}
    {notice&&<p role="status" className="text-xs">{notice}</p>}
  </div>;
}

function MemberDetail({member:m,isAdmin,periodLabel,periodId,workday,pastDeadline,operational,teams}:{member:DirectoryMember;isAdmin:boolean;periodLabel:string|null;periodId?:string;workday:boolean;pastDeadline:boolean;operational:boolean;teams:Team[]}){
  const s=m.stat,report=s?.todayReport;
  const suffix=operational?"&mode=operasional":"";
  const kpiHref="/preview-dashboard/kpi-v3?u="+encodeURIComponent(m.id)+(periodId?"&p="+encodeURIComponent(periodId):"")+suffix;
  const todoHref="/preview-dashboard/todo-v3?u="+encodeURIComponent(m.id)+suffix;
  const score=m.score!==null&&Number.isFinite(m.score)?m.score:null;
  const canOpen=m.active&&m.role!=="super_admin";
  const reportText=!m.fillsDaily?"Tidak wajib lapor":!m.active?"Akun nonaktif":report?formatTime(report.submitted_at)+" WIB · "+(report.on_time?"Tepat waktu":"Terlambat"):!s?"—":!workday?"Di luar hari kerja":pastDeadline?"Belum lapor":"Menunggu laporan";
  return <div className="space-y-3">
    <div className="s3-nested p-3">
      <div className="flex items-center gap-3 sm:gap-4">
        <CircularProgress value={score===null?0:Math.max(0,score)} total={100} size={104} stroke={7} label="Progres menuju skor KPI 100" hint={false} center={<><strong className="s3-tnum text-[27px] font-bold leading-none tracking-tight">{score===null?"—":fmt.format(score)}</strong><span className="mt-1 text-[11px] font-medium text-[var(--s3-muted)]">Skor KPI</span></>}/>
        <div className="w-px self-stretch bg-[var(--s3-border)]"/>
        <div className="min-w-0 max-w-[340px] flex-1 space-y-2">
          <MetricLine label="To-do selesai" value={s?.periodDone} total={s?.periodTotal}/>
          <MetricLine label="Output ACC" value={s?.approved} total={s?.outputs}/>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-[var(--s3-muted)]">{periodLabel??"Tidak ada periode aktif · aktivitas hari ini"}{score!==null?" · KPI tervalidasi":""}</p>
    </div>
    <Tabs defaultValue="ringkasan">
      <TabsList aria-label="Detail anggota" className="w-full justify-start">
        <TabsTrigger className="px-2.5 sm:px-4" value="ringkasan">Ringkasan</TabsTrigger><TabsTrigger className="px-2.5 sm:px-4" value="kpi">KPI</TabsTrigger><TabsTrigger className="px-2.5 sm:px-4" value="aktivitas">Aktivitas</TabsTrigger>{isAdmin&&<TabsTrigger className="px-2.5 sm:px-4" value="akun">Akun</TabsTrigger>}
      </TabsList>
      <TabsContent value="ringkasan" className="mt-2">
        <DataRow label="Disiplin laporan">{m.fillsDaily&&m.active&&s&&s.expected>0?fmt.format(s.discipline)+"%":"—"}</DataRow>
        <DataRow label="Laporan hari ini"><span className={m.fillsDaily&&report?(report.on_time?"text-[var(--s3-ok)]":"text-[var(--s3-warn)]"):""}>{reportText}</span></DataRow>
        <DataRow label="Menunggu ACC">{m.pending===null?"—":fmt.format(m.pending)+" output"}</DataRow>
      </TabsContent>
      <TabsContent value="kpi" className="mt-2 space-y-2">
        <DataRow label="Indikator tervalidasi">{m.indicatorCount?m.validated+"/"+m.indicatorCount:"—"}</DataRow>
        <p className="text-[12px] text-[var(--s3-muted)]">Skor ringkasan memakai realisasi valid, bukan usulan otomatis yang belum diperiksa. Skor dapat melebihi 100.</p>
        {canOpen&&<RouteRow href={kpiHref} label="Buka KPI Scorecard" icon={ChartNoAxesCombined}/>}
      </TabsContent>
      <TabsContent value="aktivitas" className="mt-2 space-y-2">
        {canOpen&&<RouteRow href={todoHref} label="Buka to-do anggota" icon={ListTodo}/>}
        <RouteRow href={"/preview-dashboard/laporan-v3"+(operational?"?mode=operasional":"")} label="Buka modul laporan tim" icon={CalendarDays}/>
        <RouteRow href={"/preview-dashboard/qc-v3"+(operational?"?mode=operasional":"")} label="Buka modul Output & QC" icon={ShieldCheck}/>
        {report&&<div className="s3-nested space-y-2 p-3 text-[13px]"><h3 className="font-semibold">Laporan hari ini</h3><span className="text-[12px] text-[var(--s3-muted)]">{formatTime(report.submitted_at)} WIB</span>
          {report.todo_summary?.length? <ul className="space-y-1">{report.todo_summary.map((t,i)=><li key={i} className="flex items-baseline gap-2"><span className="shrink-0 text-[var(--s3-muted)]">{t.done?"✓":"○"}</span><span className="min-w-0 break-words">{t.title}</span></li>)}</ul>:null}
          {report.notes&&<div><h4 className="font-medium">Catatan</h4><p className="whitespace-pre-wrap break-words text-[var(--s3-muted)]">{report.notes}</p></div>}
          {report.problems&&<div><h4 className="font-medium">Kendala</h4><p className="whitespace-pre-wrap break-words text-[var(--s3-muted)]">{report.problems}</p></div>}
        </div>}
      </TabsContent>
      {isAdmin&&<TabsContent value="akun" className="mt-2 space-y-2">
        <DataRow label="Nama lengkap">{m.fullName}</DataRow><DataRow label="Email">{m.email??"—"}</DataRow><DataRow label="Role">{ROLE[m.role]}</DataRow><DataRow label="Status akun">{m.active?"Aktif":"Nonaktif"}</DataRow><DataRow label="Laporan harian">{m.fillsDaily?"Wajib":"Tidak wajib"}</DataRow>
        {operational&&m.version&&<MemberAccountForm key={m.version} member={m} teams={teams}/>}
        {!operational&&<RouteRow href="/anggota" label="Kelola akun di halaman existing" icon={Settings}/>}
        <p className="text-[12px] text-[var(--s3-muted)]">{operational?"Reset password tersedia pada detail anggota. Nonaktifkan akun sebelum penghapusan.":"Edit, reset password, aktivasi dan hapus akun tetap di halaman admin existing. Preview ini tidak menyimpan perubahan."}</p>
      </TabsContent>}
    </Tabs>
  </div>;
}
export function MembersPreview({members,isAdmin,periodLabel,periodId,workday,pastDeadline,operational=false,teams=[]}:{members:DirectoryMember[];isAdmin:boolean;periodLabel:string|null;periodId?:string;workday:boolean;pastDeadline:boolean;operational?:boolean;teams?:Team[]}){
  const [search,setSearch]=useState("");
  const [createOpen,setCreateOpen]=useState(false);
  const [selected,setSelected]=useState<string|null>(null);
  const lastTrigger=useRef<HTMLButtonElement|null>(null);
  const inputRef=useRef<HTMLInputElement|null>(null);
  const current=members.find(m=>m.id===selected);
  const groupCount=new Set(members.filter(m=>m.teamId!==null).map(m=>m.teamId)).size;
  const groups=useMemo(()=>{
    const q=search.trim().toLocaleLowerCase("id");
    const grouped=new Map<string,{key:string;name:string;members:DirectoryMember[]}>();
    for(const m of members){
      if(q&&![m.name,m.fullName,m.job,m.teamName].some(s=>s.toLocaleLowerCase("id").includes(q)))continue;
      const key=m.teamId??"unassigned";
      const g=grouped.get(key)??{key,name:m.teamName,members:[]};g.members.push(m);grouped.set(key,g);
    }
    return [...grouped.values()].sort((a,b)=>Number(a.key==="unassigned")-Number(b.key==="unassigned")||a.name.localeCompare(b.name,"id")).map(g=>({...g,members:g.members.sort((a,b)=>Number(b.active)-Number(a.active)||Number(b.role==="leader")-Number(a.role==="leader")||a.name.localeCompare(b.name,"id"))}));
  },[members,search]);
  return <div className="min-w-0 space-y-3 pb-3">
    <PageHeader title="Anggota" date={members.length+" akun · "+groupCount+" tim"} indicator={<PreviewIndicator>{operational?"OPERASIONAL":"PRATINJAU"}</PreviewIndicator>} action={isAdmin?(operational?<Button size="sm" onClick={()=>setCreateOpen(true)}>Tambah akun</Button>:<Button asChild size="sm" variant="secondary"><Link href="/anggota"><Settings className="size-4"/>Kelola akun</Link></Button>):undefined}/>
    {operational&&<p className="text-[12px] text-[var(--s3-warn)]">Perubahan akun aktual dapat memengaruhi hak akses dan disiplin. Gunakan akun pengujian.</p>}
    <div className="relative max-w-[420px]"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-[var(--s3-muted)]"/><Input ref={inputRef} aria-label="Cari anggota atau jabatan" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari anggota atau jabatan" className="pl-9"/></div>
    <div className="grid items-start gap-3 lg:grid-cols-2">
      {groups.map(g=><section key={g.key} className="s3-surface min-w-0 p-3">
        <div className="flex items-baseline justify-between gap-2 px-1 pb-2"><h2 className="text-[16px] font-semibold">{g.name}</h2><span className="text-[12px] text-[var(--s3-muted)]">{g.members.length} anggota</span></div>
        <div className="divide-y divide-[var(--s3-border)]">{g.members.map(m=><button type="button" key={m.id} onClick={e=>{lastTrigger.current=e.currentTarget;setSelected(m.id);}} className="s3-focus flex min-h-[62px] w-full cursor-pointer items-center gap-3 rounded-lg px-1 py-2 text-left hover:bg-[var(--s3-nested)]">
          <Avatar name={m.name} src={m.avatar} size={40}/><span className="min-w-0 flex-1"><strong className="block break-words text-[14px] font-semibold">{m.name}{m.isSelf&&<span className="ml-1 text-[11px] font-normal text-[var(--s3-muted)]">· Saya</span>}</strong><span className="block break-words text-[12px] text-[var(--s3-muted)]">{m.job||ROLE[m.role]}</span></span>
          {!m.active?<span className="shrink-0 text-[12px] text-[var(--s3-muted)]">Nonaktif</span>:m.role==="leader"&&m.job.toLowerCase()!=="leader"?<span className="shrink-0 text-[12px] font-medium text-[var(--s3-action-text)]">Leader</span>:null}<ChevronRight className="size-4 shrink-0 text-[var(--s3-muted)]"/>
        </button>)}</div>
      </section>)}
      {!groups.length&&<div className="s3-surface p-4 text-[13px] text-[var(--s3-muted)] lg:col-span-2">Tidak ada anggota yang cocok.</div>}
    </div>
    {isAdmin&&operational&&<Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogContent open={createOpen} size="lg" title="Tambah akun"><NewAccountForm teams={teams}/></DialogContent></Dialog>}
    <Dialog open={Boolean(current)} onOpenChange={o=>{if(!o)setSelected(null);}}>
      <DialogContent open={Boolean(current)} size="lg" className="md:max-w-[560px] lg:max-w-[560px]" title={current?<span className="flex items-center gap-3"><Avatar name={current.name} src={current.avatar} size={44}/><span className="min-w-0 break-words text-[18px]">{current.name}</span></span>:"Detail anggota"} description={current?((current.job||ROLE[current.role])+" · "+current.teamName):undefined} onCloseAutoFocus={()=>{if(lastTrigger.current?.isConnected)lastTrigger.current.focus();else inputRef.current?.focus();}}>
        {current&&<MemberDetail key={current.id} member={current} isAdmin={isAdmin} periodLabel={periodLabel} periodId={periodId} workday={workday} pastDeadline={pastDeadline} operational={operational} teams={teams}/>}
      </DialogContent>
    </Dialog>
  </div>;
}
