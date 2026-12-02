"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Search, Clock, CircleCheck, CircleX, ChevronRight, Pencil, Plus, Trash2, Copy } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Card, CardTitle } from "@/components/ui/card";
import { InsightList, type InsightEntry } from "@/components/spv3/insight-list";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Avatar } from "@/components/ui/avatar";
import { TableRow, TableHead, TableCell } from "@/components/ui/table";
import { skorIndikator } from "@/lib/skor";
import { formatDate, workdaysBetween } from "@/lib/date";
import { kpiTargetSummary, kpiTargetInsights } from "@/lib/insight";
import type { KpiIndicator, KpiStatus, KpiSource, Profile, Period } from "@/lib/types";

export type QueueRow = { id: string; indicatorId: string; userId: string; periodId: string; name: string; avatar: string | null; indicator: string; target: number; actual: number; weight: number; direction: "max" | "min"; unit: string; status: KpiStatus; canReview: boolean };
type Tab = "validation" | "target";
type FilterStatus = "all" | "diajukan" | "valid" | "ditolak";
type TargetRow = Omit<KpiIndicator, "id" | "user_id" | "period_id"> & { key: string };
const statusItems = [
  { value: "diajukan", label: "Menunggu", color: "var(--s3-warn)", icon: Clock },
  { value: "valid", label: "Valid", color: "var(--s3-ok)", icon: CircleCheck },
  { value: "ditolak", label: "Ditolak", color: "var(--s3-bad)", icon: CircleX },
] as const;
const sources: Record<KpiSource, string> = { otomatis:"Otomatis", semi_otomatis:"Semi-otomatis", manual:"Manual", dikosongkan:"Dikosongkan" };
const fmt = (n: number) => Number.isFinite(n) ? n.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "—";
const periodLabel = (p: Period) => formatDate(p.start_date) + " – " + formatDate(p.end_date);
const unit = (r: { unit: string }) => r.unit === "%" ? "%" : "";
const makeRows = (rows: KpiIndicator[]): TargetRow[] => rows.map(r => ({...r, key:r.id}));

