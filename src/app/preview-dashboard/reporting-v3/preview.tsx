"use client";

import * as React from "react";
import { Check, Circle, Plus } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { Section, Pill } from "@/components/spv3/kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatLongDate } from "@/lib/date";
import type { DailyReport, Profile, Todo } from "@/lib/types";
import { buildTomorrowPlan, keyOf } from "./plan";

type Props = {
  me: Profile; teamSlug?: string; today: string; tomorrow: string; todayTodos: Todo[];
  tomorrowTodos: Todo[]; overdueTodos: Todo[]; report: DailyReport | null;
  picOptions: Profile[]; initialTheme: "light" | "dark";
};
type IssueStatus = "Open" | "On Progress" | "On Hold" | "Solved";
const inputClass = "s3-focus mt-1.5 w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 text-[13px] text-[var(--s3-text)]";
function Field({ label, value, onChange, rows = 2, required = false }: { label: string; value: string; onChange: (value: string) => void; rows?: number; required?: boolean }) {
  return <label className="block text-[13px] font-semibold">{label}{required && " *"}<textarea className={inputClass} rows={rows} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

export function ReportingPreview({ me, teamSlug, today, tomorrow, todayTodos, tomorrowTodos, overdueTodos, report, picOptions, initialTheme }: Props) {
  const plan = React.useMemo(() => buildTomorrowPlan(tomorrowTodos, todayTodos, overdueTodos), [tomorrowTodos, todayTodos, overdueTodos]);
  const [newTask, setNewTask] = React.useState("");
  const [localTasks, setLocalTasks] = React.useState<string[]>([]);
  const [noNewPlan, setNoNewPlan] = React.useState(false);
  const [obstacle, setObstacle] = React.useState<"" | "ada" | "tidak">(report ? (report.problems.trim() ? "ada" : "tidak") : "");
  const [problems, setProblems] = React.useState(report?.problems ?? "");
  const [notes, setNotes] = React.useState(report?.notes ?? "");
  const [review, setReview] = React.useState(false);
  const [issue, setIssue] = React.useState({ title: "", category: "Internal", priority: "Sedang", pic: "", description: "", solution: "", status: "Open" as IssueStatus });
  const [issueReview, setIssueReview] = React.useState(false);
  const canReview = Boolean(obstacle) && (obstacle === "tidak" || Boolean(problems.trim())) && (plan.length + localTasks.length > 0 || noNewPlan);
  const addTask = () => {
    const title = newTask.trim();
    if (!title || [...plan.map((todo) => todo.title), ...localTasks].some((item) => keyOf(item) === keyOf(title))) return;
    setLocalTasks((items) => [...items, title]); setNewTask(""); setNoNewPlan(false); setReview(false);
  };
  return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/laporan" initialTheme={initialTheme}>
    <div className="flex min-w-0 flex-col gap-5 py-1">
      <header className="px-1"><p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--s3-action-text)]">Kerja Harian · Data Aktual</p><h1 className="mt-1 text-[26px] font-bold tracking-tight">Staff & Leader Reporting</h1><p className="text-[13px] text-[var(--s3-muted)]">{formatLongDate(today)} · Preview interaktif, tanpa penyimpanan atau pengiriman</p></header>
      {me.fills_daily && <Card className="space-y-5 p-5">
        <div><h2 className="text-[17px] font-bold">Laporan harian saya</h2><p className="text-[12px] text-[var(--s3-muted)]">{report ? "Laporan hari ini sudah tersimpan. Isian di bawah hanya simulasi lokal." : "Tinjau snapshot sebelum mengirim di alur produksi."}</p></div>
        <Section title={`Pekerjaan hari ini (${todayTodos.filter((todo) => todo.done).length}/${todayTodos.length} selesai)`}>
          {todayTodos.length ? <ul className="space-y-2">{todayTodos.map((todo) => <li key={todo.id} className="s3-nested flex items-start gap-2 p-3 text-[13px]">{todo.done ? <Check className="mt-0.5 size-4 shrink-0 text-[var(--s3-ok)]" /> : <Circle className="mt-0.5 size-4 shrink-0 text-[var(--s3-muted)]" />}<span className="flex-1">{todo.title}</span><span className="s3-tnum text-[var(--s3-muted)]">{todo.progress}%</span></li>)}</ul> : <p className="text-[13px] text-[var(--s3-muted)]">Belum ada To-do hari ini.</p>}
        </Section>
        <Section title={`Rencana besok · ${formatLongDate(tomorrow)}`}>
          <div className="space-y-2">{plan.map((todo) => <div key={todo.id} className="s3-nested flex flex-wrap items-center justify-between gap-2 p-3 text-[13px]"><span>{todo.title}</span><Pill tone="neutral">{todo.source}</Pill></div>)}{localTasks.map((title) => <div key={title} className="s3-nested flex items-center justify-between gap-2 p-3 text-[13px]"><span>{title}</span><Pill tone="brand">Draft lokal</Pill></div>)}</div>
          {!plan.length && !localTasks.length && <p className="mt-2 text-[13px] text-[var(--s3-muted)]">Belum ada To-do Besok atau tugas yang perlu dibawa. Tambah tugas atau konfirmasi belum ada rencana baru.</p>}
          <div className="mt-3 flex flex-wrap gap-2"><Input aria-label="Tugas baru untuk besok" placeholder="Tambah tugas besok" value={newTask} onChange={(event) => setNewTask(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addTask(); } }} className="min-w-[220px] flex-1" /><Button variant="secondary" onClick={addTask}><Plus className="size-4" />Tambah</Button></div>
          <label className="mt-3 flex items-center gap-2 text-[13px]"><input type="checkbox" checked={noNewPlan} onChange={(event) => { setNoNewPlan(event.target.checked); setReview(false); }} />Belum ada rencana baru di luar daftar ini</label>
        </Section>
        <Section title="Kendala"><p className="mb-2 text-[13px] text-[var(--s3-muted)]">Konfirmasi wajib sebelum review.</p><div className="flex gap-2"><Button variant={obstacle === "ada" ? "primary" : "secondary"} onClick={() => { setObstacle("ada"); setReview(false); }}>Ada kendala</Button><Button variant={obstacle === "tidak" ? "primary" : "secondary"} onClick={() => { setObstacle("tidak"); setProblems(""); setReview(false); }}>Tidak ada</Button></div>{obstacle === "ada" && <div className="mt-3"><Field label="Rincian kendala" value={problems} onChange={(value) => { setProblems(value); setReview(false); }} required /></div>}</Section>
        <Field label="Catatan tambahan (opsional)" value={notes} onChange={(value) => { setNotes(value); setReview(false); }} rows={3} />
        <div><Button disabled={!canReview} onClick={() => setReview(true)}>Tinjau snapshot</Button>{!canReview && <p className="mt-2 text-[12px] text-[var(--s3-muted)]">Lengkapi konfirmasi kendala dan rencana besok untuk melanjutkan.</p>}</div>
        {review && <div className="s3-nested space-y-3 p-4 text-[13px]" aria-live="polite"><h3 className="font-bold">Review sebelum pengiriman</h3><p><strong>Hari ini:</strong> {todayTodos.length} tugas, {todayTodos.filter((todo) => todo.done).length} selesai</p><p><strong>Besok:</strong> {plan.length + localTasks.length} tugas{noNewPlan ? " · tidak ada rencana baru tambahan" : ""}</p><p><strong>Kendala:</strong> {obstacle === "ada" ? problems : "Tidak ada"}</p><p><strong>Catatan:</strong> {notes.trim() || "—"}</p><p className="text-[var(--s3-muted)]">Snapshot ini belum tersimpan. Pengiriman tersedia setelah integrasi workflow disetujui.</p></div>}
      </Card>}
      {me.role === "leader" && <Card className="space-y-4 p-5"><div><h2 className="text-[17px] font-bold">Team Issue Report</h2><p className="text-[12px] text-[var(--s3-muted)]">Form terpisah · draft lokal · schema issue belum tersedia</p></div>
        <div className="grid gap-4 lg:grid-cols-2"><label className="text-[13px] font-semibold">Masalah *<Input value={issue.title} onChange={(event) => setIssue({ ...issue, title: event.target.value })} className="mt-1.5" /></label><label className="text-[13px] font-semibold">PIC *<Select value={issue.pic} onValueChange={(value) => setIssue({ ...issue, pic: value })}><SelectTrigger className="mt-1.5 w-full"><SelectValue placeholder="Pilih anggota tim" /></SelectTrigger><SelectContent>{picOptions.map((person) => <SelectItem key={person.id} value={person.id}>{person.nickname}</SelectItem>)}</SelectContent></Select></label></div>
        <div className="grid gap-4 sm:grid-cols-3">{([["Kategori", "category", ["Internal", "Eksternal", "Platform", "Resource", "Lainnya"]], ["Prioritas", "priority", ["Rendah", "Sedang", "Tinggi"]], ["Status", "status", ["Open", "On Progress", "On Hold", "Solved"]]] as const).map(([label, key, options]) => <label key={key} className="text-[13px] font-semibold">{label}<Select value={issue[key]} onValueChange={(value) => setIssue({ ...issue, [key]: value })}><SelectTrigger className="mt-1.5 w-full"><SelectValue /></SelectTrigger><SelectContent>{options.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent></Select></label>)}</div>
        <Field label="Deskripsi masalah *" value={issue.description} onChange={(value) => setIssue({ ...issue, description: value })} required /><Field label="Solusi / tindak lanjut *" value={issue.solution} onChange={(value) => setIssue({ ...issue, solution: value })} required />
        <Button disabled={!issue.title.trim() || !issue.pic || !issue.description.trim() || !issue.solution.trim()} onClick={() => setIssueReview(true)}>Tinjau Team Issue Report</Button>
        {issueReview && <div className="s3-nested space-y-1 p-4 text-[13px]" aria-live="polite"><strong>{issue.title}</strong><p>{issue.category} · {issue.priority} · {issue.status} · PIC {picOptions.find((person) => person.id === issue.pic)?.nickname}</p><p>{issue.description}</p><p><strong>Solusi:</strong> {issue.solution}</p><p className="text-[var(--s3-muted)]">Draft contoh lokal, belum tersimpan.</p></div>}
      </Card>}
    </div>
  </AppShell>;
}
