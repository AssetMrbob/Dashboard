"use client";

import { DateField } from "@/components/spv3/date-field";
import * as React from "react";
import { ChevronDown, Check, Circle, Send } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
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
import { hasProblem } from "@/lib/insight";
import { ABSENCE_LABEL, absenceOn, type Absence } from "@/lib/absences";
import type { DailyReport, Profile, Team, Todo } from "@/lib/types";
import type { PublicationState } from "@/lib/smo-publication";
import { TeamIssueLive } from "@/components/spv3/team-issue-live";

type TeamFilter = "all" | "sosmed" | "marketing";
type Props = {
  publicationStates?: Record<string,PublicationState>;
  me: Profile; teamSlug?: string; teams: Team[]; members: Profile[]; reports: DailyReport[]; absences?: Absence[];
  todos: Todo[]; dates: string[]; today: string; showDesignRef: boolean;
  isPastDeadline: boolean; initialTheme: "light" | "dark";
};

function ReportCard({ report, member, onDetail, publicationStates = {} }: { report: DailyReport; member: Profile; onDetail: () => void; publicationStates?: Record<string,PublicationState> }) {
  const snapshot = Array.isArray(report.todo_summary) ? report.todo_summary : [];
  const done = snapshot.filter((todo) => todo.done);
  const unfinished = snapshot.filter((todo) => !todo.done);
  const publicationDetail=(todo:DailyReport["todo_summary"][number])=>{
    if(!todo.publication_content_id)return null;
    const current=publicationStates[todo.publication_content_id];
    return <span className="mt-1 block text-xs text-[var(--s3-muted)]">Saat laporan: {todo.publication_status_at_report??"Ready"} · Kini: {current?.label??"Belum dapat dimuat"}{current?.url&&<> · <a href={current.url} target="_blank" rel="noreferrer" className="text-[var(--s3-action-text)] underline">Postingan</a></>}</span>;
  };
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
            {done.length ? <ul className="space-y-1.5">{done.map((todo, index) => <li key={index} className="s3-nested flex gap-2 p-2.5"><Check className="mt-0.5 size-4 shrink-0 text-[var(--s3-action-text)]" /><span>{todo.title}{todo.output_type ? ` · ${todo.output_type}` : ""}{publicationDetail(todo)}</span></li>)}</ul> : <p className="text-[var(--s3-muted)]">Belum ada tugas selesai.</p>}
          </Section>
          <Section title={`Belum selesai (${unfinished.length})`}>
            {unfinished.length ? <ul className="space-y-1.5">{unfinished.map((todo, index) => <li key={index} className="s3-nested flex gap-2 p-2.5"><Circle className="mt-0.5 size-4 shrink-0 text-[var(--s3-muted)]" /><span className="min-w-0 flex-1">{todo.title}{publicationDetail(todo)}</span><strong className="s3-tnum">{todo.progress}%</strong></li>)}</ul> : <p className="text-[var(--s3-muted)]">Semua tugas selesai.</p>}
          </Section>
        </div>
        <div className="s3-nested p-3"><strong>Kendala</strong><p className="mt-1 whitespace-pre-wrap text-[var(--s3-muted)]">{report.problems || "Tidak ada kendala."}</p></div>
        <Button variant="link" size="sm" className="self-start" onClick={onDetail}>Buka detail laporan</Button>
      </div>
    </details>
  );
}

function ReadOnlyForm({ me, report, todos, showDesignRef }: { me: Profile; report?: DailyReport; todos: Todo[]; showDesignRef: boolean }) {
  const done = todos.filter((todo) => todo.done).length;
  return <details className="s3-surface group p-4"><summary className="s3-focus flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden"><span><strong className="block text-[15px]">Form Laporan Harian Saya</strong><span className="text-[12px] text-[var(--s3-muted)]">Lihat dan kirim laporan harian</span></span><ChevronDown className="size-4 transition-transform group-open:rotate-180" /></summary>
    <div className="mt-4 space-y-4 border-t border-[var(--s3-border)] pt-4">
      <Section title={`Snapshot To-do Hari Ini (${done}/${todos.length})`}><ul className="space-y-2">{todos.map((todo) => <li key={todo.id} className="s3-nested flex items-start gap-2 p-2.5 text-[13px]">{todo.done ? <Check className="mt-0.5 size-4 text-[var(--s3-action-text)]" /> : <Circle className="mt-0.5 size-4 text-[var(--s3-muted)]" />}<span className="flex-1">{todo.title}</span>{!todo.done && todo.progress > 0 && <span>{todo.progress}%</span>}</li>)}</ul></Section>
      <label className="block text-[13px] font-semibold">Problem & Kendala (Jika Ada)<textarea readOnly value={report?.problems ?? ""} rows={3} className="s3-focus mt-2 w-full resize-none rounded-xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-3 font-normal" /></label>
      {showDesignRef && <label className="s3-nested flex items-center gap-2 p-3 text-[13px]"><Input type="checkbox" disabled checked={Boolean(report?.extras?.referensi_desain)} className="size-4" />Referensi desain hari ini sudah dikirim ke Leader</label>}
      <div className="flex flex-wrap gap-2"><Button asChild variant="secondary"><a href="/preview-dashboard/reporting-v3"><Send className="size-4" />Buka laporan harian saya</a></Button></div>
      <p className="text-[12px] text-[var(--s3-muted)]">{me.nickname}: form ini tidak menyimpan data. Gunakan halaman laporan harian untuk melihat riwayat pribadi.</p>
    </div>
  </details>;
}

