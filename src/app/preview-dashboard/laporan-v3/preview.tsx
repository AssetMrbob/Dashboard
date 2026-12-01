"use client";

import * as React from "react";
import { ChevronDown, Check, Circle, Send } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { DetailProvider, useDetail } from "@/components/spv3/detail-context";
import { DetailHost } from "@/components/spv3/detail-host";
import { SpvDataProvider } from "@/components/spv3/data-context";
import { MemberPicker } from "@/components/spv3/filters";
import { CircularProgress } from "@/components/spv3/circular-progress";
import { Pill, Section } from "@/components/spv3/kit";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Avatar } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatLongDate, formatTime, isWeekend } from "@/lib/date";
import type { DailyReport, Profile, Team, Todo } from "@/lib/types";
import type { TeamIssue } from "./issue-fixtures";

type TeamFilter = "all" | "sosmed" | "marketing";
type Props = {
  me: Profile; teamSlug?: string; teams: Team[]; members: Profile[]; reports: DailyReport[];
  todos: Todo[]; issues: TeamIssue[]; dates: string[]; today: string; showDesignRef: boolean;
  isPastDeadline: boolean; initialTheme: "light" | "dark";
};

function ReportCard({ report, member, onDetail }: { report: DailyReport; member: Profile; onDetail: () => void }) {
  const snapshot = Array.isArray(report.todo_summary) ? report.todo_summary : [];
  const done = snapshot.filter((todo) => todo.done);
  const unfinished = snapshot.filter((todo) => !todo.done);
  return (
    <details open className="s3-surface group min-w-0 overflow-hidden">
      <summary className="s3-focus flex cursor-pointer list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <Avatar name={member.nickname} src={member.avatar_url} size={36} />
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-[14px]">{member.nickname}</strong>
          <span className="block text-[12px] text-[var(--s3-muted)]">{formatLongDate(report.date)} · {formatTime(report.submitted_at)} WIB</span>
          <span className="s3-tnum mt-1 block text-[12px] text-[var(--s3-muted)]">{done.length}/{snapshot.length} tugas selesai</span>
        </span>
        <span className="flex shrink-0 items-center gap-2"><Pill tone={report.on_time ? "ok" : "warn"}>{report.on_time ? "Tepat waktu" : "Terlambat"}</Pill><ChevronDown className="size-4 text-[var(--s3-muted)] transition-transform group-open:rotate-180" /></span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-[var(--s3-border)] px-4 pb-4 pt-3 text-[13px]">
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title={`Selesai (${done.length})`}>
            {done.length ? <ul className="space-y-1.5">{done.map((todo, index) => <li key={index} className="s3-nested flex gap-2 p-2.5"><Check className="mt-0.5 size-4 shrink-0 text-[var(--s3-action-text)]" /><span>{todo.title}{todo.output_type ? ` · ${todo.output_type}` : ""}</span></li>)}</ul> : <p className="text-[var(--s3-muted)]">Belum ada tugas selesai.</p>}
          </Section>
          <Section title={`Belum selesai (${unfinished.length})`}>
            {unfinished.length ? <ul className="space-y-1.5">{unfinished.map((todo, index) => <li key={index} className="s3-nested flex gap-2 p-2.5"><Circle className="mt-0.5 size-4 shrink-0 text-[var(--s3-muted)]" /><span className="min-w-0 flex-1">{todo.title}</span><strong className="s3-tnum">{todo.progress}%</strong></li>)}</ul> : <p className="text-[var(--s3-muted)]">Semua tugas selesai.</p>}
          </Section>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="s3-nested p-3"><strong>Kendala</strong><p className="mt-1 whitespace-pre-wrap text-[var(--s3-muted)]">{report.problems || "Tidak ada kendala."}</p></div>
          <div className="s3-nested p-3"><strong>Catatan & rencana besok</strong><p className="mt-1 whitespace-pre-wrap text-[var(--s3-muted)]">{report.notes || "Belum ada catatan."}</p></div>
        </div>
        <Button variant="link" size="sm" className="self-start" onClick={onDetail}>Buka detail laporan</Button>
      </div>
    </details>
  );
}

const issueStatusClass: Record<TeamIssue["status"], string> = {
  Open: "bg-[var(--s3-nested)] text-[var(--s3-muted)]",
  "On Progress": "bg-[var(--s3-soft)] text-[var(--s3-action-text)]",
  "On Hold": "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]",
  Solved: "bg-[var(--s3-nested)] text-[var(--s3-ok)]",
};

