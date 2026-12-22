"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, CircleDashed, XCircle, Ellipsis, Gauge, Check, X, ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { KpiGauge } from "@/components/spv3/kpi-gauge";
import { SmoothAreaChart } from "@/components/spv3/charts";
import type { TimelinePoint } from "@/lib/kpi-preview-timeline";
import { Card, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { skorIndikator, skorAkhir, skorKpi } from "@/lib/skor";
import { activeSourceRules,isSystemKpi,isCurrentValidation } from "@/lib/kpi-source-validation";
import { validateSystemKpi } from "./validate-system-action";
import { isFollowerTarget, type FollowerBaseline } from "@/lib/follower-target-yoy";
import { formatDate } from "@/lib/date";
import { punyaBuktiManual } from "@/lib/kpi-bukti";
import { BuktiList } from "./bukti-list";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { canEditTodoScope } from "@/lib/todo-operational";
import { canWriteKpi, isSubmittableKpi, canReviewStoredKpi } from "@/lib/kpi-operational";
import type { KpiIndicator, KpiRealisasi, KpiStatus, Period, Profile, Team } from "@/lib/types";
import type { Usulan } from "@/lib/kpi-otomatis";

type Stage = KpiStatus | "kosong";
type Draft = { value: string; proof: string; notes: string; stage: Stage; reason: string; dirty: boolean };
const STATUS = {
  valid: { label: "Valid", icon: CheckCircle2, color: "var(--s3-ok)" },
  diajukan: { label: "Menunggu", icon: Clock, color: "var(--s3-warn)" },
  ditolak: { label: "Ditolak", icon: XCircle, color: "var(--s3-bad)" },
  draft: { label: "Draft", icon: CircleDashed, color: "var(--s3-muted)" },
  kosong: { label: "Belum diisi", icon: CircleDashed, color: "var(--s3-muted)" },
};
const fmt = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
const unit = (i: KpiIndicator) => i.unit === "%" ? "%" : "";
const periodLabel = (p: Period) => `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}`;
const numeric = (v: string) => v.trim() !== "" && Number.isFinite(Number(v.replace(",", "."))) && Number(v.replace(",", ".")) >= 0 ? Number(v.replace(",", ".")) : null;
const editClass = "h-9 w-full max-w-[90px] px-1.5 s3-kpi-input";
const textareaClass = "s3-focus min-h-20 w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 text-[13px]";
function BuktiCount({ usulan, proof, notes }: { usulan?: Usulan; proof: string; notes: string }) {
  const n = (usulan?.bukti?.filter(b => b.dihitung).length ?? 0) + (punyaBuktiManual(proof, notes) ? 1 : 0);
  return <span className="block text-[11px] font-normal text-[var(--s3-muted)]">{n ? `${n} bukti` : "Belum ada bukti"}</span>;
}
type Props = { me: Profile; user: Profile; members: Profile[]; teams: Team[]; periods: Period[]; period: Period | null; indicators: KpiIndicator[]; realisasi: KpiRealisasi[]; usulan: Record<string, Usulan>; timeline: TimelinePoint[]; bisaValidasi: boolean; initialTheme: "light" | "dark"; fixture?: boolean; operational?: boolean; reviewIndicator?: string; fromValidation?: boolean; followerBaseline?: FollowerBaseline | null; campaignPanel?:ReactNode };

export function KpiPreview({ me, user, members, teams, periods, period, indicators, realisasi, usulan, timeline, bisaValidasi, initialTheme, fixture = false, operational = false, reviewIndicator, fromValidation = false, followerBaseline, campaignPanel }: Props) {
  const router = useRouter();
  const writable = canWriteKpi(operational, fixture, period?.status);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  type Stored = KpiRealisasi & { updated_at?: string };
  const [stored, setStored] = useState<Stored[]>(realisasi);
  const reviewRow = useRef<HTMLTableRowElement>(null);
  const reviewCard = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Di HP yang tampil kartu, di layar lebar yang tampil baris tabel: pilih yang sedang terlihat.
    const target = [reviewRow.current, reviewCard.current].find(el => el && el.offsetParent !== null);
    if (!reviewIndicator || !target) return;
    target.scrollIntoView({ block: "center", inline: "nearest" });
    target.focus({ preventScroll: true });
  }, [reviewIndicator]);
  const [fixtureRole, setFixtureRole] = useState(me.role);
  const actingRole = fixture ? fixtureRole : me.role;
  const canValidate = !saving && (fixture ? actingRole !== "member" : bisaValidasi && (!operational || writable));
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => Object.fromEntries<Draft>(indicators.map(i => {
    const r = realisasi.find(x => x.indicator_id === i.id);
    return [i.id, { value: r ? String(r.nilai) : usulan[i.id] && Number.isFinite(usulan[i.id].nilai) ? String(usulan[i.id].nilai) : "", proof: r?.bukti_url ?? "", notes: r?.catatan ?? "", stage: r?.status ?? "kosong", reason: r?.catatan_validasi ?? "", dirty: false }];
  })));
  const [detail, setDetail] = useState<string | null>(null);
  const [reject, setReject] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [timelineFilter, setTimelineFilter] = useState("all");
  const team = teams.find(t => t.id === user.team_id);
  const myTeam = teams.find(t => t.id === me.team_id);
  const canFill = !saving && (fixture || (canEditTodoScope(me,user) && (!operational || writable)));
  const linked = (id:string) => {
    const i=indicators.find(x=>x.id===id);
    return !fixture&&activeSourceRules(period)&&!!i&&isSystemKpi(i,user.role);
  };
  const editable = (id: string) => canFill && (drafts[id].stage !== "valid" || (!operational && canValidate));
  const change = (id: string, next: Partial<Draft>) => {
    if (!editable(id) || (linked(id) && next.value!==undefined && next.value!==String(usulan[id]?.nilai))) return;
    setDrafts(old => ({ ...old, [id]: { ...old[id], ...next, dirty: true, stage: "draft" } }));
    setMessage("");
  };
  const rows = indicators.map(i => {
    const d = drafts[i.id];
    const manual = numeric(d.value);
    const auto = usulan[i.id]?.nilai;
    const hasAuto=typeof auto==="number"&&Number.isFinite(auto);
    const usesAuto = linked(i.id)?hasAuto:(operational ? d.stage === "kosong" && !d.dirty : d.stage !== "valid") && hasAuto;
    const ind = { weight: Number(i.weight), target: Number(i.target), direction: i.direction, realisasi: linked(i.id)?(hasAuto?auto!:null):usesAuto&&auto!==undefined?auto:manual };
    const current=isCurrentValidation(i,user.role,stored.find(x=>x.indicator_id===i.id),usulan[i.id],!fixture&&activeSourceRules(period));
    const stale=d.stage==="valid"&&!current&&linked(i.id);
    return { i, d, ind, usesAuto, stale, current, score: skorIndikator(ind), points: skorAkhir(ind) };
  });
  const total = skorKpi(rows.map(r => r.ind));
  const verifiedRows=rows.filter(r=>r.d.stage==="valid"&&!r.stale);
  const verified = skorKpi(verifiedRows.map(r => r.ind));
  const timelineOptions = indicators.filter(i => i.source === "otomatis" || i.source === "semi_otomatis" || /penambahan likes tiktok/i.test(i.name) || !!usulan[i.id]);
  const timelineIndicator = timelineOptions.find(i => i.id === timelineFilter);
  const chartData = timelineIndicator ? timeline.flatMap(p => {
    const v = p.values[timelineIndicator.id];
    return v ? [{ date: p.date, score: v.score, raw: v.value, available: 1, total: 1 }] : [];
  }) : timeline.map(p => ({ date: p.date, score: p.score, raw: p.score, available: p.available, total: p.total }));
  const latest = chartData[chartData.length - 1];
  const currentProposal = timelineIndicator ? usulan[timelineIndicator.id] : undefined;
  const currentIndicatorScore = timelineIndicator && currentProposal ? skorIndikator({ weight: Number(timelineIndicator.weight), target: Number(timelineIndicator.target), direction: timelineIndicator.direction, realisasi: currentProposal.nilai }) : null;
  const automatic = indicators.flatMap(i => { const u = usulan[i.id]; return u && Number.isFinite(u.nilai) ? [{ weight: Number(i.weight), target: Number(i.target), direction: i.direction, realisasi: u.nilai }] : []; });
  const automaticTotal = skorKpi(automatic);
  const selected = rows.find(r => r.i.id === detail);
  const dirtyCount = rows.filter(r => r.d.dirty).length;
  const canSubmitRow = (d: Draft, id?:string) => (!id || !linked(id) || (usulan[id]!==undefined && numeric(d.value)===usulan[id].nilai)) && isSubmittableKpi(d.stage,d.dirty,numeric(d.value),operational);
  const submitCount = rows.filter(r => canSubmitRow(r.d,r.i.id)).length;
  const navigate = async (u: string, p: string) => {
    if (busy.current) return;
    if (dirtyCount && !await askConfirm("Buang perubahan yang belum disimpan?")) return;
    const params = new URLSearchParams({ u, p });
    if (operational) params.set("mode","operasional");
    if (document.documentElement.dataset.spv3 === "dark") params.set("tema", "gelap");
    router.push(`/preview-dashboard/kpi-v3?${params}`);
  };
  const fixtureLink = (role: "staff" | "leader" | "spv") => {
    setFixtureRole(role === "staff" ? "member" : role === "leader" ? "leader" : "super_admin");
    setDetail(null); setReject(null); setReason(""); setMessage("");
  };
  const submit = async () => {
    if (!canFill || busy.current) return;
    if (rows.some(r => canSubmitRow(r.d,r.i.id) && numeric(r.d.value) === null)) return setMessage("Isi angka realisasi 0 atau lebih pada setiap perubahan.");
    if (rows.some(r => canSubmitRow(r.d,r.i.id) && r.d.proof.trim() && !/^https?:\/\/\S+$/i.test(r.d.proof.trim()))) return setMessage("Link bukti harus diawali http:// atau https://.");
    const tanpaBukti = rows.filter(r => canSubmitRow(r.d,r.i.id) && !linked(r.i.id) && !usulan[r.i.id]?.bukti?.length && !punyaBuktiManual(r.d.proof,r.d.notes));
    if (tanpaBukti.length) { setDetail(tanpaBukti[0].i.id); return setMessage(`Isi link bukti atau catatan dulu: ${tanpaBukti.map(r => r.i.name).join(", ")}.`); }
    if (writable) {
      if (!period) return;
      const pending = rows.filter(r=>canSubmitRow(r.d,r.i.id));
      if (!await askConfirm(`Ajukan ${pending.length} indikator?`)) return;
      if (!pending.length) return;
      busy.current = true; setSaving(true); setMessage("");
      let completed = 0;
      try {
        const db = createClient();
        const check = await db.from("periods").select("status").eq("id",period.id).single();
        if(check.error || check.data?.status !== "berjalan") throw new Error("Periode tidak aktif");
        for (const row of pending) {
          const original = stored.find(x=>x.indicator_id===row.i.id);
          const payload = {nilai:numeric(row.d.value)!,bukti_url:row.d.proof.trim()||null,catatan:row.d.notes.trim(),status:"diajukan" as const};
          if (original && (original.status === "valid" || !original.updated_at)) throw new Error("Data berubah");
          const res = original
            ? await db.from("kpi_realisasi").update(payload).eq("id",original.id).eq("user_id",user.id).eq("indicator_id",row.i.id).eq("updated_at",original.updated_at!).neq("status","valid").select().single<Stored>()
            : await db.from("kpi_realisasi").insert({indicator_id:row.i.id,...payload}).select().single<Stored>();
          if(res.error || !res.data) throw res.error ?? new Error("Data tidak dikembalikan");
          const saved = res.data;
          setStored(old=>[...old.filter(x=>x.indicator_id!==saved.indicator_id),saved]);
          setDrafts(old=>({...old,[saved.indicator_id]:{value:String(saved.nilai),proof:saved.bukti_url??"",notes:saved.catatan??"",stage:saved.status,reason:saved.catatan_validasi??"",dirty:false}}));
          completed++;
        }
        setMessage(completed+" indikator tersimpan dan diajukan.");
      } catch(err) { setMessage(completed+" dari "+pending.length+" tersimpan. Pengajuan berikutnya berhenti. "+pesanError(err)+" Muat ulang bila data berubah."); }
      finally {busy.current=false;setSaving(false);}
      return;
    }
    if (operational) return;
    setDrafts(old => Object.fromEntries<Draft>(Object.entries(old).map(([id,d]) => [id, canSubmitRow(d,id) ? { ...d, stage: "diajukan", dirty: false } : d])));
    setMessage("Pengajuan simulasi berhasil. Tidak ada data yang disimpan ke database.");
  };
  const reopen=async(id:string)=>{
    if(!writable||!canValidate||busy.current||!period||drafts[id]?.stage!=="valid")return;
    const original=stored.find(x=>x.indicator_id===id);
    if(!original?.updated_at||original.status!=="valid")return setMessage("Muat ulang realisasi sebelum koreksi.");
    if(!await askConfirm({title:"Buka kembali KPI?",message:"Nilai ini tidak lagi berstatus Valid sampai diajukan dan divalidasi ulang. Nilai dan bukti yang lama tetap ada sebagai draft.",confirmLabel:"Buka kembali",danger:true}))return;
    busy.current=true;setSaving(true);setMessage("");
    try{
      const db=createClient();
      const check=await db.from("periods").select("status").eq("id",period.id).single();
      if(check.error||check.data?.status!=="berjalan")throw Error("Periode tidak aktif");
      const r=await db.from("kpi_realisasi").update({status:"draft"}).eq("id",original.id).eq("indicator_id",id).eq("user_id",user.id).eq("status","valid").eq("updated_at",original.updated_at).select().single<Stored>();
      if(r.error||!r.data)throw r.error??Error("Data berubah");
      const saved=r.data;setStored(old=>old.map(x=>x.id===saved.id?saved:x));
      setDrafts(old=>({...old,[id]:{value:String(saved.nilai),proof:saved.bukti_url??"",notes:saved.catatan??"",stage:saved.status,reason:saved.catatan_validasi??"",dirty:false}}));
      setMessage("KPI dibuka kembali. Koreksi lalu ajukan untuk validasi ulang.");
    }catch(e){setMessage("KPI belum dibuka kembali. "+pesanError(e));}finally{busy.current=false;setSaving(false);}
  };
  const validate = async (id: string, stage: "valid" | "ditolak", note = "") => {
    if (!canValidate || drafts[id].stage !== "diajukan" || (stage === "ditolak" && !note.trim())) return;
    if(stage==="valid"&&linked(id)&&(!usulan[id]||numeric(drafts[id].value)!==usulan[id].nilai))return setMessage("Nilai sumber berubah atau belum tersedia. Tolak pengajuan lama dan gunakan nilai terbaru sebelum validasi.");
    if (writable) {
      if (busy.current || !period) return;
      if (!await askConfirm(stage==="valid"?"Validasi realisasi yang tersimpan?":"Tolak realisasi yang tersimpan?")) return;
      const original = stored.find(x=>x.indicator_id===id);
      if (!original || !original.updated_at || !canReviewStoredKpi(original.status,original.updated_at,drafts[id].dirty)) return setMessage("Muat ulang data pengajuan terlebih dahulu.");
      busy.current=true;setSaving(true);setMessage("");
      try {
        const db=createClient();
        const check=await db.from("periods").select("status").eq("id",period.id).single();
        if(check.error||check.data?.status!=="berjalan") throw new Error("Periode tidak aktif");
        const res=stage==="valid"&&linked(id)
          ?await validateSystemKpi({id:original.id,indicatorId:id,userId:user.id,periodId:period.id,version:original.updated_at})
          :await db.from("kpi_realisasi").update({status:stage,catatan_validasi:note.trim()}).eq("id",original.id).eq("user_id",user.id).eq("indicator_id",id).eq("status","diajukan").eq("updated_at",original.updated_at).select().single<Stored>();
        if(res.error||!res.data) throw res.error??new Error("Data tidak dikembalikan");
        const saved=res.data;
        setStored(old=>old.map(x=>x.id===saved.id?saved:x));
        setDrafts(old=>({...old,[id]:{value:String(saved.nilai),proof:saved.bukti_url??"",notes:saved.catatan??"",stage:saved.status,reason:saved.catatan_validasi??"",dirty:false}}));
        setReject(null);setReason("");setMessage("Hasil validasi tersimpan.");
      } catch(err){setMessage("Validasi belum tersimpan. "+pesanError(err)+" Muat ulang bila data berubah.");}
      finally{busy.current=false;setSaving(false);}
      return;
    }
    if (operational) return;
    setDrafts(old => ({ ...old, [id]: { ...old[id], stage, reason: note, dirty: false } }));
    setReject(null); setReason(""); setMessage("Validasi simulasi — database tidak berubah.");
  };
  return (
    <AppShell role={actingRole} teamSlug={myTeam?.slug} activeHref={fromValidation ? "/validasi" : actingRole==="member"?"/target-kpi":"/scorecard"} initialTheme={initialTheme} dataFixture={fixture}>
      {operational && !writable && <p className="text-[12px] text-[var(--s3-muted)]">Hanya periode berjalan yang dapat diubah.</p>}
      {fromValidation && <div><Button variant="ghost" size="sm" onClick={async () => { const params = new URLSearchParams({p: period?.id ?? ""}); if (operational) params.set("mode","operasional"); if (document.documentElement.dataset.spv3 === "dark") params.set("tema","gelap"); if (busy.current || (dirtyCount && !await askConfirm("Buang perubahan yang belum disimpan?"))) return; router.push(`/preview-dashboard/kpi-management-v3?${params}`); }}><ArrowLeft className="size-4"/>Antrean validasi</Button></div>}
      <PageHeader title="KPI" date={period ? periodLabel(period) : undefined} indicator={<PreviewIndicator>{fixture ? "DATA CONTOH" : writable ? "OPERASIONAL" : operational ? "PERIODE TERKUNCI" : "DATA AKTUAL · SIMULASI"}</PreviewIndicator>} action={<>
        {fixture ? <div className="flex flex-wrap gap-1">{(["staff","leader","spv"] as const).map(role => <Button key={role} size="sm" variant={(role === "staff" ? actingRole === "member" : role === "leader" ? actingRole === "leader" : actingRole === "super_admin") ? "primary" : "secondary"} onClick={() => fixtureLink(role)}>{role === "spv" ? "SPV" : role === "staff" ? "Staff" : "Leader"}</Button>)}</div> : <>
          {members.length > 1 && <Select value={user.id} onValueChange={id => navigate(id, period?.id ?? "")}><SelectTrigger aria-label="Anggota"><SelectValue /></SelectTrigger><SelectContent>{members.map(m => <SelectItem key={m.id} value={m.id}>{m.nickname}</SelectItem>)}</SelectContent></Select>}
          {periods.length > 0 && <Select value={period?.id ?? ""} onValueChange={id => navigate(user.id, id)}><SelectTrigger aria-label="Periode"><SelectValue placeholder="Periode" /></SelectTrigger><SelectContent>{periods.map(p => <SelectItem key={p.id} value={p.id}>{periodLabel(p)}</SelectItem>)}</SelectContent></Select>}
        </>}
        {process.env.NODE_ENV !== "production" && !fixture && me.role === "super_admin" && <Button size="sm" variant="secondary" onClick={() => router.push(`/preview-dashboard/kpi-v3?mode=fixture&role=staff${document.documentElement.dataset.spv3 === "dark" ? "&tema=gelap" : ""}`)}>Data contoh</Button>}
        {fixture && <Button size="sm" variant="secondary" onClick={() => router.push(`/preview-dashboard/kpi-v3${document.documentElement.dataset.spv3 === "dark" ? "?tema=gelap" : ""}`)}>Data aktual</Button>}
        {me.role !== "member" && !fixture && <Button asChild size="sm" variant="secondary"><a href={`/preview-dashboard/kpi-management-v3?tab=target&u=${encodeURIComponent(user.id)}&p=${encodeURIComponent(period?.id ?? "")}${initialTheme === "dark" ? "&tema=gelap" : ""}`}>Pengaturan target</a></Button>}
      </>} />
      {campaignPanel}
      <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card className="flex min-w-0 flex-col p-4 font-sans sm:p-5">
          <div className="flex items-center justify-between"><CardTitle>KPI Score sekarang</CardTitle><Gauge className="size-4 text-[var(--s3-muted)]" /></div>
          <div className="mx-auto flex w-full max-w-[200px] flex-1 items-center justify-center md:max-w-none"><KpiGauge score={total} hasData={rows.some(r=>r.ind.realisasi!==null&&r.ind.weight>0)} /></div>
          <div className="flex items-center justify-between border-t border-[var(--s3-border)] pt-3 text-[12px]"><span className="text-[var(--s3-muted)]">Tervalidasi</span><strong className="s3-tnum text-[var(--s3-action-text)]">{verifiedRows.length ? fmt(verified) : "—"}</strong></div>
        </Card>
        <Card className="flex min-w-0 flex-col gap-3 p-4 font-sans sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><CardTitle>KPI Timeline</CardTitle><p className="mt-1 text-[12px] text-[var(--s3-muted)]">{timelineIndicator ? "Skor indikator otomatis per hari" : "Kontribusi skor otomatis per hari"}</p></div>
            <div className="text-right"><strong className="s3-tnum text-xl font-bold text-[var(--s3-text)]">{timelineIndicator ? currentIndicatorScore === null ? "—" : fmt(currentIndicatorScore) : automatic.length ? fmt(automaticTotal) : "—"}</strong><p className="text-[11px] text-[var(--s3-muted)]">{timelineIndicator && currentProposal ? `${fmt(currentProposal.nilai)}${unit(timelineIndicator)} · otomatis` : "Otomatis saat ini"}</p></div>
          </div>
          <div className="min-w-0">
            <Select value={timelineFilter} onValueChange={setTimelineFilter}>
              <SelectTrigger aria-label="Filter indikator KPI" className="h-9 w-full min-w-0 max-w-[300px] rounded-lg text-[12px] [&>span]:truncate">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent className="max-w-[calc(100vw-32px)]">
                <SelectItem value="all">All</SelectItem>
                {timelineOptions.map(i => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {chartData.length >= 2 ? <div className="min-w-0 flex-1"><SmoothAreaChart key={timelineFilter} data={chartData} xKey="date" yKey="score" label={timelineIndicator ? "Skor indikator" : "Skor otomatis terekonstruksi"} height={204} xFormatter={v=>formatDate(String(v))} tooltipLabel={v=>{
            const point = chartData.find(p=>p.date===String(v));
            const date = formatDate(String(v),{day:"numeric",month:"long",year:"numeric"});
            return timelineIndicator && point ? `${date} · Realisasi ${fmt(point.raw)}${unit(timelineIndicator)}` : `${date} · ${point?.available??0}/${point?.total??0} indikator`;
          }} valueFormatter={v=>fmt(Number(v))+" poin"} ariaLabel={timelineIndicator ? `Grafik skor otomatis ${timelineIndicator.name}` : "Grafik kontribusi KPI otomatis harian berdasarkan data yang dapat direkonstruksi"} yMax={Math.max(100,...chartData.map(p=>Math.ceil(p.score/10)*10))} /></div> : <div className="s3-nested flex min-h-[204px] flex-1 flex-col items-center justify-center gap-1 px-4 text-center"><strong className="text-sm font-semibold">{latest ? fmt(latest.score)+" poin · "+formatDate(latest.date) : "Riwayat belum tersedia"}</strong><p className="text-xs text-[var(--s3-muted)]">Grafik membutuhkan minimal dua tanggal dengan data.</p></div>}
          <p className="border-t border-[var(--s3-border)] pt-2 text-[11px] text-[var(--s3-muted)]">{fixture ? "Data contoh" : latest ? timelineIndicator ? "Rekonstruksi dari tanggal yang memiliki data. Skor indikator 0–100+ sebelum bobot." : `Rekonstruksi · ${latest.available}/${latest.total} indikator tersedia pada ${formatDate(latest.date)}. Cakupan bisa berubah per hari.` : "Riwayat belum tersedia. Nilai otomatis saat ini tetap ditampilkan."}</p>
        </Card>
      </div>
      <Card className="w-full min-w-0 max-w-full overflow-hidden font-sans">
        <div className="flex items-center gap-3 p-4 sm:p-5"><Avatar name={user.nickname} src={fixture ? null : user.avatar_url} size={38} /><div className="min-w-0 flex-1"><h2 className="text-[14px] font-bold">{user.nickname}</h2><p className="text-[12px] text-[var(--s3-muted)]">{user.job_title}{team ? ` · ${team.name}` : ""}</p></div><span className="shrink-0 text-[12px] text-[var(--s3-muted)]">{rows.length} indikator</span></div>
        <div className="flex items-center justify-between border-t border-[var(--s3-border)] px-4 py-3 sm:px-5"><CardTitle>KPI Scorecard</CardTitle><span className="text-[12px] text-[var(--s3-muted)]">{fixture || !operational ? "Simulasi lokal" : writable ? "Data aktual" : "Periode terkunci"}</span></div>
        {rows.length ? <>
        {/* Di HP: satu kartu per indikator, tanpa geser ke samping. Tabel tetap dipakai di layar lebar. */}
        <div className="space-y-2 border-t border-[var(--s3-border)] p-3 md:hidden">
          {rows.map(({ i,d,score,usesAuto,stale }) => {
            const st = STATUS[d.stage], StatusIcon = st.icon;
            const review = i.id === reviewIndicator;
            return <div key={i.id} ref={review ? reviewCard : undefined} tabIndex={review ? -1 : undefined} className={"s3-nested space-y-2.5 p-3"+(review ? " outline outline-2 -outline-offset-2 outline-[var(--s3-brand)]" : "")}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <button type="button" className="s3-focus rounded text-left text-[13px] font-semibold leading-snug underline-offset-2 hover:underline" onClick={() => setDetail(i.id)}>{i.name}</button>
                  <BuktiCount usulan={usulan[i.id]} proof={d.proof} notes={d.notes} />
                  <p className="mt-0.5 text-[11px] text-[var(--s3-muted)]">Target {i.direction === "min" ? "≤ " : ""}{fmt(i.target)}{unit(i)} · bobot {fmt(i.weight)}%{i.weight===0&&/request selesai ontime/i.test(i.name)?" (dialihkan)":""}</p>
                </div>
                <strong className="s3-tnum shrink-0 text-[15px]" title={usesAuto ? "Skor menggunakan nilai otomatis sampai realisasi divalidasi" : "Skor menggunakan realisasi"}>{score === null ? "—" : fmt(score)+"%"}</strong>
                <Button variant="ghost" size="sm" className="-mr-1 -mt-1 size-9 shrink-0 px-0" aria-label={`Detail ${i.name}`} onClick={() => setDetail(i.id)}><Ellipsis className="size-4" /></Button>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-brand)] transition-[width] duration-300" style={{width:`${Math.max(0,Math.min(100,score ?? 0))}%`}} /></div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px]">
                <span className="text-[var(--s3-muted)]">Otomatis: {usulan[i.id] ? fmt(usulan[i.id].nilai)+unit(i) : i.weight===0&&/request selesai ontime/i.test(i.name)?"N/A":linked(i.id)?"Belum ada data":"—"}</span>
                <span className="flex items-center gap-1.5"><span className="text-[var(--s3-muted)]">Realisasi:</span>{editable(i.id) && !linked(i.id) ? <Input className="h-9 w-[90px] px-2 s3-kpi-input" aria-label={`Realisasi ${i.name}`} inputMode="decimal" type="text" value={d.value} placeholder="—" onChange={e => { const v=e.target.value; if (/^\d*(?:[.,]\d*)?$/.test(v)) change(i.id,{value:v}); }} /> : <span className="font-semibold">{d.value === "" ? "—" : d.value+unit(i)}</span>}</span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--s3-border)] pt-2">
                <span className="inline-flex items-center gap-1 text-[11px]" style={{color:stale?"var(--s3-warn)":st.color}}><StatusIcon className="size-3.5 shrink-0" />{stale?"Perlu validasi ulang":st.label}</span>
                {canValidate && d.stage === "diajukan" && <div className="flex gap-1"><Button size="sm" variant="ghost" className="size-10 px-0 text-[var(--s3-ok)]" aria-label={`Validasi ${i.name}`} onClick={() => validate(i.id,"valid")}><Check className="size-4" /></Button><Button size="sm" variant="ghost" className="size-10 px-0 text-[var(--s3-bad)]" aria-label={`Tolak ${i.name}`} onClick={() => {setReject(i.id);setReason("");}}><X className="size-4" /></Button></div>}
              </div>
            </div>;
          })}
          <div className="flex items-center justify-between px-1 pt-1 text-[13px]"><span className="font-semibold">Total KPI · bobot {fmt(indicators.reduce((s,i)=>s+Number(i.weight),0))}%</span><strong className="s3-tnum text-[var(--s3-action-text)]">{fmt(total)}</strong></div>
        </div>
        <div className="hidden md:block"><div className="s3-kpi-scroll s3-focus" tabIndex={0} aria-label="Tabel KPI, geser horizontal jika diperlukan">
          <table className="s3-kpi-table s3-tnum">
            <colgroup><col /><col style={{ width: 60 }} /><col style={{ width: 75 }} /><col style={{ width: 85 }} /><col style={{ width: 100 }} /><col style={{ width: 130 }} /><col style={{ width: 60 }} /><col style={{ width: 118 }} /><col style={{ width: 40 }} /></colgroup>
            <thead><tr><th scope="col" className="!pl-4 text-left">Indikator</th><th scope="col" className="text-center">Bobot</th><th scope="col" className="s3-kpi-target text-center">Target</th><th scope="col" className="s3-kpi-auto text-center">Otomatis</th><th scope="col" className="s3-kpi-actual text-center">Realisasi</th><th scope="col" className="text-left">Progress</th><th scope="col" className="text-center">Skor</th><th scope="col" className="text-right">Status</th><th scope="col"><span className="sr-only">Detail</span></th></tr></thead>
            <tbody>{rows.map(({ i,d,score,usesAuto,stale }) => {
              const st = STATUS[d.stage], StatusIcon = st.icon;
              return <tr key={i.id} ref={i.id === reviewIndicator ? reviewRow : undefined} tabIndex={i.id === reviewIndicator ? -1 : undefined} className={i.id === reviewIndicator ? "outline outline-2 -outline-offset-2 outline-[var(--s3-brand)]" : undefined}>
                <td className="!pl-4"><button type="button" className="s3-focus block max-w-full truncate rounded text-left font-semibold underline-offset-2 hover:underline" title={`Buka bukti: ${i.name}`} onClick={() => setDetail(i.id)}>{i.name}</button><BuktiCount usulan={usulan[i.id]} proof={d.proof} notes={d.notes} /></td>
                <td className="text-center text-[var(--s3-muted)]">{fmt(i.weight)}%{i.weight===0&&/request selesai ontime/i.test(i.name)&&<span className="block text-[10px]">Dialihkan</span>}</td>
                <td className="s3-kpi-target text-center font-semibold" title={isFollowerTarget(i) ? followerBaseline ? `Otomatis +10% YoY · ${followerBaseline.start} – ${followerBaseline.end} · net ${fmt(followerBaseline.net)}` : "Target manual tersimpan" : undefined}>{i.direction === "min" ? "≤ " : ""}{fmt(i.target)}{unit(i)}</td>
                <td className="s3-kpi-auto text-center text-[var(--s3-muted)]">{usulan[i.id] ? fmt(usulan[i.id].nilai)+unit(i) : i.weight===0&&/request selesai ontime/i.test(i.name)?"N/A":linked(i.id)?"Belum ada data":"—"}</td>
                <td className="s3-kpi-actual text-center">{editable(i.id) && !linked(i.id) ? <Input className={editClass+" mx-auto"} aria-label={`Realisasi ${i.name}`} inputMode="decimal" type="text" value={d.value} placeholder="—" onChange={e => { const v=e.target.value; if (/^\d*(?:[.,]\d*)?$/.test(v)) change(i.id,{value:v}); }} /> : <span className="font-semibold">{d.value === "" ? "—" : d.value+unit(i)}</span>}</td>
                <td><div className="flex items-center gap-2"><div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-brand)] transition-[width] duration-300" style={{width:`${Math.max(0,Math.min(100,score ?? 0))}%`}} /></div><span className="w-11 shrink-0 text-right text-[11px] text-[var(--s3-muted)]">{score === null ? "—" : fmt(score)+"%"}</span></div></td>
                <td className="text-center font-bold" title={usesAuto ? "Skor menggunakan nilai otomatis sampai realisasi divalidasi" : "Skor menggunakan realisasi"}>{score === null ? "—" : fmt(score)}</td>
                <td className="text-right">{canValidate && d.stage === "diajukan" ? <div className="flex justify-end gap-1"><Button size="sm" variant="ghost" className="size-8 px-0 text-[var(--s3-ok)]" aria-label={`Validasi ${i.name}`} onClick={() => validate(i.id,"valid")}><Check className="size-4" /></Button><Button size="sm" variant="ghost" className="size-8 px-0 text-[var(--s3-bad)]" aria-label={`Tolak ${i.name}`} onClick={() => {setReject(i.id);setReason("");}}><X className="size-4" /></Button></div> : <span className="inline-flex items-center justify-end gap-1 whitespace-nowrap text-[11px]" style={{color:stale?"var(--s3-warn)":st.color}}><StatusIcon className="size-3.5 shrink-0" />{stale?"Perlu validasi ulang":st.label}</span>}</td>
                <td><Button variant="ghost" size="sm" className="size-7 px-0" aria-label={`Detail ${i.name}`} onClick={() => setDetail(i.id)}><Ellipsis className="size-4" /></Button></td>
              </tr>;
            })}</tbody>
            <tfoot className="bg-[var(--s3-nested)]"><tr><td className="!pl-4 font-semibold">Total KPI</td><td className="text-center font-semibold">{fmt(indicators.reduce((s,i)=>s+Number(i.weight),0))}%</td><td className="s3-kpi-target" /><td className="s3-kpi-auto" /><td className="s3-kpi-actual" /><td /><td className="text-center font-bold text-[var(--s3-action-text)]">{fmt(total)}</td><td /><td /></tr></tfoot>
          </table>
        </div></div>
        </> : <p className="p-8 text-center text-[13px] text-[var(--s3-muted)]">Belum ada target KPI.</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4"><p role="status" className="text-[12px] text-[var(--s3-muted)]">{message || `${submitCount} indikator siap diajukan · ${dirtyCount} perubahan lokal`}</p>{canFill && <Button size="sm" disabled={!submitCount} onClick={submit}>Ajukan validasi</Button>}</div>
      </Card>
      <Dialog open={!!selected} onOpenChange={open=>{if(!open)setDetail(null)}}><DialogContent open={!!selected} size="lg" title={selected?.i.name ?? "Detail indikator"} className="lg:w-[620px]">{selected && <div className="space-y-4">
        {selected.stale&&<p role="status" className="text-xs text-[var(--s3-warn)]">Sumber berubah atau belum tersedia. Nilai lama tidak masuk skor tervalidasi di scorecard ini; buka kembali lalu ajukan nilai terbaru.</p>}
        {selected.d.stage==="valid"&&writable&&canValidate&&<Button size="sm" variant="secondary" onClick={()=>void reopen(selected.i.id)}>Buka kembali untuk koreksi</Button>}
        <p className="text-sm text-[var(--s3-muted)]">Kontribusi KPI: {fmt(selected.points)} poin · {selected.usesAuto ? "Nilai otomatis" : "Realisasi"} · {selected.i.rule || "Tidak ada aturan tambahan."}</p>
        {linked(selected.i.id) && <p className="text-[12px] text-[var(--s3-muted)]">Linked KPI · ambil nilai dari sumber tervalidasi; tidak dapat diisi manual.</p>}
        {usulan[selected.i.id] && <div className="s3-nested space-y-2 p-3 text-[13px]"><p>{usulan[selected.i.id].info}</p>{editable(selected.i.id) && <Button size="sm" variant="secondary" onClick={()=>change(selected.i.id,{value:String(usulan[selected.i.id].nilai)})}>Gunakan nilai otomatis</Button>}</div>}
        <BuktiList key={selected.i.id} rows={usulan[selected.i.id]?.bukti ?? []} proof={selected.d.proof} notes={selected.d.notes} automatic={linked(selected.i.id) || !!usulan[selected.i.id]} />
        {selected.d.reason && <p className="text-[13px] text-[var(--s3-bad)]">{selected.d.reason}</p>}
        <label className="block space-y-1 text-[13px]">Link bukti<Input disabled={!editable(selected.i.id)} value={selected.d.proof} placeholder="https://..." onChange={e=>change(selected.i.id,{proof:e.target.value})} /></label>
        <label className="block space-y-1 text-[13px]">Catatan<textarea className={textareaClass} disabled={!editable(selected.i.id)} value={selected.d.notes} onChange={e=>change(selected.i.id,{notes:e.target.value})} /></label>
        <Button variant="secondary" onClick={()=>setDetail(null)}>Tutup</Button>
      </div>}</DialogContent></Dialog>
      <Dialog open={!!reject} onOpenChange={open=>{if(!open)setReject(null)}}><DialogContent open={!!reject} size="lg" title="Tolak realisasi" className="lg:w-[520px]"><div className="space-y-3"><label className="block text-sm">Alasan penolakan<textarea className={textareaClass+" mt-2"} value={reason} onChange={e=>setReason(e.target.value)} /></label><div className="flex justify-end gap-2"><Button variant="secondary" onClick={()=>setReject(null)}>Batal</Button><Button variant="danger" disabled={saving || !reason.trim()} onClick={()=>reject && validate(reject,"ditolak",reason)}>Tolak</Button></div></div></DialogContent></Dialog>
    </AppShell>
  );
}
