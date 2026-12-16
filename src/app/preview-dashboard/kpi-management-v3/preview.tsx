"use client";

import { useRef, useState } from "react";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { prepareTargetItems, targetFingerprint } from "@/lib/kpi-target-operational";
import { useRouter } from "next/navigation";
import { CalendarDays, Search, ChevronRight, Pencil, Plus, Trash2, Copy } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Card, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Avatar } from "@/components/ui/avatar";
import { TableRow, TableHead, TableCell } from "@/components/ui/table";
import { skorIndikator } from "@/lib/skor";
import { isFollowerTarget, type FollowerBaseline } from "@/lib/follower-target-yoy";
import { formatDate, workdaysBetween } from "@/lib/date";
import { kpiTargetSummary } from "@/lib/insight";
import type { KpiIndicator, KpiStatus, KpiSource, Profile, Period } from "@/lib/types";

export type QueueRow = { id: string; indicatorId: string; userId: string; periodId: string; name: string; avatar: string | null; indicator: string; target: number; actual: number; weight: number; direction: "max" | "min"; unit: string; status: KpiStatus; stale?:boolean; canReview: boolean };
type Tab = "validation" | "target";
type FilterStatus = "all" | "diajukan" | "valid" | "ditolak";
type TargetRow = Omit<KpiIndicator, "id" | "user_id" | "period_id"> & { key: string };
const statusItems = [
  { value: "diajukan", label: "Menunggu", color: "var(--s3-warn)" },
  { value: "valid", label: "Valid", color: "var(--s3-ok)" },
  { value: "ditolak", label: "Ditolak", color: "var(--s3-bad)" },
] as const;
const sources: Record<KpiSource, string> = { otomatis:"Otomatis", semi_otomatis:"Semi-otomatis", manual:"Manual", dikosongkan:"Dikosongkan" };
const fmt = (n: number) => Number.isFinite(n) ? n.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "—";
const periodLabel = (p: Period) => formatDate(p.start_date) + " – " + formatDate(p.end_date);
const unit = (r: { unit: string }) => r.unit === "%" ? "%" : "";
const makeRows = (rows: KpiIndicator[]): TargetRow[] => rows.map(r => ({...r, key:r.id}));