function IssueRow({ issue }: { issue: TeamIssue }) {
  return (
    <details className="group min-w-0 border-b border-[var(--s3-border)] last:border-b-0">
      <summary className="s3-focus grid min-h-[64px] cursor-pointer list-none grid-cols-2 items-center gap-2 px-4 py-3 hover:bg-[var(--s3-nested)] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)_90px_130px] [&::-webkit-details-marker]:hidden">
        <strong className="col-span-2 min-w-0 truncate text-[14px] lg:col-span-1">{issue.title}</strong>
        <span className="text-[12px] text-[var(--s3-muted)]"><span className="lg:hidden">Kategori · </span>{issue.category}</span>
        <span className="flex min-w-0 items-center gap-2 text-[12px]"><Avatar name={issue.pic} size={24} /><span className="truncate">{issue.pic}</span></span>
        <span className="flex items-center gap-2 text-[11px] font-semibold text-[var(--s3-muted)]"><span aria-hidden className={`size-2 rounded-full ${issue.priority === "Tinggi" ? "bg-[var(--s3-bad)]" : issue.priority === "Sedang" ? "bg-[var(--s3-warn)]" : "bg-[var(--s3-muted)]"}`} />{issue.priority}</span>
        <span className="flex items-center justify-between gap-2"><span className={`inline-flex h-6 items-center rounded-md px-2 text-[12px] font-semibold ${issueStatusClass[issue.status]}`}>{issue.status}</span><ChevronDown className="size-4 shrink-0 text-[var(--s3-muted)] transition-transform group-open:rotate-180" /></span>
      </summary>
      <div className="grid gap-3 border-t border-[var(--s3-border)] bg-[var(--s3-card)] p-4 text-[13px] lg:grid-cols-2">
        {[["Deskripsi", issue.description], ["Dampak", issue.impact], ["Solusi", issue.solution], ["Bantuan", issue.help], ["Tanggapan", issue.response]].map(([label, value]) => <div key={label} className="s3-nested p-3"><strong>{label}</strong><p className="mt-1 text-[var(--s3-muted)]">{value}</p></div>)}
        <div className="s3-nested p-3"><strong>Histori status</strong><ol className="mt-1 space-y-2">{issue.history.map((event, index) => <li key={index}><span className="s3-tnum text-[var(--s3-muted)]">{event.at}</span> · <strong>{event.status}</strong><span className="block text-[var(--s3-muted)]">{event.note}</span></li>)}</ol></div>
      </div>
    </details>
  );
}

function ReadOnlyForm({ me, report, todos, showDesignRef }: { me: Profile; report?: DailyReport; todos: Todo[]; showDesignRef: boolean }) {
  const done = todos.filter((todo) => todo.done).length;
  return <details className="s3-surface group p-4"><summary className="s3-focus flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden"><span><strong className="block text-[15px]">Form Laporan Harian Saya</strong><span className="text-[12px] text-[var(--s3-muted)]">Preview hanya lihat · workflow pengiriman tetap di halaman produksi</span></span><ChevronDown className="size-4 transition-transform group-open:rotate-180" /></summary>
    <div className="mt-4 space-y-4 border-t border-[var(--s3-border)] pt-4">
      <Section title={`Snapshot To-do Hari Ini (${done}/${todos.length})`}><ul className="space-y-2">{todos.map((todo) => <li key={todo.id} className="s3-nested flex items-start gap-2 p-2.5 text-[13px]">{todo.done ? <Check className="mt-0.5 size-4 text-[var(--s3-action-text)]" /> : <Circle className="mt-0.5 size-4 text-[var(--s3-muted)]" />}<span className="flex-1">{todo.title}</span>{!todo.done && todo.progress > 0 && <span>{todo.progress}%</span>}</li>)}</ul></Section>
      <div className="grid gap-4 lg:grid-cols-2">{[["Catatan & Rencana Besok", report?.notes ?? ""], ["Problem & Kendala (Jika Ada)", report?.problems ?? ""]].map(([label, value]) => <label key={label} className="text-[13px] font-semibold">{label}<textarea readOnly value={value} rows={3} className="s3-focus mt-2 w-full resize-none rounded-xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-3 font-normal" /></label>)}</div>
      {showDesignRef && <label className="s3-nested flex items-center gap-2 p-3 text-[13px]"><Input type="checkbox" disabled checked={Boolean(report?.extras?.referensi_desain)} className="size-4" />Referensi desain hari ini sudah dikirim ke Leader</label>}
      <div className="flex flex-wrap gap-2"><Button disabled><Send className="size-4" />{report ? "Simpan & Buka WhatsApp" : "Kirim Laporan & Buka WhatsApp"}</Button>{report && <><Button variant="secondary" disabled>Ubah Catatan Laporan</Button><Button variant="ghost" disabled>Buka WhatsApp Lagi</Button></>}</div>
      <p className="text-[12px] text-[var(--s3-muted)]">{me.nickname}: form ini tidak menyimpan atau mengubah data.</p>
    </div>
  </details>;
}

