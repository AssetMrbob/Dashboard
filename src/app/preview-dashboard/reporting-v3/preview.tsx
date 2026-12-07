"use client";

import { TeamIssueLive } from "@/components/spv3/team-issue-live";

import * as React from "react";
import Link from "next/link";
import { Check, Circle, Plus, X } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { CircularProgress } from "@/components/spv3/circular-progress";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatLongDate, formatTime, todayWib } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { buildWhatsAppText } from "@/app/preview-dashboard/reporting-v3/report-form";
import type { DailyReport, Profile, Todo } from "@/lib/types";
import { ISSUE_FIXTURES } from "../laporan-v3/issue-fixtures";
import { TeamIssueReport, type TeamIssueItem } from "@/components/spv3/team-issue-report";
import { buildTomorrowPlan, keyOf } from "./plan";

type Props = {
  me: Profile; teamSlug?: string; today: string; tomorrow: string; todayTodos: Todo[];
  tomorrowTodos: Todo[]; overdueTodos: Todo[]; report: DailyReport | null;
  history?: DailyReport[]; picOptions: Profile[]; initialTheme: "light" | "dark"; fixture?: boolean; operational?: boolean;
};
const fieldClass = "s3-focus mt-1.5 w-full resize-y rounded-[10px] border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 py-2.5 text-[13px] text-[var(--s3-text)] placeholder:text-[var(--s3-muted)]";
const initialIssues: TeamIssueItem[] = ISSUE_FIXTURES;
const emptyIssue = { title: "", category: "Internal", priority: "Sedang", pic: "", description: "", solution: "", help: "", status: "Open" };
const reportSteps = ["Pekerjaan hari ini", "Rencana besok", "Kendala", "Catatan tambahan", "Konfirmasi laporan"] as const;

function Field({ label, value, onChange, placeholder, rows = 3, required = false }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; rows?: number; required?: boolean }) {
  return <label className="block text-[12px] font-semibold">{label}{required && " *"}<textarea className={fieldClass} rows={rows} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

function SegmentedLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return <Link href={href} aria-current={active ? "page" : undefined} className={`rounded-[7px] px-2.5 py-1.5 text-[12px] ${active ? "bg-[var(--s3-card)] font-semibold text-[var(--s3-action-text)] shadow-sm" : "text-[var(--s3-muted)]"}`}>{children}</Link>;
}

