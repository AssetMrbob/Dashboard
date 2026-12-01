"use client";

import * as React from "react";
import { ChevronDown, Check, Circle, Send } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { DetailProvider, useDetail } from "@/components/spv3/detail-context";
import { DetailHost } from "@/components/spv3/detail-host";
import { SpvDataProvider } from "@/components/spv3/data-context";
import { MemberPicker } from "@/components/spv3/filters";
import { MetricCard } from "@/components/spv3/cards";
import { Pill, Section } from "@/components/spv3/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

function statusTone(report: DailyReport | undefined, neutralMissing: boolean) {
  return report ? (report.on_time ? "ok" : "warn") : neutralMissing ? "neutral" : "bad";
}

function ReportCard({ report, member, onDetail }: { report: DailyReport; member: Profile; onDetail: () => void }) {
  const snapshot = Array.isArray(report.todo_summary) ? report.todo_summary : [];
  const done = snapshot.filter((todo) => todo.done);
  const unfinished = snapshot.filter((todo) => !todo.done);
  return (
    <details className="s3-surface group min-w-0 overflow-hidden">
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

function IssueCard({ issue }: { issue: TeamIssue }) {
  const active = issue.status !== "Solved";
  return (
    <details className="s3-surface group min-w-0 overflow-hidden">
      <summary className="s3-focus flex cursor-pointer list-none items-start justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0"><span className="mb-1 block text-[11px] font-semibold uppercase text-[var(--s3-muted)]">{issue.teamSlug} · {issue.category} · Prioritas {issue.priority}</span><strong className="block text-[14px]">{issue.title}</strong><span className="mt-1 block text-[12px] text-[var(--s3-muted)]">PIC: {issue.pic}</span></span>
        <span className="flex shrink-0 items-center gap-2"><Pill tone={!active ? "ok" : issue.priority === "Tinggi" ? "bad" : "warn"}>{issue.status}</Pill><ChevronDown className="size-4 text-[var(--s3-muted)] transition-transform group-open:rotate-180" /></span>
      </summary>
      <div className="grid gap-3 border-t border-[var(--s3-border)] p-4 text-[13px] lg:grid-cols-2">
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
  const ownReport = reports.find((report) => report.user_id === me.id && report.date === today);
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  return <div className="flex min-w-0 flex-col gap-5 py-1">
    <header className="px-1"><p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--s3-action-text)]">Kerja Harian · Data Aktual</p><h1 className="mt-1 text-[26px] font-bold tracking-tight">Daily Report Feed</h1><p className="text-[13px] text-[var(--s3-muted)]">{formatLongDate(today)} · Preview read-only berdasarkan role</p></header>
    <div className="s3-surface flex flex-wrap items-center gap-3 p-3" aria-label="Filter laporan">
      <Tabs value={teamFilter} onValueChange={(value) => { setTeamFilter(value as TeamFilter); setMemberId(null); }}><TabsList aria-label="Filter tim"><TabsTrigger value="all">Semua Tim</TabsTrigger><TabsTrigger value="sosmed" disabled={me.role !== "super_admin" && props.teamSlug !== "sosmed"}>Sosmed</TabsTrigger><TabsTrigger value="marketing" disabled={me.role !== "super_admin" && props.teamSlug !== "marketing"}>Marketing</TabsTrigger></TabsList></Tabs>
      <label className="flex items-center gap-2 text-[12px] font-semibold text-[var(--s3-muted)]">Tanggal <Input type="date" value={date} min={dates[0]} max={today} onChange={(event) => setDate(event.target.value)} className="w-[160px]" /></label>
      {date && <Button variant="ghost" size="sm" onClick={() => setDate("")}>Semua tanggal</Button>}
      <MemberPicker value={memberId} onChange={setMemberId} membersList={teamMembers} />
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Ringkasan pengiriman">
      <MetricCard label="Terkirim" value={selectedReports.length} total={filteredMembers.length} onOpen={() => scrollTo("laporan-anggota")} />
      <MetricCard label="Tepat waktu" value={selectedReports.filter((report) => report.on_time).length} onOpen={() => scrollTo("laporan-anggota")} />
      <MetricCard label="Terlambat" value={selectedReports.filter((report) => !report.on_time).length} onOpen={() => scrollTo("laporan-anggota")} />
      <MetricCard label={neutralMissing ? "Menunggu laporan" : "Belum lapor"} value={missing.length} onOpen={() => scrollTo("belum-lapor")} />
    </div>
    {me.fills_daily && <ReadOnlyForm me={me} report={ownReport} todos={todos} showDesignRef={showDesignRef} />}
    {me.role !== "member" && <section id="team-issues" className="space-y-3"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-[17px] font-bold">Team Issue Report</h2><span className="text-[12px] text-[var(--s3-muted)]">Fixture terisolasi · {activeIssues.length} aktif · {visibleIssues.length} total</span></div><p className="text-[12px] text-[var(--s3-muted)]">Masalah aktif tetap tampil saat tanggal laporan berubah. Belum tersambung ke database.</p><div className="grid gap-3 lg:grid-cols-2">{visibleIssues.map((issue) => <IssueCard key={issue.id} issue={issue} />)}</div>{!visibleIssues.length && <div className="s3-surface p-5 text-[13px] text-[var(--s3-muted)]">Tidak ada issue untuk tim ini.</div>}</section>}
    <section id="laporan-anggota" className="space-y-3"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-[17px] font-bold">Laporan anggota</h2><span className="text-[12px] text-[var(--s3-muted)]">{feedReports.length} laporan · {date ? formatLongDate(date) : "14 hari terakhir"}</span></div><div className="grid gap-3 lg:grid-cols-2">{feedReports.map((report) => { const member = members.find((item) => item.id === report.user_id); return member ? <ReportCard key={report.id} report={report} member={member} onDetail={() => open({ kind: "report", userId: report.user_id, date: report.date })} /> : null; })}</div>{!feedReports.length && <div className="s3-surface p-5 text-[13px] text-[var(--s3-muted)]">Belum ada laporan untuk filter ini.</div>}</section>
    <section id="belum-lapor" className="space-y-3"><h2 className="text-[17px] font-bold">{neutralMissing ? "Menunggu laporan" : "Anggota belum lapor"} · {formatLongDate(selectedDate)}</h2><div className="s3-surface flex flex-wrap gap-2 p-4">{missing.length ? missing.map((member) => <span key={member.id} className="flex items-center gap-2"><Avatar name={member.nickname} src={member.avatar_url} size={26} /><span className="text-[13px]">{member.nickname}</span><Pill tone={statusTone(undefined, neutralMissing)}>{neutralMissing ? "Menunggu" : "Belum lapor"}</Pill></span>) : <span className="text-[13px] text-[var(--s3-muted)]">{isWeekend(selectedDate) ? "Tidak ada kewajiban laporan pada akhir pekan." : "Semua anggota pada filter ini sudah lapor."}</span>}</div></section>
    <DetailHost />
  </div>;
}

export function LaporanPreview(props: Props) {
  return <DetailProvider><SpvDataProvider value={{ isLive: true, members: props.members, teams: props.teams, rawReports: props.reports, today: props.today }}><AppShell role={props.me.role} teamSlug={props.teamSlug} activeHref="/laporan" initialTheme={props.initialTheme}><PreviewContent {...props} /></AppShell></SpvDataProvider></DetailProvider>;
}