function PreviewContent(props: Props) {
  const { me, members, reports, todos, teams, dates, today, showDesignRef, isPastDeadline } = props;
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
  const offList = isWeekend(selectedDate) ? [] : filteredMembers.flatMap((member) => {
    if (selectedReports.some((report) => report.user_id === member.id)) return [];
    const off = absenceOn(props.absences, member.id, selectedDate);
    return off ? [{ member, off }] : [];
  });
  const missing = isWeekend(selectedDate) ? [] : filteredMembers.filter((member) => !selectedReports.some((report) => report.user_id === member.id) && !offList.some((x) => x.member.id === member.id));
  const neutralMissing = isWeekend(selectedDate) || (selectedDate === today && !isPastDeadline);
  const reportedTasks = selectedReports.flatMap((report) => Array.isArray(report.todo_summary) ? report.todo_summary : []);
  const finishedTasks = reportedTasks.filter((task) => task.done).length;
  const onTimeCount = selectedReports.filter((report) => report.on_time).length;
  const lateCount = selectedReports.length - onTimeCount;
  const workPct = reportedTasks.length ? Math.round((finishedTasks / reportedTasks.length) * 100) : 0;
  const individualIssues = selectedReports.filter((report) => hasProblem(report.problems)).length;
  const ownReport = reports.find((report) => report.user_id === me.id && report.date === today);
  return <div className="flex min-w-0 flex-col gap-5 py-1">
    <PageHeader title="Team Report" date={formatLongDate(today)} indicator={<PreviewIndicator>PREVIEW READ-ONLY</PreviewIndicator>} />
    <div className="s3-surface flex flex-wrap items-center gap-3 p-3" aria-label="Filter laporan">
      <Tabs value={teamFilter} onValueChange={(value) => { setTeamFilter(value as TeamFilter); setMemberId(null); }}><TabsList aria-label="Filter tim"><TabsTrigger value="all">Semua Tim</TabsTrigger><TabsTrigger value="sosmed" disabled={me.role !== "super_admin" && props.teamSlug !== "sosmed"}>Sosmed</TabsTrigger><TabsTrigger value="marketing" disabled={me.role !== "super_admin" && props.teamSlug !== "marketing"}>Marketing</TabsTrigger></TabsList></Tabs>
      <label className="flex items-center gap-2 text-[12px] font-semibold text-[var(--s3-muted)]">Tanggal <DateField ariaLabel="Tanggal" clearable={false} value={date} min={dates[0]} max={today} onChange={(v) => v && setDate(v)} className="w-[180px]" /></label>
      {date && <Button variant="ghost" size="sm" onClick={() => setDate("")}>Semua tanggal</Button>}
      <MemberPicker value={memberId} onChange={setMemberId} membersList={teamMembers} />
    </div>
    <div className="grid gap-4 lg:grid-cols-3" aria-label="Ringkasan laporan">
      <Card className="flex min-h-[300px] flex-col p-5 lg:h-[300px]"><h2 className="text-[14px] font-medium">Pelaporan harian</h2>
        <div className="grid flex-1 items-center justify-items-center gap-4 py-2 lg:grid-cols-[minmax(166px,2fr)_minmax(0,3fr)] lg:gap-3">
          <CircularProgress value={selectedReports.length} total={filteredMembers.length} size={166} stroke={11} hint={false} label="Laporan terkirim" center={<span><strong className="s3-tnum block text-[38px] font-bold leading-none">{selectedReports.length}/{filteredMembers.length}</strong><span className="text-[12px] text-[var(--s3-muted)]">Terkirim</span></span>} />
          <dl className="w-full space-y-3 text-[12px]">
            <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-2 text-[var(--s3-muted)]"><span aria-hidden className="size-2 shrink-0 rounded-full bg-[var(--s3-brand)]" />Tepat waktu</dt><dd className="s3-tnum text-[18px] font-semibold">{onTimeCount}</dd></div>
            <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-2 text-[var(--s3-muted)]"><span aria-hidden className="size-2 shrink-0 rounded-full bg-[var(--s3-warn-fill)]" />Terlambat</dt><dd className="s3-tnum text-[18px] font-semibold text-[var(--s3-warn)]">{lateCount}</dd></div>
            <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-2 text-[var(--s3-muted)]"><span aria-hidden className={`size-2 shrink-0 rounded-full ${neutralMissing ? "bg-[var(--s3-muted)]" : "bg-[var(--s3-bad)]"}`} />{neutralMissing ? "Menunggu" : "Belum lapor"}</dt><dd className={`s3-tnum text-[18px] font-semibold ${neutralMissing ? "text-[var(--s3-text)]" : "text-[var(--s3-bad)]"}`}>{missing.length}</dd></div>
          </dl>
        </div>
        <p className="border-t border-[var(--s3-border)] pt-4 text-center text-[12px] text-[var(--s3-muted)]">Batas 16:30 WIB</p>
      </Card>
      <Card className="flex min-h-[300px] flex-col p-5 lg:h-[300px]"><h2 className="text-[14px] font-medium">Pekerjaan dilaporkan</h2>
        <p className="s3-tnum mt-5 text-[24px] font-bold leading-none">{reportedTasks.length}</p><p className="mt-1 text-[12px] text-[var(--s3-muted)]">Total pekerjaan</p>
        <div className="mt-5 space-y-3 text-[12px]"><div><div className="mb-2 flex justify-between"><span className="text-[var(--s3-muted)]">Selesai</span><strong className="s3-tnum font-medium">{finishedTasks}</strong></div><Progress value={workPct} className="h-[7px]" aria-label={`Pekerjaan selesai ${workPct}%`} /></div><div><div className="mb-2 flex justify-between"><span className="text-[var(--s3-muted)]">Belum selesai</span><strong className="s3-tnum font-medium">{reportedTasks.length - finishedTasks}</strong></div><div className="h-[7px] rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-muted)]/50" style={{ width: `${reportedTasks.length ? 100 - workPct : 0}%` }} /></div></div></div>
        <div className="mt-auto flex justify-between border-t border-[var(--s3-border)] pt-4 text-[12px]"><span className="text-[var(--s3-muted)]">Kendala individu</span><strong className="s3-tnum font-medium">{individualIssues}</strong></div>
      </Card>
      <Card className="flex min-h-[300px] flex-col p-5 lg:h-[300px]"><h2 className="text-[14px] font-medium">To-do completion</h2>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-2"><CircularProgress value={finishedTasks} total={reportedTasks.length} size={150} stroke={12} hint={false} label="Completion rate" center={<span><strong className="s3-tnum block text-[36px] font-bold leading-none">{workPct}%</strong><span className="text-[11px] text-[var(--s3-muted)]">Completion rate</span></span>} /><p className="text-center text-[13px]">{finishedTasks} dari {reportedTasks.length} tugas selesai</p></div>
        <div className="flex justify-between border-t border-[var(--s3-border)] pt-4 text-[12px]"><span className="text-[var(--s3-muted)]">Sisa pekerjaan:</span><strong className="s3-tnum font-medium">{reportedTasks.length - finishedTasks} tugas</strong></div>
      </Card>
    </div>
    {me.fills_daily && <ReadOnlyForm me={me} report={ownReport} todos={todos} showDesignRef={showDesignRef} />}
    {me.role !== "member" && <TeamIssueLive me={me} teamFilter={teamFilter}/>}
    <section id="laporan-anggota" className="space-y-3"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-[17px] font-bold">Laporan anggota</h2><span className="text-[12px] text-[var(--s3-muted)]">{feedReports.length} laporan · {date ? formatLongDate(date) : "14 hari terakhir"}</span></div><div className="flex flex-col gap-3">{feedReports.map((report) => { const member = members.find((item) => item.id === report.user_id); return member ? <ReportCard key={report.id} report={report} member={member} publicationStates={props.publicationStates} onDetail={() => open({ kind: "report", userId: report.user_id, date: report.date })} /> : null; })}</div>{!feedReports.length && <div className="s3-surface p-5 text-[13px] text-[var(--s3-muted)]">Tidak ada laporan pada pilihan tanggal, tim, dan anggota ini.</div>}</section>
    <section id="belum-lapor" className="space-y-3"><h2 className="text-[17px] font-bold">{neutralMissing ? "Menunggu laporan" : "Anggota belum lapor"} · {formatLongDate(selectedDate)}</h2><div className="s3-surface p-4 text-[13px]">{offList.length ? <p className="m-0 mb-3 text-[var(--s3-muted)]">Tidak masuk: {offList.map((x) => `${x.member.nickname} (${ABSENCE_LABEL[x.off.kind]})`).join(", ")}</p> : null}{missing.length ? <ul className="flex flex-wrap gap-x-5 gap-y-2">{missing.map((member) => <li key={member.id} className="flex items-center gap-2"><Avatar name={member.nickname} src={member.avatar_url} size={26} /><span>{member.nickname}</span></li>)}</ul> : <p className="text-[var(--s3-muted)]">{isWeekend(selectedDate) ? "Akhir pekan: tidak ada kewajiban laporan." : filteredMembers.length ? "Semua anggota pada filter ini sudah lapor." : "Tidak ada anggota pada filter ini."}</p>}</div></section>
    <DetailHost />
  </div>;
}

export function LaporanPreview(props: Props) {
  return <DetailProvider><SpvDataProvider value={{ isLive: true, members: props.members, teams: props.teams, rawReports: props.reports, today: props.today }}><AppShell role={props.me.role} teamSlug={props.teamSlug} activeHref="/laporan" initialTheme={props.initialTheme}><PreviewContent {...props} /></AppShell></SpvDataProvider></DetailProvider>;
}