export function ReportingPreview({ me, teamSlug, today, tomorrow, todayTodos, tomorrowTodos, overdueTodos, report, history = [], picOptions, initialTheme, fixture = false, operational = false }: Props) {
  const writable = operational && !fixture && me.fills_daily && me.role !== "super_admin";
  const [savedReport, setSavedReport] = React.useState(report);
  const [saving, setSaving] = React.useState(false);
  const busy = React.useRef(false);
  const [saveNotice, setSaveNotice] = React.useState("");
  const [saveFailed, setSaveFailed] = React.useState(false);
  const showDesignRef = teamSlug === "marketing" && /desain/i.test(me.job_title);
  const [designRef, setDesignRef] = React.useState(Boolean(report?.extras?.referensi_desain));
  const plan = React.useMemo(() => buildTomorrowPlan(tomorrowTodos, todayTodos, overdueTodos), [tomorrowTodos, todayTodos, overdueTodos]);
  const done = todayTodos.filter((todo) => todo.done);
  const unfinished = todayTodos.filter((todo) => !todo.done);
  const [newTask, setNewTask] = React.useState("");
  const [localTasks, setLocalTasks] = React.useState<string[]>([]);
  const [noNewPlan, setNoNewPlan] = React.useState(false);
  const [planConfirmed, setPlanConfirmed] = React.useState(false);
  const [obstacle, setObstacle] = React.useState<"" | "ada" | "tidak">(report ? (report.problems.trim() ? "ada" : "tidak") : "");
  const [problems, setProblems] = React.useState(report?.problems ?? "");
  const [notes, setNotes] = React.useState(report?.notes ?? "");
  const [reviewOpen, setReviewOpen] = React.useState(false);
  const [step, setStep] = React.useState(0);
  const [simulated, setSimulated] = React.useState(false);
  const [issueOpen, setIssueOpen] = React.useState(false);
  const [issueTab, setIssueTab] = React.useState<"active" | "history">("active");
  const [issuePage, setIssuePage] = React.useState(1);
  const [issues, setIssues] = React.useState<TeamIssueItem[]>(fixture ? initialIssues.filter((item) => ["issue-sosmed-platform", "issue-marketing-resource", "issue-sosmed-internal"].includes(item.id)) : []);
  const [issue, setIssue] = React.useState(emptyIssue);
  const [planNotice, setPlanNotice] = React.useState("");
  const ready = !saving && (!writable || (overdueTodos.length === 0 && localTasks.length === 0)) && planConfirmed && Boolean(obstacle) && (obstacle === "tidak" || Boolean(problems.trim())) && (plan.length + localTasks.length > 0 || noNewPlan);
  const canContinue = step === 1 ? (plan.length + localTasks.length > 0 || noNewPlan) : step === 2 ? Boolean(obstacle) && (obstacle === "tidak" || Boolean(problems.trim())) : true;
  const role = me.role === "leader" ? "leader" : "staff";
  const themeQuery = initialTheme === "dark" ? "&tema=gelap" : "";
  function addTask(event?: React.FormEvent) {
    event?.preventDefault();
    const title = newTask.trim();
    if (!title || writable) return;
    if ([...plan.map((todo) => todo.title), ...localTasks].some((item) => keyOf(item) === keyOf(title))) { setPlanNotice("Tugas ini sudah ada dalam daftar."); return; }
    setLocalTasks((items) => [...items, title]); setNewTask(""); setNoNewPlan(false); setPlanConfirmed(false); setPlanNotice("");
  }
  function addIssue(event: React.FormEvent) {
    event.preventDefault();
    if (!fixture || !issue.title.trim() || !issue.pic || !issue.description.trim()) return;
    setIssues((items) => [...items, { ...issue, id: `draft-${items.length}`, teamSlug, pic: picOptions.find((person) => person.id === issue.pic)?.nickname ?? issue.pic }]);
    setIssueTab(issue.status === "Solved" ? "history" : "active"); setIssuePage(1); setIssue(emptyIssue); setIssueOpen(false);
  }
  function whatsappLink(saved: DailyReport) {
    return "https://wa.me/?text=" + encodeURIComponent(buildWhatsAppText(me.nickname, saved.date, saved.todo_summary ?? [], saved.notes, saved.problems, saved.extras ?? {}));
  }
  async function submitReport() {
    if (!writable || !ready || busy.current) return;
    setSaveNotice(""); setSaveFailed(false);
    if (todayWib() !== today) { setSaveFailed(true); setSaveNotice("Tanggal sudah berganti. Muat ulang halaman."); return; }
    busy.current = true; setSaving(true);
    try {
      const supabase = createClient();
      // Recheck reviewed tasks and overdue work before the existing report write.
      const [current, overdue] = await Promise.all([
        supabase.from("todos").select("*").eq("user_id", me.id).eq("date", today).returns<Todo[]>(),
        supabase.from("todos").select("id").eq("user_id", me.id).lt("date", today).eq("done", false).limit(1),
      ]);
      if (current.error || overdue.error) throw current.error ?? overdue.error;
      const fingerprint = (rows: Todo[]) => JSON.stringify(rows.map(t => [t.id,t.title,t.done,t.progress,t.output_type]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
      if (fingerprint(current.data ?? []) !== fingerprint(todayTodos) || overdue.data?.length || todayWib() !== today) {
        setSaveFailed(true); setSaveNotice("Data tugas atau tanggal berubah. Sinkronkan tugas dan muat ulang laporan sebelum mengirim."); return;
      }
      const extras = { ...(savedReport?.extras ?? {}), ...(showDesignRef ? {referensi_desain:designRef} : {}) };
      const payload = { notes: notes.trim(), problems: obstacle === "ada" ? problems.trim() : "", extras };
      const result = savedReport
        ? await supabase.from("daily_reports").update(payload).eq("id", savedReport.id).eq("user_id", me.id).eq("date", today).select().single<DailyReport>()
        : await supabase.from("daily_reports").insert({user_id:me.id,...payload}).select().single<DailyReport>();
      if (result.error || !result.data) {
        if (!savedReport && result.error?.code === "23505") { setSaveFailed(true); setSaveNotice("Laporan hari ini sudah ada. Muat ulang halaman sebelum memperbarui."); return; }
        throw result.error ?? new Error("Laporan tidak dikembalikan.");
      }
      setSavedReport(result.data); setSaveNotice("Laporan tersimpan. Buka WhatsApp untuk mengirim ke grup."); setReviewOpen(false); setPlanConfirmed(false);
    } catch (err) { setSaveFailed(true); setSaveNotice("Laporan belum tersimpan. " + pesanError(err)); }
    finally { busy.current = false; setSaving(false); }
  }
  const label = fixture ? "DATA CONTOH · READ-ONLY" : writable ? "OPERASIONAL · DATA AKTUAL" : "DATA AKTUAL · READ-ONLY";
  return <AppShell role={me.role} teamSlug={teamSlug} activeHref={me.role==="leader"?"/laporan-harian":"/laporan"} initialTheme={initialTheme} dataFixture={fixture}>
    <div className="flex min-w-0 flex-col gap-4 py-1">
      <div className="mb-1"><PageHeader title="Daily Report" date={formatLongDate(today)} action={<div className="flex flex-wrap items-center gap-2.5">{fixture&&<span className="text-[10px] font-semibold text-[var(--s3-action-text)]">{label}</span>}{fixture && <div className="flex rounded-[10px] border border-[var(--s3-border)] bg-[var(--s3-nested)] p-1"><SegmentedLink href={`/preview-dashboard/reporting-v3?mode=fixture&role=staff${themeQuery}`} active={role === "staff"}>Staff</SegmentedLink><SegmentedLink href={`/preview-dashboard/reporting-v3?mode=fixture&role=leader${themeQuery}`} active={role === "leader"}>Leader</SegmentedLink></div>}<div className="flex rounded-[10px] border border-[var(--s3-border)] bg-[var(--s3-nested)] p-1"><SegmentedLink href={`/preview-dashboard/reporting-v3${fixture ? `?mode=fixture&role=${role}` : writable ? "?mode=operasional" : ""}`} active={initialTheme === "light"}>Light</SegmentedLink><SegmentedLink href={`/preview-dashboard/reporting-v3?${fixture ? `mode=fixture&role=${role}&` : writable ? "mode=operasional&" : ""}tema=gelap`} active={initialTheme === "dark"}>Dark</SegmentedLink></div></div>} /></div>
      {writable && overdueTodos.length > 0 && <div className="s3-nested space-y-2 p-3 text-[12px]">{overdueTodos.length > 0 && <p className="text-[var(--s3-warn)]">Ada tugas lama belum selesai. Buka To-do, klik Sinkron tugas sebelumnya, lalu muat ulang laporan.</p>}<div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="secondary"><Link href={`/preview-dashboard/todo-v3?mode=operasional${themeQuery}`}>Buka To-do</Link></Button><Button size="sm" variant="secondary" onClick={()=>window.location.reload()}>Muat ulang data</Button></div></div>}
      {saveNotice && <p role="status" className={`s3-nested p-3 text-[13px] ${saveFailed?"text-[var(--s3-bad)]":"text-[var(--s3-ok)]"}`}>{saveNotice}</p>}
      {writable && savedReport && <Card className="space-y-2 p-3"><p className="text-[13px] font-semibold">Laporan tersimpan · {formatTime(savedReport.submitted_at)} WIB · {savedReport.on_time?"Tepat waktu":"Terlambat"}</p><p className="text-[12px] text-[var(--s3-muted)]">Snapshot tersimpan: {(savedReport.todo_summary ?? []).filter(t=>t.done).length}/{(savedReport.todo_summary ?? []).length} selesai. WhatsApp memerlukan konfirmasi kirim dari pengguna.</p><Button asChild size="sm"><a href={whatsappLink(savedReport)} target="_blank" rel="noopener noreferrer">Buka WhatsApp</a></Button></Card>}
      {me.fills_daily ? <><Card className="rounded-[16px] p-4 sm:p-5"><div className="flex items-center gap-3"><Avatar name={me.nickname} src={fixture ? null : me.avatar_url} size={42} /><div className="min-w-0 flex-1"><strong className="text-[15px]">{me.nickname}</strong><p className="text-[12px] text-[var(--s3-muted)]">{me.job_title || (role === "leader" ? "Leader" : "Staff")}{teamSlug ? ` · ${teamSlug === "sosmed" ? "Sosmed" : "Marketing"}` : ""}</p></div><div className="text-right"><strong className="text-[14px]">16:30 WIB</strong><p className="text-[12px] text-[var(--s3-muted)]">Batas pengiriman</p></div></div><div className="my-4 border-t border-[var(--s3-border)]" /><div className="flex items-center gap-4"><CircularProgress value={done.length} total={todayTodos.length} size={76} stroke={6} hint={false} label="Progress pekerjaan hari ini" center={<strong className="s3-tnum text-[20px]">{todayTodos.length ? Math.round(done.length / todayTodos.length * 100) : 0}%</strong>} /><div className="min-w-0 flex-1"><p className="text-[12px] text-[var(--s3-muted)]">Progress pekerjaan hari ini</p><strong className="s3-tnum text-[24px]">{done.length}/{todayTodos.length} selesai</strong><p className="text-[12px] text-[var(--s3-muted)]">{unfinished.length} pekerjaan belum selesai</p></div><span className="rounded-lg bg-[var(--s3-nested)] px-2.5 py-1.5 text-[12px] text-[var(--s3-muted)]">{savedReport ? "Sudah tersimpan" : "Belum tersimpan"}</span></div></Card>
      <div className="grid gap-4"><div className="s3-surface rounded-[16px] p-4" aria-label="Tahapan laporan harian"><div className="flex items-center justify-between gap-3 text-[13px]"><strong>{reportSteps[step]}</strong><span className="s3-tnum text-[var(--s3-muted)]">Langkah {step + 1} dari {reportSteps.length}</span></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--s3-track)]" role="progressbar" aria-label="Progress pengisian laporan" aria-valuemin={1} aria-valuemax={reportSteps.length} aria-valuenow={step + 1}><div className="h-full rounded-full bg-[var(--s3-brand)] transition-[width] duration-200" style={{width:`${((step + 1) / reportSteps.length) * 100}%`}} /></div></div><div hidden={step !== 0}>
        <Card className="rounded-[16px] p-4 sm:p-5"><div className="mb-3 flex items-start justify-between gap-3"><div><h2 className="text-[15px] font-semibold">Pekerjaan hari ini</h2><p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">Otomatis dari To-do</p></div><span className="s3-tnum text-[12px] text-[var(--s3-muted)]">{done.length}/{todayTodos.length} selesai</span></div>{done.length ? done.map((todo) => <div key={todo.id} className="flex items-center gap-2.5 border-b border-[var(--s3-border)] py-2.5 last:border-b-0"><Check className="size-4 shrink-0 text-[var(--s3-action-text)]" /><span className="min-w-0 flex-1 text-[13px]">{todo.title}</span><span className="s3-tnum text-[12px] text-[var(--s3-muted)]">100%</span></div>) : <p className="text-[12px] text-[var(--s3-muted)]">Belum ada pekerjaan selesai.</p>}{unfinished.length > 0 && <><h3 className="mt-3 text-[12px] font-semibold text-[var(--s3-muted)]">Belum selesai</h3>{unfinished.map((todo) => <div key={todo.id} className="flex items-center gap-2.5 border-b border-[var(--s3-border)] py-2.5 last:border-b-0"><Circle className="size-4 shrink-0 text-[var(--s3-muted)]" /><div className="min-w-0 flex-1 text-[13px]">{todo.title}<div className="mt-2 h-[5px] rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-brand)]" style={{ width: `${todo.progress}%` }} /></div></div><span className="s3-tnum text-[12px] text-[var(--s3-muted)]">{todo.progress}%</span></div>)}</>}</Card>
      </div><div hidden={step !== 1}><Card className="rounded-[16px] p-4 sm:p-5"><div className="mb-3"><h2 className="text-[15px] font-semibold">Rencana besok</h2><p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">{formatLongDate(tomorrow)}</p></div>{plan.filter((todo) => todo.source.startsWith("Carry-over")).map((todo) => <div key={todo.id} className="mb-1.5 rounded-[10px] bg-[var(--s3-nested)] p-3 text-[13px]"><p>{todo.title}</p><small className="mt-0.5 block text-[12px] text-[var(--s3-muted)]">Carry-over (proyeksi) · {todo.progress}%</small></div>)}{plan.filter((todo) => todo.source === "To-do Besok").map((todo) => <div key={todo.id} className="flex items-center gap-2.5 border-b border-[var(--s3-border)] py-2.5"><Circle className="size-4 shrink-0 text-[var(--s3-muted)]" /><span className="min-w-0 flex-1 text-[13px]">{todo.title}</span><small className="text-[12px] text-[var(--s3-muted)]">To-do Besok</small></div>)}{localTasks.map((title) => <div key={title} className="flex items-center gap-2.5 border-b border-[var(--s3-border)] py-2.5"><Circle className="size-4 shrink-0 text-[var(--s3-muted)]" /><span className="min-w-0 flex-1 text-[13px]">{title}</span><small className="text-[12px] text-[var(--s3-muted)]">Draft lokal</small><button type="button" className="s3-focus p-1 text-[var(--s3-muted)]" aria-label={`Hapus ${title}`} onClick={() => { setLocalTasks((items) => items.filter((item) => item !== title)); setPlanConfirmed(false); }}><X className="size-4" /></button></div>)}{!plan.length && !localTasks.length && <p className="text-[12px] text-[var(--s3-muted)]">Belum ada tugas untuk besok.</p>}{writable ? <Button asChild size="sm" variant="secondary" className="mt-3"><Link href={`/preview-dashboard/todo-v3?mode=operasional&d=${tomorrow}`}>Tambah tugas besok di To-do</Link></Button> : <form onSubmit={addTask} className="mt-3 flex items-center gap-2"><Input aria-label="Tugas besok" placeholder="Tambah tugas besok..." value={newTask} onChange={(event) => setNewTask(event.target.value)} /><Button type="submit" variant="secondary" disabled={!newTask.trim()}><Plus className="size-4" />Tambah</Button></form>}{!plan.length && !localTasks.length && <label className="mt-3 flex items-center gap-2 text-[12px]"><input type="checkbox" className="s3-choice" checked={noNewPlan} onChange={(event) => { setNoNewPlan(event.target.checked); setPlanConfirmed(false); }} />Belum ada rencana baru</label>}<p className="mt-3 text-[12px] text-[var(--s3-muted)]">{planNotice || (writable ? "Tugas baru tersimpan melalui menu To-do. Proyeksi carry-over bukan tugas baru yang otomatis dibuat saat mengirim laporan." : "Rencana baru hanya disimpan dalam simulasi ini.")}</p></Card>
      </div><div hidden={step !== 2}><Card className="rounded-[16px] p-4 sm:p-5"><h2 className="text-[15px] font-semibold">Kendala</h2><div className="mt-2.5 space-y-1"><label className="flex cursor-pointer items-center gap-2.5 py-2 text-[13px]"><input type="radio" name="report-obstacle" checked={obstacle === "tidak"} onChange={() => { setObstacle("tidak"); setProblems(""); }} className="s3-choice" />Tidak ada kendala</label><label className="flex cursor-pointer items-center gap-2.5 py-2 text-[13px]"><input type="radio" name="report-obstacle" checked={obstacle === "ada"} onChange={() => setObstacle("ada")} className="s3-choice" />Ada kendala</label></div>{obstacle === "ada" && <div className="mt-3"><Field label="Jelaskan kendala" value={problems} onChange={setProblems} placeholder="Apa yang menghambat pekerjaan?" required /></div>}</Card>
      </div><div hidden={step !== 3}><Card className="rounded-[16px] p-4 sm:p-5"><h2 className="text-[15px] font-semibold">Catatan tambahan</h2><div className="mt-3"><Field label="Opsional" value={notes} onChange={setNotes} placeholder="Tulis catatan untuk Leader atau SPV..." rows={4} /></div></Card>
      </div><div className={step === 4 ? "grid gap-4" : "hidden"}>{showDesignRef && <Card className="p-4"><label className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="s3-choice" checked={designRef} onChange={e=>setDesignRef(e.target.checked)}/>Referensi desain hari ini sudah dikirim ke Leader</label></Card>}<Card className="grid gap-3.5 p-4 sm:p-5"><h2 className="text-[15px] font-semibold">Konfirmasi laporan</h2><label className="flex cursor-pointer items-center gap-2.5 text-[13px]"><input type="checkbox" checked={planConfirmed} onChange={(event) => setPlanConfirmed(event.target.checked)} className="s3-choice" />Rencana besok sudah sesuai</label><Button className="w-full disabled:opacity-100 disabled:bg-[var(--s3-nested)] disabled:text-[var(--s3-muted)] disabled:border disabled:border-[var(--s3-border)]" disabled={!ready} onClick={() => { setSimulated(false); setReviewOpen(true); }}>Tinjau laporan <span aria-hidden>→</span></Button><p className="text-center text-[12px] text-[var(--s3-muted)]">Review sebelum dikirim</p></Card>
      </div><div className="flex justify-between gap-3"><Button variant="secondary" disabled={step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))}>Kembali</Button>{step < reportSteps.length - 1 && <Button disabled={!canContinue} onClick={() => setStep((current) => Math.min(reportSteps.length - 1, current + 1))}>Lanjut</Button>}</div></div></> : <Card className="p-5 text-[13px] text-[var(--s3-muted)]">Akun ini tidak mengisi laporan harian.</Card>}
      {!fixture&&me.fills_daily&&<Card className="space-y-2 p-4"><h2 className="text-[15px] font-semibold">Riwayat laporan pribadi</h2>{history.length?history.map(item=><details key={item.id} className="s3-nested p-3 text-[13px]"><summary className="cursor-pointer font-medium">{formatLongDate(item.date)} · {formatTime(item.submitted_at)} WIB · {item.on_time?"Tepat waktu":"Terlambat"}</summary><div className="mt-3 space-y-2"><p>{(item.todo_summary??[]).filter(t=>t.done).length}/{(item.todo_summary??[]).length} tugas selesai</p><ul className="space-y-1">{(item.todo_summary??[]).map((t,i)=><li key={i}>{t.done?"✓":"○"} {t.title}</li>)}</ul><p className="whitespace-pre-wrap">Catatan: {item.notes||"—"}</p><p className="whitespace-pre-wrap">Kendala: {item.problems||"—"}</p></div></details>):<p className="text-xs text-[var(--s3-muted)]">Belum ada riwayat laporan.</p>}</Card>}
      {!fixture && <TeamIssueLive me={me}/>}
      {role === "leader" && fixture && <TeamIssueReport issues={issues} issueTab={issueTab} issuePage={issuePage} onTabChange={setIssueTab} onPageChange={setIssuePage} action={<Button variant="secondary" size="sm" onClick={() => setIssueOpen(true)}><Plus className="size-4" />Laporkan masalah</Button>} />}
    </div>
    <Dialog open={reviewOpen} onOpenChange={open=>{if(!saving)setReviewOpen(open);}}><DialogContent open={reviewOpen} size="lg" title="Tinjau laporan" className="lg:w-[620px] lg:max-w-[620px]"><p className="text-[12px] text-[var(--s3-muted)]">{me.nickname} · {formatLongDate(today)}</p><div className="my-4 border-t border-[var(--s3-border)]" /><div className="space-y-3 text-[13px]"><div><h3 className="text-[12px] font-semibold">Pekerjaan hari ini · {done.length}/{todayTodos.length} selesai</h3><ul className="ml-5 mt-2 list-disc">{todayTodos.map((todo) => <li key={todo.id} className="py-0.5">{todo.title} · {todo.progress}%</li>)}</ul></div><div><h3 className="text-[12px] font-semibold">Rencana besok</h3><ul className="ml-5 mt-2 list-disc">{plan.map((todo) => <li key={todo.id} className="py-0.5">{todo.title} · {todo.source}</li>)}{localTasks.map((title) => <li key={title} className="py-0.5">{title} · Draft lokal</li>)}{noNewPlan && !plan.length && !localTasks.length && <li>Belum ada rencana baru</li>}</ul></div><div><h3 className="text-[12px] font-semibold">Kendala</h3><p className="mt-1 whitespace-pre-wrap">{obstacle === "ada" ? problems : "Tidak ada kendala"}</p></div><div><h3 className="text-[12px] font-semibold">Catatan tambahan</h3><p className="mt-1 whitespace-pre-wrap">{notes.trim() || "—"}</p></div></div><p className="mt-4 text-[12px] text-[var(--s3-muted)]">{writable ? "Periksa laporan sebelum dikirim." : "Snapshot simulasi. Tidak ada penyimpanan atau pengiriman aktual."}</p><div className="mt-5 flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={() => setReviewOpen(false)}>Kembali mengedit</Button><Button disabled={saving || !ready} onClick={writable ? submitReport : ()=>setSimulated(true)}>{writable ? (saving?"Menyimpan…":savedReport?"Perbarui laporan":"Simpan laporan") : "Simulasi kirim"}</Button></div>{writable && saveNotice && <p role="status" className="mt-3 text-[12px] text-[var(--s3-bad)]">{saveNotice}</p>}{simulated && <p role="status" className="mt-3 text-[12px] text-[var(--s3-action-text)]">Simulasi selesai. Tidak ada data yang dikirim.</p>}</DialogContent></Dialog>
    {role === "leader" && fixture && <Dialog open={issueOpen} onOpenChange={setIssueOpen}><DialogContent open={issueOpen} size="lg" title="Laporkan Masalah Tim" className="lg:w-[620px] lg:max-w-[620px]"><form onSubmit={addIssue} className="space-y-3"><label className="block text-[12px] font-semibold">Judul masalah *<Input className="mt-1.5" required placeholder="Masukkan judul masalah" value={issue.title} onChange={(event) => setIssue({ ...issue, title: event.target.value })} /></label><div className="grid gap-3 sm:grid-cols-2">{([ ["Kategori", "category", ["Internal", "Eksternal", "Platform", "Resource", "Lainnya"]], ["Prioritas", "priority", ["Rendah", "Sedang", "Tinggi", "Urgent"]], ["PIC", "pic", picOptions.map((person) => person.id)], ["Status", "status", ["Open", "On Progress", "On Hold", "Solved"]] ] as const).map(([label, key, options]) => <label key={key} className="block text-[12px] font-semibold">{label}{key === "pic" && " *"}<Select value={issue[key]} onValueChange={(value) => setIssue({ ...issue, [key]: value })}><SelectTrigger className="mt-1.5 w-full"><SelectValue placeholder={key === "pic" ? "Pilih anggota" : undefined} /></SelectTrigger><SelectContent>{options.map((option) => <SelectItem key={option} value={option}>{key === "pic" ? picOptions.find((person) => person.id === option)?.nickname : option}</SelectItem>)}</SelectContent></Select></label>)}</div><Field label="Deskripsi masalah & dampak" value={issue.description} onChange={(value) => setIssue({ ...issue, description: value })} placeholder="Apa masalah dan dampaknya?" required /><Field label="Solusi yang sudah dicoba (opsional)" value={issue.solution} onChange={(value) => setIssue({ ...issue, solution: value })} placeholder="Tindakan yang sudah dilakukan..." /><Field label="Bantuan yang dibutuhkan (opsional)" value={issue.help} onChange={(value) => setIssue({ ...issue, help: value })} placeholder="Bantuan dari SPV atau divisi lain..." /><p className="text-[12px] text-[var(--s3-muted)]">Data contoh. Masalah baru hanya ditambahkan ke daftar simulasi.</p><div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setIssueOpen(false)}>Batal</Button><Button type="submit">Simulasi laporkan</Button></div></form></DialogContent></Dialog>}
  </AppShell>;
}