function Filter({label, value, onChange, options}: {label:string;value:string;onChange:(v:string)=>void;options:{value:string;label:string}[]}) {
  return <Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label} className="h-10 w-full min-w-0 text-[12px] [&>span]:truncate"><SelectValue /></SelectTrigger><SelectContent className="max-w-[calc(100vw-32px)]">{options.map(o=><SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select>;
}

export function KpiManagement({me, teamSlug, members, user, periods, period, tab, queue, targets, previousTargets, canEdit, today, initialTheme}: {
  me:Profile;teamSlug?:string;members:Profile[];user:Profile;periods:Period[];period:Period|null;tab:Tab;queue:QueueRow[];targets:KpiIndicator[];previousTargets:KpiIndicator[];canEdit:boolean;today:string;initialTheme:"light"|"dark";
}) {
  const router = useRouter();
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
  const insights = kpiTargetInsights(summary,user.nickname);
  const narrative = insights.map(i=>i.text).join(" ");
  const limits = "Ringkasan konfigurasi target, bukan capaian aktual anggota. Perubahan draft belum tersimpan.";
  const targetInsights: InsightEntry[] = summary.n ? [
    {
      title: summary.totalWeight===100?"Bobot KPI sesuai":"Bobot KPI perlu diperiksa",
      context:"Bobot", summary:insights.map(i=>i.text).join(" "),
      finding:"Total bobot "+fmt(summary.totalWeight)+"% dari "+summary.n+" indikator. Total bobot harus 100%.",
      action:summary.totalWeight===100?"Pertahankan distribusi bobot saat memperbarui indikator.":"Sesuaikan bobot indikator sampai total tepat 100%.",
      metrics:[{label:"Total bobot",value:fmt(summary.totalWeight)+"%",status:summary.totalWeight===100?"positif":"perhatian"},{label:"Indikator",value:fmt(summary.n)}],
      limits,
    },
    {
      title:"Sumber perhitungan KPI", context:"Sumber", summary:summary.auto+" otomatis atau semi-otomatis; "+summary.manual+" manual.",
      finding:"Bobot indikator otomatis dan semi-otomatis mencakup "+fmt(summary.autoPct)+"% dari total bobot.",
      action:summary.manual?"Siapkan bukti realisasi untuk indikator manual sesuai aturan masing-masing.":"Pastikan sumber data otomatis tersedia sesuai aturan indikator.",
      metrics:[{label:"Otomatis / semi-otomatis",value:fmt(summary.auto)},{label:"Manual",value:fmt(summary.manual)},{label:"Dikosongkan",value:fmt(summary.kosong)},{label:"Bobot otomatis",value:fmt(summary.autoPct)+"%"}],
      limits,
    },
    {
      title:summary.noTarget.length?"Target belum lengkap":"Kesiapan periode",
      context:"Periode",summary:summary.total?fmt(summary.left)+" hari kerja tersisa.":"Periode belum tersedia.",
      finding:summary.noTarget.length?"Indikator belum memiliki target: "+summary.noTarget.map(i=>i.name).join(", ")+".":"Tidak ada indikator Max aktif tanpa target positif.",
      action:summary.noTarget.length?"Lengkapi target sesuai definisi dan aturan KPI existing.":summary.left===0?"Tinjau konfigurasi periode berikutnya.":"Pantau pengajuan realisasi sebelum periode berakhir.",
      metrics:[{label:"Sisa hari kerja",value:summary.total?fmt(summary.left):"—"},{label:"Target belum lengkap",value:fmt(summary.noTarget.length)}],limits,
    },
  ] : [];
  const themeParam = (params:URLSearchParams) => {if(document.documentElement.dataset.spv3==="dark")params.set("tema","gelap");return params;};
  const navigate = (next:Tab, u=user.id, p=period?.id??"") => router.push("/preview-dashboard/kpi-management-v3?"+themeParam(new URLSearchParams({tab:next,u,p})).toString());
  const review = (r:QueueRow) => router.push("/preview-dashboard/kpi-v3?"+themeParam(new URLSearchParams({u:r.userId,p:r.periodId,review:r.indicatorId,from:"validation"})).toString());
  const update = (key:string, patch:Partial<TargetRow>) => setRows(old=>old.map(r=>r.key===key?{...r,...patch}:r));
  const save = () => {
    if (!canEdit || !period || rows.reduce((sum,r)=>sum+Number(r.weight),0)!==100) return;
    if(rows.some(r=>!r.name.trim()))return setMessage("Nama indikator tidak boleh kosong.");
    const names=rows.map(r=>r.name.trim().toLowerCase());
    if(new Set(names).size!==names.length)return setMessage("Ada nama indikator yang dobel.");
    setSaved(rows.map(r=>({...r})));setEditing(false);setMessage("Perubahan simulasi — database tidak berubah.");
  };
  const targetMetrics = [
    { label:"Total bobot", value:fmt(summary.totalWeight)+"%", sub:summary.n+" indikator", color:summary.totalWeight===100?"var(--s3-ok)":"var(--s3-bad)" },
    { label:"Dihitung otomatis", value:fmt(summary.autoPct)+"%", sub:summary.manual+" manual", color:"var(--s3-action-text)" },
    { label:"Sisa hari kerja", value:summary.total?fmt(summary.left):"—", sub:summary.total?"dari "+summary.total+" hari":"Periode belum dipilih", color:"var(--s3-text)" },
  ];
  return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/validasi" initialTheme={initialTheme}>
    <PageHeader title={tab==="validation"?"KPI Validation":"Target KPI"} indicator={<PreviewIndicator>PRATINJAU · SIMULASI</PreviewIndicator>} action={periods.length>0&&<div className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0 text-[var(--s3-muted)]"/><Filter label="Periode" value={period?.id??periods[0].id} options={periods.map(p=>({value:p.id,label:periodLabel(p)}))} onChange={p=>navigate(tab,user.id,p)}/></div>}/>
    <Tabs value={tab} onValueChange={v=>navigate(v==="target"?"target":"validation")} className="min-w-0">
      <TabsList className="w-fit gap-1 p-1"><TabsTrigger value="validation" className="h-8 px-3 text-[13px] font-medium">Validasi KPI</TabsTrigger><TabsTrigger value="target" className="h-8 px-3 text-[13px] font-medium">Pengaturan Target</TabsTrigger></TabsList>
      <TabsContent value="validation" className="mt-3 space-y-3">
        <Card className="min-w-0 p-3">
          <div className="grid grid-cols-3 divide-x divide-[var(--s3-border)]">
            {statusItems.map(m=>{const Icon=m.icon;const selected=status===m.value;return <div key={m.value} className="min-w-0 px-1"><button type="button" aria-pressed={selected} onClick={()=>setStatus(selected?"all":m.value)} className={`s3-focus flex min-h-[72px] w-full min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg px-1 py-2 transition-colors hover:bg-[var(--s3-nested)] ${selected?"bg-[var(--s3-nested)]":""}`}><span className="flex items-center justify-center gap-1.5 text-[12px] font-medium leading-tight text-[var(--s3-muted)]"><Icon className="size-3.5 shrink-0" style={{color:m.color}}/>{m.label}</span><strong className="s3-tnum text-[30px] font-semibold leading-none tracking-tight sm:text-[32px]" style={{color:m.color}}>{scope.filter(r=>r.status===m.value).length}</strong></button></div>;})}
          </div>
        </Card>
        <div className="flex min-w-0 flex-wrap items-center gap-2 md:flex-nowrap">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-48"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-[var(--s3-muted)]"/><Input aria-label="Cari anggota atau indikator" value={query} placeholder="Cari anggota atau indikator..." className="h-10 pl-9" onChange={e=>setQuery(e.target.value)}/></div>
          <div className="min-w-0 flex-1 basis-[130px] md:flex-none md:w-44"><Filter label="Filter anggota" value={member} onChange={setMember} options={[{value:"all",label:"Semua anggota"},...members.map(m=>({value:m.id,label:m.nickname}))]}/></div>
          <div className="min-w-0 flex-1 basis-[120px] md:flex-none md:w-40"><Filter label="Filter status" value={status} onChange={v=>setStatus(v as FilterStatus)} options={[{value:"all",label:"Semua status"},...statusItems.map(m=>({value:m.value,label:m.label}))]}/></div>
        </div>
        <Card className="min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3"><CardTitle>Pengajuan KPI</CardTitle><span className="text-[12px] text-[var(--s3-muted)]">{filtered.length} pengajuan</span></div>
          <div className="max-w-full overflow-x-auto" tabIndex={0} aria-label="Tabel pengajuan KPI">
            <table className="s3-tnum w-full min-w-[640px] border-collapse text-[13px]">
              <thead className="border-b border-[var(--s3-border)]"><tr><TableHead className="pl-4">Anggota / Indikator</TableHead>{["Target","Realisasi","Capaian"].map(x=><TableHead key={x} className="text-center">{x}</TableHead>)}<TableHead>Status</TableHead><TableHead className="text-right pr-4"><span className="sr-only">Aksi</span></TableHead></tr></thead>
              <tbody>{filtered.map(r=>{const st=statusItems.find(s=>s.value===r.status);const score=skorIndikator({weight:r.weight,target:r.target,direction:r.direction,realisasi:r.actual});return <TableRow key={r.id}><TableCell className="pl-4"><div className="flex min-w-[155px] items-center gap-2.5"><Avatar name={r.name} src={r.avatar} size={34}/><div className="min-w-0"><strong className="block text-[13px] font-semibold">{r.name}</strong><span className="block text-[12px] text-[var(--s3-muted)]">{r.indicator}</span></div></div></TableCell><TableCell className="whitespace-nowrap text-center">{r.direction==="min"?"≤ ":""}{fmt(r.target)}{unit(r)}</TableCell><TableCell className="whitespace-nowrap text-center font-medium text-[var(--s3-action-text)]">{fmt(r.actual)}{unit(r)}</TableCell><TableCell className="whitespace-nowrap text-center" style={{color:score===null?"var(--s3-muted)":score>=100?"var(--s3-ok)":"var(--s3-warn)"}}>{score===null?"—":fmt(score)+"%"}</TableCell><TableCell className="whitespace-nowrap text-[12px]" style={{color:st?.color}}>{st?.label??"—"}</TableCell><TableCell className="pr-4 text-right"><Button size="sm" variant="secondary" className="h-8 gap-1 bg-[var(--s3-card)] px-2.5 text-[12px]" onClick={()=>review(r)}>{r.status==="diajukan"&&r.canReview?"Review":"Detail"}<ChevronRight className="size-3.5"/></Button></TableCell></TableRow>;})}</tbody>
            </table>
          </div>
          {!filtered.length&&<p className="px-4 py-7 text-center text-[13px] text-[var(--s3-muted)]">Tidak ada pengajuan yang sesuai.</p>}
        </Card>
      </TabsContent>
      <TabsContent value="target" className="mt-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2"><div className="w-full sm:w-48"><Filter label="Anggota" value={user.id} onChange={u=>navigate("target",u)} options={members.map(m=>({value:m.id,label:m.nickname}))}/></div></div>
        <div className="grid min-w-0 items-stretch gap-3 lg:grid-cols-2">
          <Card className="flex min-w-0 items-center p-3 sm:p-4">
            <div className="grid w-full min-w-0 grid-cols-3 divide-x divide-[var(--s3-border)]">
              {targetMetrics.map(m=><div key={m.label} className="flex min-w-0 flex-col items-center justify-center gap-1.5 px-1.5 py-2 text-center"><span className="text-[12px] font-medium leading-tight text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum text-[25px] font-semibold leading-none tracking-tight sm:text-[30px]" style={{color:m.color}}>{m.value}</strong><span className="text-[11px] leading-tight text-[var(--s3-muted)]">{m.sub}</span></div>)}
            </div>
          </Card>
          <InsightList items={targetInsights} period={period?periodLabel(period):undefined} narrative={narrative} title="Insight Target KPI" showExperiment={false} className="h-full"/>
        </div>
        <Card className="min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"><div className="flex items-center gap-2"><Avatar name={user.nickname} src={user.avatar_url} size={34}/><div><CardTitle className="text-[14px]">{user.nickname}</CardTitle><p className="text-[12px] text-[var(--s3-muted)]">{user.job_title}</p></div></div>{canEdit&&period&&!editing&&<Button size="sm" variant="secondary" onClick={()=>{setMessage("");setEditing(true)}}><Pencil className="size-3.5"/>Ubah target</Button>}</div>
          <div className="max-w-full overflow-x-auto" tabIndex={0} aria-label="Tabel target KPI">
            <table className="s3-tnum w-full min-w-[650px] border-collapse text-[13px]"><thead className="border-y border-[var(--s3-border)]"><tr><TableHead className="pl-4">Indikator</TableHead><TableHead className="text-center">Bobot</TableHead><TableHead className="text-center">Target</TableHead><TableHead>Sumber</TableHead>{editing&&<TableHead><span className="sr-only">Hapus</span></TableHead>}</tr></thead>
            <tbody>{rows.map(r=><TableRow key={r.key}><TableCell className="min-w-[180px] pl-4">{editing?<div className="space-y-1"><Input className="h-9" aria-label="Nama indikator" value={r.name} onChange={e=>update(r.key,{name:e.target.value})}/><Input className="h-8 text-[12px]" aria-label="Aturan hitung" value={r.rule} onChange={e=>update(r.key,{rule:e.target.value})}/></div>:<><strong className="block font-semibold">{r.name}</strong>{r.rule&&<span className="block text-[12px] text-[var(--s3-muted)]">{r.rule}</span>}</>}</TableCell><TableCell className="text-center">{editing?<Input className="mx-auto h-9 w-20 text-center" aria-label="Bobot" type="number" min={0} max={100} value={r.weight} onChange={e=>update(r.key,{weight:Number(e.target.value)})}/>:fmt(r.weight)+"%"}</TableCell><TableCell className="text-center">{editing?<div className="flex items-center justify-center gap-1"><Input className="h-9 w-20 text-center" aria-label="Target" type="number" value={r.target} onChange={e=>update(r.key,{target:Number(e.target.value)})}/><div className="w-16"><Filter label="Satuan" value={r.unit} onChange={v=>update(r.key,{unit:v})} options={[{value:"angka",label:"#"},{value:"%",label:"%"}]}/></div></div>:<span className="font-medium text-[var(--s3-action-text)]">{r.direction==="min"?"≤ ":""}{fmt(r.target)}{unit(r)}</span>}</TableCell><TableCell>{editing?<div className="min-w-[140px] space-y-1"><Filter label="Sumber" value={r.source} onChange={v=>update(r.key,{source:v as KpiSource})} options={Object.entries(sources).map(([value,label])=>({value,label}))}/><Filter label="Arah" value={r.direction} onChange={v=>update(r.key,{direction:v as "max"|"min"})} options={[{value:"max",label:"Max"},{value:"min",label:"Min"}]}/></div>:sources[r.source]}</TableCell>{editing&&<TableCell><Button size="sm" variant="ghost" aria-label={"Hapus "+r.name} className="px-2 text-[var(--s3-bad)]" onClick={()=>setRows(old=>old.filter(x=>x.key!==r.key))}><Trash2 className="size-4"/></Button></TableCell>}</TableRow>)}</tbody>
            <tfoot className="border-t border-[var(--s3-border)] bg-[var(--s3-nested)]"><tr><TableCell className="pl-4 font-semibold">Total bobot</TableCell><TableCell className="text-center font-semibold" style={{color:summary.totalWeight===100?"var(--s3-ok)":"var(--s3-bad)"}}>{fmt(summary.totalWeight)}%</TableCell><TableCell colSpan={editing?3:2}/></tr></tfoot></table>
          </div>
          {!rows.length&&<p className="p-5 text-center text-[13px] text-[var(--s3-muted)]">Belum ada target pada periode ini.</p>}
          {canEdit&&period&&<div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="flex flex-wrap gap-2">{editing&&<Button size="sm" variant="secondary" onClick={()=>setRows(old=>[...old,{key:crypto.randomUUID(),sort_order:old.length+1,name:"",weight:0,target:0,unit:"angka",direction:"max",source:"manual",rule:""}])}><Plus className="size-4"/>Tambah indikator</Button>}{!rows.length&&previousTargets.length>0&&<Button variant="secondary" size="sm" onClick={()=>{setRows(makeRows(previousTargets).map(r=>({...r,key:crypto.randomUUID()})));setEditing(true)}}><Copy className="size-3.5"/>Salin periode sebelumnya</Button>}</div>
            {editing&&<div className="flex gap-2"><Button size="sm" variant="secondary" onClick={()=>{setRows(saved.map(r=>({...r})));setEditing(false);setMessage("")}}>Batal</Button><Button size="sm" disabled={rows.reduce((s,r)=>s+Number(r.weight),0)!==100||rows.some(r=>!r.name.trim())} onClick={save}>Simpan</Button></div>}
          </div>}
          {message&&<p role="status" className="px-4 pb-3 text-[12px] text-[var(--s3-muted)]">{message}</p>}
        </Card>
      </TabsContent>
    </Tabs>
  </AppShell>;
}