function Filter({label, value, onChange, options, disabled=false}: {label:string;value:string;onChange:(v:string)=>void;options:{value:string;label:string}[];disabled?:boolean}) {
  return <Select value={value} onValueChange={onChange} disabled={disabled}><SelectTrigger aria-label={label} className="h-10 w-full min-w-0 text-[12px] [&>span]:truncate"><SelectValue /></SelectTrigger><SelectContent className="max-w-[calc(100vw-32px)]">{options.map(o=><SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select>;
}

export function KpiManagement({me, teamSlug, members, user, periods, period, tab, queue, targets, previousTargets, followerBaseline, canEdit: allowedToEdit, today, initialTheme, operational=false, linkedIndicatorIds=[]}: {
  me:Profile;teamSlug?:string;members:Profile[];user:Profile;periods:Period[];period:Period|null;tab:Tab;queue:QueueRow[];targets:KpiIndicator[];previousTargets:KpiIndicator[];followerBaseline?:FollowerBaseline|null;canEdit:boolean;today:string;initialTheme:"light"|"dark";operational?:boolean;linkedIndicatorIds?:string[];
}) {
  const router = useRouter();
  const [saving,setSaving]=useState(false);
  const busy=useRef(false);
  const writable=operational&&allowedToEdit&&!!period&&period.status!=="arsip"&&today<=period.end_date;
  const canEdit=allowedToEdit&&(!operational||writable);
  const locked=(key:string)=>operational&&linkedIndicatorIds.includes(key);
  const [query,setQuery] = useState("");
  const [member,setMember] = useState("all");
  const [status,setStatus] = useState<FilterStatus>("diajukan");
  const [rows,setRows] = useState<TargetRow[]>(()=>makeRows(targets));
  const [saved,setSaved] = useState<TargetRow[]>(()=>makeRows(targets));
  const [editing,setEditing] = useState(false);
  const [message,setMessage] = useState("");
  const scope = queue.filter(r=>(member==="all"||r.userId===member) && (r.name+" "+r.indicator).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const filtered = scope.filter(r=>status==="all"||r.status===status);
  const summary = kpiTargetSummary(rows,period,today,workdaysBetween);
  const themeParam = (params:URLSearchParams) => {if(operational)params.set("mode","operasional");if(document.documentElement.dataset.spv3==="dark")params.set("tema","gelap");return params;};
  const navigate = async (next:Tab, u=user.id, p=period?.id??"") => { if(busy.current || (editing && !await askConfirm("Buang perubahan target yang belum disimpan?"))) return; router.push("/preview-dashboard/kpi-management-v3?"+themeParam(new URLSearchParams({tab:next,u,p})).toString()); };
  const review = (r:QueueRow) => router.push("/preview-dashboard/kpi-v3?"+themeParam(new URLSearchParams({u:r.userId,p:r.periodId,review:r.indicatorId,from:"validation"})).toString());
  const update = (key:string, patch:Partial<TargetRow>) => { if(busy.current)return;setRows(old=>old.map(r=>r.key===key?{...r,...patch}:r)); };
  const save = async () => {
    if (!canEdit || !period || busy.current) return;
    if(writable) {
      const prepared=prepareTargetItems(rows,targets,linkedIndicatorIds);
      if(prepared.error)return setMessage(prepared.error);
      const removed=targets.filter(t=>!rows.some(r=>r.key===t.id)).length;
      if(!await askConfirm(`Simpan target KPI ${user.nickname}?${removed?" "+removed+" indikator akan dihapus.":""}`))return;
      busy.current=true;setSaving(true);setMessage("");
      try{
        const db=createClient();
        const [p,current]=await Promise.all([
          db.from("periods").select("status").eq("id",period.id).single(),
          db.from("kpi_indicators").select("*",{count:"exact"}).eq("user_id",user.id).eq("period_id",period.id).returns<KpiIndicator[]>(),
        ]);
        if(p.error||current.error)throw p.error??current.error;
        if(!p.data||p.data.status==="arsip"||current.count!==current.data?.length||targetFingerprint(current.data??[])!==targetFingerprint(targets)){
          setMessage("Periode atau target berubah. Muat ulang sebelum menyimpan.");return;
        }
        const ids=(current.data??[]).map(t=>t.id);
        const linked=ids.length?await db.from("kpi_realisasi").select("indicator_id",{count:"exact"}).eq("user_id",user.id).in("indicator_id",ids):{data:[],count:0,error:null};
        if(linked.error)throw linked.error;
        if(linked.count!==linked.data?.length){setMessage("Realisasi terkait belum lengkap. Penyimpanan dibatalkan.");return;}
        const checked=prepareTargetItems(rows,current.data??[],(linked.data??[]).map(x=>String(x.indicator_id)));
        if(checked.error){setMessage(checked.error);return;}
        const result=await db.rpc("save_kpi_indicators",{p_period_id:period.id,p_user_id:user.id,p_items:checked.items});
        if(result.error)throw result.error;
        // Reload for returned IDs, fresh target and realization locks.
        setMessage("Target tersimpan. Memuat ulang data…");
        window.location.reload();
      }catch(err){setMessage("Target belum dapat dikonfirmasi tersimpan. "+pesanError(err));}
      finally{busy.current=false;setSaving(false);}
      return;
    }
    if (operational || rows.reduce((sum,r)=>sum+Number(r.weight),0)!==100) return;
    if(rows.some(r=>!r.name.trim()))return setMessage("Nama indikator tidak boleh kosong.");
    const names=rows.map(r=>r.name.trim().toLowerCase());
    if(new Set(names).size!==names.length)return setMessage("Ada nama indikator yang dobel.");
    setSaved(rows.map(r=>({...r})));setEditing(false);setMessage("Perubahan simulasi — database tidak berubah.");
  };
  return <AppShell role={me.role} teamSlug={teamSlug} activeHref={tab==="target"?"/target-kpi":"/validasi"} initialTheme={initialTheme}>
    <PageHeader title={tab==="validation"?"KPI Validation":"Target KPI"} indicator={<PreviewIndicator>{operational ? (tab==="validation"?"OPERASIONAL · VALIDASI":writable?"OPERASIONAL · TARGET":"TARGET READ-ONLY"):"PRATINJAU · SIMULASI"}</PreviewIndicator>} action={periods.length>0&&<div className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0 text-[var(--s3-muted)]"/><Filter label="Periode" value={period?.id??periods[0].id} options={periods.map(p=>({value:p.id,label:periodLabel(p)}))} onChange={p=>navigate(tab,user.id,p)}/></div>}/>
    {operational && tab==="target" && !writable && <p className="text-[12px] text-[var(--s3-muted)]">Target periode ini tidak dapat diubah.</p>}
    <Tabs value={tab} onValueChange={v=>navigate(v==="target"?"target":"validation")} className="min-w-0">
      <TabsList className="w-fit gap-1 p-1"><TabsTrigger value="validation" className="h-8 px-3 text-[13px] font-medium">Validasi KPI</TabsTrigger><TabsTrigger value="target" className="h-8 px-3 text-[13px] font-medium">Pengaturan Target</TabsTrigger></TabsList>
      <TabsContent value="validation" className="mt-3 space-y-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2 md:flex-nowrap">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-48"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-[var(--s3-muted)]"/><Input aria-label="Cari anggota atau indikator" value={query} placeholder="Cari anggota atau indikator..." className="h-10 pl-9" onChange={e=>setQuery(e.target.value)}/></div>
          <div className="min-w-0 flex-1 basis-[130px] md:flex-none md:w-44"><Filter label="Filter anggota" value={member} onChange={setMember} options={[{value:"all",label:"Semua anggota"},...members.map(m=>({value:m.id,label:m.nickname}))]}/></div>
          <div className="min-w-0 flex-1 basis-[120px] md:flex-none md:w-40"><Filter label="Filter status" value={status} onChange={v=>setStatus(v as FilterStatus)} options={[{value:"all",label:"Semua status"},...statusItems.map(m=>({value:m.value,label:m.label}))]}/></div>
        </div>
        <Card className="w-full min-w-0 max-w-full overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3"><CardTitle>Pengajuan KPI</CardTitle><span className="text-[12px] text-[var(--s3-muted)]">{filtered.length} pengajuan</span></div>
          <div className="s3-kpi-scroll s3-focus" tabIndex={0} aria-label="Tabel pengajuan KPI">
            <table className="s3-stack s3-tnum w-full min-w-[640px] border-collapse text-[13px]">
              <thead className="border-b border-[var(--s3-border)]"><tr><TableHead className="pl-4">Anggota / Indikator</TableHead>{["Target","Realisasi","Capaian"].map(x=><TableHead key={x} className="text-center">{x}</TableHead>)}<TableHead>Status</TableHead><TableHead className="text-right pr-4"><span className="sr-only">Aksi</span></TableHead></tr></thead>
              <tbody>{filtered.map(r=>{const st=statusItems.find(s=>s.value===r.status);const score=r.stale?null:skorIndikator({weight:r.weight,target:r.target,direction:r.direction,realisasi:r.actual});return <TableRow key={r.id}><TableCell className="pl-4"><div className="flex min-w-[155px] items-center gap-2.5"><Avatar name={r.name} src={r.avatar} size={34}/><div className="min-w-0"><strong className="block text-[13px] font-semibold">{r.name}</strong><span className="block text-[12px] text-[var(--s3-muted)]">{r.indicator}</span></div></div></TableCell><TableCell className="whitespace-nowrap text-center">{r.direction==="min"?"≤ ":""}{fmt(r.target)}{unit(r)}</TableCell><TableCell className="whitespace-nowrap text-center font-medium text-[var(--s3-action-text)]">{fmt(r.actual)}{unit(r)}</TableCell><TableCell className="whitespace-nowrap text-center" style={{color:score===null?"var(--s3-muted)":score>=100?"var(--s3-ok)":"var(--s3-warn)"}}>{score===null?"—":fmt(score)+"%"}</TableCell><TableCell className="whitespace-nowrap text-[12px]" style={{color:st?.color}}>{r.stale?"Perlu validasi ulang":st?.label??"—"}</TableCell><TableCell className="pr-4 text-right"><Button size="sm" variant="secondary" className="h-8 gap-1 bg-[var(--s3-card)] px-2.5 text-[12px]" onClick={()=>review(r)}>{r.status==="diajukan"&&r.canReview?"Review":"Detail"}<ChevronRight className="size-3.5"/></Button></TableCell></TableRow>;})}</tbody>
            </table>
          </div>
          {!filtered.length&&<p className="px-4 py-7 text-center text-[13px] text-[var(--s3-muted)]">Tidak ada pengajuan yang sesuai.</p>}
        </Card>
      </TabsContent>
      <TabsContent value="target" className="mt-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2"><div className="w-full sm:w-48"><Filter label="Anggota" value={user.id} onChange={u=>navigate("target",u)} options={members.map(m=>({value:m.id,label:m.nickname}))}/></div></div>
        <Card className="w-full min-w-0 max-w-full overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"><div className="flex items-center gap-2"><Avatar name={user.nickname} src={user.avatar_url} size={34}/><div><CardTitle className="text-[14px]">{user.nickname}</CardTitle><p className="text-[12px] text-[var(--s3-muted)]">{user.job_title}</p></div></div>{canEdit&&period&&!editing&&<Button size="sm" variant="secondary" onClick={()=>{setMessage("");setEditing(true)}}><Pencil className="size-3.5"/>Ubah target</Button>}</div>
          <div className="s3-kpi-scroll s3-focus" tabIndex={0} aria-label="Tabel target KPI">
            <table className="s3-stack s3-tnum w-full min-w-[650px] border-collapse text-[13px]"><thead className="border-y border-[var(--s3-border)]"><tr><TableHead className="pl-4">Indikator</TableHead><TableHead className="text-center">Bobot</TableHead><TableHead className="text-center">Target</TableHead><TableHead>Sumber</TableHead>{editing&&<TableHead><span className="sr-only">Hapus</span></TableHead>}</tr></thead>
            <tbody>{rows.map(r=><TableRow key={r.key}><TableCell className="min-w-[180px] pl-4">{editing?<div className="space-y-1"><Input disabled={saving} className="h-9" aria-label="Nama indikator" value={r.name} onChange={e=>update(r.key,{name:e.target.value})}/><Input disabled={saving} className="h-8 text-[12px]" aria-label="Aturan hitung" value={r.rule} onChange={e=>update(r.key,{rule:e.target.value})}/>{locked(r.key)&&<span className="block text-[11px] text-[var(--s3-muted)]">Realisasi tercatat · tidak bisa dihapus</span>}{followerBaseline&&isFollowerTarget(r)&&<span className="block text-[11px] text-[var(--s3-muted)]">Target efektif YoY: {fmt(followerBaseline.target)}. Input target adalah cadangan manual.</span>}</div>:<><strong className="block font-semibold">{r.name}</strong>{r.rule&&<span className="block text-[12px] text-[var(--s3-muted)]">{r.rule}</span>}</>}</TableCell><TableCell className="text-center">{editing?<Input className="mx-auto h-9 w-20 text-center" aria-label="Bobot" disabled={saving} type="number" step="0.01" min={0} max={100} value={r.weight} onChange={e=>update(r.key,{weight:Number(e.target.value)})}/>:fmt(r.weight)+"%"}</TableCell><TableCell className="text-center">{editing?<div className="flex items-center justify-center gap-1"><Input className="h-9 w-20 text-center" aria-label={followerBaseline&&isFollowerTarget(r)?"Target manual cadangan":"Target"} type="number" value={r.target} disabled={saving||!!(period&&period.start_date>="2026-12-08"&&period.status!=="arsip"&&isFollowerTarget(r)&&me.role!=="super_admin")} step="0.01" min={0} onChange={e=>update(r.key,{target:Number(e.target.value)})}/><div className="w-16"><Filter label="Satuan" disabled={saving} value={r.unit} onChange={v=>update(r.key,{unit:v})} options={[{value:"angka",label:"#"},{value:"%",label:"%"}]}/></div></div>:<div><span className="font-medium text-[var(--s3-action-text)]">{r.direction==="min"?"≤ ":""}{fmt(followerBaseline&&isFollowerTarget(r)?followerBaseline.target:r.target)}{unit(r)}</span>{isFollowerTarget(r)&&<span className="block text-[11px] text-[var(--s3-muted)]" title={followerBaseline?`${followerBaseline.start} – ${followerBaseline.end} · net ${fmt(followerBaseline.net)}`:"Histori tahun lalu belum lengkap atau periode arsip"}>{followerBaseline?"Otomatis · +10% YoY":period&&period.start_date>="2026-12-08"&&period.status!=="arsip"?"Target bersama IG · SPV":"Target manual"}</span>}</div>}</TableCell><TableCell>{editing?<div className="min-w-[140px] space-y-1"><Filter label="Sumber" disabled={saving} value={r.source} onChange={v=>update(r.key,{source:v as KpiSource})} options={Object.entries(sources).map(([value,label])=>({value,label}))}/><Filter label="Arah" disabled={saving} value={r.direction} onChange={v=>update(r.key,{direction:v as "max"|"min"})} options={[{value:"max",label:"Max"},{value:"min",label:"Min"}]}/></div>:sources[r.source]}</TableCell>{editing&&<TableCell><Button size="sm" variant="ghost" aria-label={"Hapus "+r.name} disabled={saving||locked(r.key)} className="px-2 text-[var(--s3-bad)]" onClick={()=>{if(!busy.current&&!locked(r.key))setRows(old=>old.filter(x=>x.key!==r.key));}}><Trash2 className="size-4"/></Button></TableCell>}</TableRow>)}</tbody>
            <tfoot className="border-t border-[var(--s3-border)] bg-[var(--s3-nested)]"><tr><TableCell className="pl-4 font-semibold">Total bobot</TableCell><TableCell className="text-center font-semibold" style={{color:summary.totalWeight===100?"var(--s3-ok)":"var(--s3-bad)"}}>{fmt(summary.totalWeight)}%</TableCell><TableCell colSpan={editing?3:2}/></tr></tfoot></table>
          </div>
          {!rows.length&&<p className="p-5 text-center text-[13px] text-[var(--s3-muted)]">Belum ada target pada periode ini.</p>}
          {canEdit&&period&&(editing||(!rows.length&&previousTargets.length>0))&&<div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="flex flex-wrap gap-2">{editing&&<Button size="sm" variant="secondary" disabled={saving} onClick={()=>setRows(old=>[...old,{key:crypto.randomUUID(),sort_order:old.length+1,name:"",weight:0,target:0,unit:"angka",direction:"max",source:"manual",rule:""}])}><Plus className="size-4"/>Tambah indikator</Button>}{!rows.length&&previousTargets.length>0&&<Button variant="secondary" size="sm" disabled={saving} onClick={()=>{setRows(makeRows(previousTargets).map(r=>({...r,key:crypto.randomUUID()})));setEditing(true)}}><Copy className="size-3.5"/>Salin periode sebelumnya</Button>}</div>
            {editing&&<div className="flex gap-2"><Button size="sm" variant="secondary" disabled={saving} onClick={()=>{setRows(saved.map(r=>({...r})));setEditing(false);setMessage("")}}>Batal</Button><Button size="sm" disabled={saving||Math.abs(rows.reduce((s,r)=>s+Number(r.weight),0)-100)>0.00001||rows.some(r=>!r.name.trim())} onClick={save}>{saving?"Menyimpan…":"Simpan"}</Button></div>}
          </div>}
          {message&&<p role="status" className="px-4 pb-3 text-[12px] text-[var(--s3-muted)]">{message}</p>}
        </Card>
      </TabsContent>
    </Tabs>
  </AppShell>;
}