function PreviewContent(props: Props) {
  const { me, members, reports, issues, todos, teams, dates, today, showDesignRef, isPastDeadline } = props;
  const { open } = useDetail();
  const [teamFilter, setTeamFilter] = React.useState<TeamFilter>("all");
  const [issueTab, setIssueTab] = React.useState<"active" | "history">("active");
  const [memberId, setMemberId] = React.useState<string | null>(null);
  const [date, setDate] = React.useState(today);
  const teamById = React.useMemo(() => new Map(teams.map((team) => [team.id, team.slug])), [teams]);
  const teamMembers = members.filter((member) => teamFilter === "all" || teamById.get(member.team_id ?? "") === teamFilter);
  const filteredMembers = teamMembers.filter((member) => !memberId || member.id === memberId);
  const filteredIds = new Set(filteredMembers.map((member) => member.id));
  const selectedDate = date || today;
  const selectedReports = reports.filter((report) => report.date === selectedDate && filteredIds.has(report.user_id));
  const feedReports = reports.filter((report) => filteredIds.has(report.user_id) && (!date || report.date === date));
  const missing = isWeekend(selectedDate) ? [] : filteredMembers.filter((member) => !selectedReports.some((report) => report.user_id === member.id));
  const neutralMissing = isWeekend(selectedDate) || (selectedDate === today && !isPastDeadline);
  const visibleIssues = issues.filter((issue) => teamFilter === "all" || issue.teamSlug === teamFilter)
    .sort((left, right) => Number(left.status === "Solved") - Number(right.status === "Solved"));
  const activeIssues = visibleIssues.filter((issue) => issue.status !== "Solved");
  const historyIssues = visibleIssues.filter((issue) => issue.status === "Solved");
  const displayedIssues = issueTab === "active" ? activeIssues : historyIssues;
  const reportedTasks = selectedReports.flatMap((report) => Array.isArray(report.todo_summary) ? report.todo_summary : []);
  const finishedTasks = reportedTasks.filter((task) => task.done).length;
  const onTimeCount = selectedReports.filter((report) => report.on_time).length;
  const lateCount = selectedReports.length - onTimeCount;
  const workPct = reportedTasks.length ? Math.round((finishedTasks / reportedTasks.length) * 100) : 0;
  const ownReport = reports.find((report) => report.user_id === me.id && report.date === today);
  return <div className="flex min-w-0 flex-col gap-5 py-1">
    <header className="px-1"><p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--s3-action-text)]">Kerja Harian · Data Aktual</p><h1 className="mt-1 text-[26px] font-bold tracking-tight">Laporan Tim</h1><p className="text-[13px] text-[var(--s3-muted)]">{formatLongDate(today)} · Preview read-only berdasarkan role</p></header>
    <div className="s3-surface flex flex-wrap items-center gap-3 p-3" aria-label="Filter laporan">
      <Tabs value={teamFilter} onValueChange={(value) => { setTeamFilter(value as TeamFilter); setMemberId(null); }}><TabsList aria-label="Filter tim"><TabsTrigger value="all">Semua Tim</TabsTrigger><TabsTrigger value="sosmed" disabled={me.role !== "super_admin" && props.teamSlug !== "sosmed"}>Sosmed</TabsTrigger><TabsTrigger value="marketing" disabled={me.role !== "super_admin" && props.teamSlug !== "marketing"}>Marketing</TabsTrigger></TabsList></Tabs>
      <label className="flex items-center gap-2 text-[12px] font-semibold text-[var(--s3-muted)]">Tanggal <Input type="date" value={date} min={dates[0]} max={today} onChange={(event) => setDate(event.target.value)} className="w-[160px]" /></label>
      {date && <Button variant="ghost" size="sm" onClick={() => setDate("")}>Semua tanggal</Button>}
      <MemberPicker value={memberId} onChange={setMemberId} membersList={teamMembers} />
    </div>
    <div className="grid gap-3 lg:grid-cols-2" aria-label="Ringkasan laporan">
      <Card className="flex min-h-[150px] items-center justify-between gap-4 p-5">
        <div className="min-w-0"><h2 className="text-[13px] font-semibold text-[var(--s3-muted)]">Pelaporan</h2><p className="s3-tnum mt-1.5 text-[30px] font-bold leading-none tracking-[-0.03em]">{selectedReports.length}<span className="text-[18px] font-semibold text-[var(--s3-muted)]">/{filteredMembers.length}</span></p><p className="mt-3 text-[12px] text-[var(--s3-muted)]">{onTimeCount} tepat waktu · {lateCount} terlambat · {missing.length} {neutralMissing ? "menunggu" : "belum lapor"}</p><p className="mt-1 text-[12px] text-[var(--s3-muted)]">Batas pengiriman 16:30 WIB</p></div>
        <CircularProgress value={selectedReports.length} total={filteredMembers.length} size={64} stroke={6} hint={false} label="Laporan terkirim" />
      </Card>
      <Card className="flex min-h-[150px] flex-col justify-center gap-3 p-5">
        <div><h2 className="text-[13px] font-semibold text-[var(--s3-muted)]">Pekerjaan Dilaporkan</h2><p className="s3-tnum mt-1.5 text-[30px] font-bold leading-none tracking-[-0.03em]">{finishedTasks}<span className="text-[18px] font-semibold text-[var(--s3-muted)]">/{reportedTasks.length}</span></p></div>
        <Progress value={workPct} aria-label={`Pekerjaan selesai ${workPct}%`} />
        <p className="text-[12px] text-[var(--s3-muted)]">{workPct}% selesai · {me.role === "member" ? "Masalah tim hanya untuk Leader/SPV" : `${activeIssues.length} masalah aktif`}</p>
      </Card>
    </div>
    {me.fills_daily && <ReadOnlyForm me={me} report={ownReport} todos={todos} showDesignRef={showDesignRef} />}
    {me.role !== "member" && <section id="team-issues"><Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--s3-border)] px-4 py-3"><div><h2 className="text-[16px] font-bold">Team Issue Report <span className="ml-1 rounded-md bg-[var(--s3-soft)] px-2 py-1 text-[11px] text-[var(--s3-action-text)]">Data contoh</span></h2><p className="mt-1 text-[12px] text-[var(--s3-muted)]">Masalah aktif tetap tampil hingga selesai</p></div><Tabs value={issueTab} onValueChange={(value) => setIssueTab(value as "active" | "history")}><TabsList aria-label="Status issue"><TabsTrigger value="active">Aktif ({activeIssues.length})</TabsTrigger><TabsTrigger value="history">Histori ({historyIssues.length})</TabsTrigger></TabsList></Tabs></div><div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)_90px_130px] gap-2 border-b border-[var(--s3-border)] bg-[var(--s3-nested)] px-4 py-2 text-[11px] font-semibold uppercase text-[var(--s3-muted)] lg:grid"><span>Masalah</span><span>Kategori</span><span>PIC</span><span>Prioritas</span><span>Status</span></div><div>{displayedIssues.map((issue) => <IssueRow key={issue.id} issue={issue} />)}{!displayedIssues.length && <p className="px-4 py-8 text-center text-[13px] text-[var(--s3-muted)]">{issueTab === "active" ? "Tidak ada masalah aktif untuk tim ini." : "Belum ada masalah selesai untuk tim ini."}</p>}</div></Card></section>}
    <section id="laporan-anggota" className="space-y-3"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-[17px] font-bold">Laporan anggota</h2><span className="text-[12px] text-[var(--s3-muted)]">{feedReports.length} laporan · {date ? formatLongDate(date) : "14 hari terakhir"}</span></div><div className="flex flex-col gap-3">{feedReports.map((report) => { const member = members.find((item) => item.id === report.user_id); return member ? <ReportCard key={report.id} report={report} member={member} onDetail={() => open({ kind: "report", userId: report.user_id, date: report.date })} /> : null; })}</div>{!feedReports.length && <div className="s3-surface p-5 text-[13px] text-[var(--s3-muted)]">Tidak ada laporan pada pilihan tanggal, tim, dan anggota ini.</div>}</section>
    <section id="belum-lapor" className="space-y-3"><h2 className="text-[17px] font-bold">{neutralMissing ? "Menunggu laporan" : "Anggota belum lapor"} · {formatLongDate(selectedDate)}</h2><div className="s3-surface p-4 text-[13px]">{missing.length ? <ul className="flex flex-wrap gap-x-5 gap-y-2">{missing.map((member) => <li key={member.id} className="flex items-center gap-2"><Avatar name={member.nickname} src={member.avatar_url} size={26} /><span>{member.nickname}</span></li>)}</ul> : <p className="text-[var(--s3-muted)]">{isWeekend(selectedDate) ? "Akhir pekan: tidak ada kewajiban laporan." : filteredMembers.length ? "Semua anggota pada filter ini sudah lapor." : "Tidak ada anggota pada filter ini."}</p>}</div></section>
    <DetailHost />
  </div>;
}

export function LaporanPreview(props: Props) {
  return <DetailProvider><SpvDataProvider value={{ isLive: true, members: props.members, teams: props.teams, rawReports: props.reports, today: props.today }}><AppShell role={props.me.role} teamSlug={props.teamSlug} activeHref="/laporan" initialTheme={props.initialTheme}><PreviewContent {...props} /></AppShell></SpvDataProvider></DetailProvider>;
}
