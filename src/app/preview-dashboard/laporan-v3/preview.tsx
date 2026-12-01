"use client";

import * as React from "react";
import { Check, Circle, Send } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { DetailProvider, useDetail } from "@/components/spv3/detail-context";
import { DetailHost } from "@/components/spv3/detail-host";
import { SpvDataProvider } from "@/components/spv3/data-context";
import { ReportingTimeline } from "@/components/spv3/reporting-timeline";
import { Pill, Section, StatGrid } from "@/components/spv3/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { formatLongDate, formatTime, isWeekend } from "@/lib/date";
import type { DailyReport, Profile, Team, Todo } from "@/lib/types";
import type { loadDashboard } from "@/lib/dashboard";

type Stats = Awaited<ReturnType<typeof loadDashboard>>["stats"];
type Props = {
  me: Profile; teamSlug?: string; teams: Team[]; members: Profile[]; reports: DailyReport[];
  todos: Todo[]; stats: Stats; dates: string[]; today: string; showDesignRef: boolean;
  initialTheme: "light" | "dark";
};

function PreviewContent({ me, members, reports, todos, stats, dates, today, showDesignRef }: Omit<Props, "teamSlug" | "teams" | "initialTheme">) {
  const { open } = useDetail();
  const ownReport = reports.find((report) => report.user_id === me.id && report.date === today);
  const ownHistory = reports.filter((report) => report.user_id === me.id && report.date !== today);
  const done = todos.filter((todo) => todo.done).length;
  const sent = members.filter((member) => reports.some((report) => report.user_id === member.id && report.date === today)).length;
  const todayReports = reports.filter((report) => report.date === today);
  const late = todayReports.filter((report) => !report.on_time).length;
  const workday = !isWeekend(today);
  const problemCount = (userId: string) => reports.filter((report) => report.user_id === userId && report.problems.trim()).length;

  return (
    <div className="flex min-w-0 flex-col gap-5 py-1">
      <header className="px-1">
        <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--s3-action-text)]">Kerja Harian · Data Aktual</p>
        <h1 className="mt-1 text-[26px] font-bold tracking-tight">{me.role === "member" ? "Laporan Harian" : "Laporan Tim"}</h1>
        <p className="text-[13px] text-[var(--s3-muted)]">{formatLongDate(today)} · Pratinjau hanya lihat</p>
      </header>

      {me.fills_daily && (
        <section className="s3-surface flex flex-col gap-5 p-5" aria-label="Laporan harian saya">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[17px] font-bold">Laporan Harian Saya</h2>
            <Pill tone={ownReport ? (ownReport.on_time ? "ok" : "warn") : "bad"}>
              {ownReport ? (ownReport.on_time ? "Terkirim tepat waktu" : "Terkirim terlambat") : "Belum dikirim"}
            </Pill>
          </div>
          {ownReport && <p className="text-[13px] text-[var(--s3-muted)]">Tersimpan pukul {formatTime(ownReport.submitted_at)} WIB. Isi laporan dapat dibuka dari timeline.</p>}
          <Section title={`Daftar To-do Hari Ini (${done}/${todos.length} selesai)`}>
            {todos.length ? <ul className="flex flex-col gap-2">{todos.map((todo) => (
              <li key={todo.id} className="s3-nested flex items-start gap-2.5 px-3 py-2.5 text-[13px]">
                {todo.done ? <Check className="mt-0.5 size-4 text-[var(--s3-action-text)]" /> : <Circle className="mt-0.5 size-4 text-[var(--s3-muted)]" />}
                <span className="min-w-0 flex-1">{todo.title}{todo.output_type ? ` · ${todo.output_type}` : ""}</span>
                {!todo.done && todo.progress > 0 && <span className="s3-tnum">{todo.progress}%</span>}
              </li>
            ))}</ul> : <p className="text-[13px] text-[var(--s3-muted)]">Belum ada to-do hari ini.</p>}
          </Section>
          <div className="grid gap-4 lg:grid-cols-2">
            <label className="text-[13px] font-semibold">Catatan & Rencana Besok
              <textarea readOnly value={ownReport?.notes ?? ""} rows={3} placeholder="Belum ada catatan" className="s3-focus mt-2 w-full resize-none rounded-xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-3 text-[13px] font-normal" />
            </label>
            <label className="text-[13px] font-semibold">Problem & Kendala (Jika Ada)
              <textarea readOnly value={ownReport?.problems ?? ""} rows={3} placeholder="Belum ada kendala" className="s3-focus mt-2 w-full resize-none rounded-xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-3 text-[13px] font-normal" />
            </label>
          </div>
          {showDesignRef && <label className="s3-nested flex items-center gap-2 p-3 text-[13px]"><Input type="checkbox" disabled checked={Boolean(ownReport?.extras?.referensi_desain)} className="size-4" />Referensi desain hari ini sudah dikirim ke Leader</label>}
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled><Send className="size-4" />{ownReport ? "Simpan & Buka WhatsApp" : "Kirim Laporan & Buka WhatsApp"}</Button>
            {ownReport && <><Button variant="secondary" disabled>Ubah Catatan Laporan</Button><Button variant="ghost" disabled>Buka WhatsApp Lagi</Button></>}
            <span className="text-[12px] text-[var(--s3-muted)]">Mode pratinjau: pengiriman dan perubahan laporan tersedia di halaman produksi.</span>
          </div>
          {ownHistory.length > 0 && <Section title="Riwayat Laporan Terakhir"><ul className="divide-y divide-[var(--s3-border)]">{ownHistory.map((report) => (
            <li key={report.id}><button type="button" onClick={() => open({ kind: "report", userId: me.id, date: report.date })} className="s3-focus flex min-h-11 w-full flex-wrap items-center justify-between gap-2 py-2 text-left text-[13px] hover:text-[var(--s3-action-text)]">
              <span>{formatLongDate(report.date)}</span><span>{report.todo_summary.filter((todo) => todo.done).length}/{report.todo_summary.length} to-do · {formatTime(report.submitted_at)} WIB</span><Pill tone={report.on_time ? "ok" : "warn"}>{report.on_time ? "Tepat waktu" : "Terlambat"}</Pill>
            </button></li>
          ))}</ul></Section>}
        </section>
      )}

      {me.role !== "member" && <>
        <StatGrid items={[
          { label: "Laporan hari ini", value: workday ? `${sent}/${members.length}` : "Libur" },
          { label: "Tepat waktu", value: todayReports.length - late },
          { label: "Terlambat", value: late, tone: late ? "warn" : undefined },
          { label: "Belum lapor", value: workday ? Math.max(0, members.length - sent) : "—", tone: workday && sent < members.length ? "bad" : undefined },
        ]} />
        <Section title="Status pengiriman & performa anggota">
          <div className="s3-surface overflow-x-auto"><table className="w-full min-w-[790px] border-collapse text-left text-[12px]">
            <thead className="bg-[var(--s3-nested)] text-[var(--s3-muted)]"><tr>{["Anggota", "Hari Ini", "No Revisi (Selesai)", "Output ACC", "Nilai Disiplin", "Problem (14 Hari)"].map((label) => <th key={label} scope="col" className="px-3 py-3 font-semibold">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-[var(--s3-border)]">{stats.map((stat) => {
              const report = todayReports.find((item) => item.user_id === stat.id);
              return <tr key={stat.id} className="hover:bg-[var(--s3-nested)]"><th scope="row" className="px-3 py-3 font-normal"><span className="flex items-center gap-2"><Avatar name={stat.nickname} src={stat.avatar} size={30} /><span><strong className="block">{stat.nickname}</strong><span className="text-[var(--s3-muted)]">{stat.job}</span></span></span></th>
                <td className="px-3 py-3"><Pill tone={!workday ? "neutral" : report ? (report.on_time ? "ok" : "warn") : "bad"}>{!workday ? "Libur" : report ? (report.on_time ? "Terkirim" : "Terlambat") : "Belum lapor"}</Pill></td>
                <td className="s3-tnum px-3 py-3">{stat.periodDone}/{stat.periodTotal}</td><td className="s3-tnum px-3 py-3">{stat.approved}/{stat.outputs}</td><td className="s3-tnum px-3 py-3">{stat.discipline}%</td><td className="s3-tnum px-3 py-3">{problemCount(stat.id)}</td>
              </tr>;
            })}</tbody>
          </table></div>
        </Section>
      </>}

      <Section title={me.role === "member" ? "Pola pengiriman saya" : "Reporting timeline"}>
        <ReportingTimeline userIds={members.map((member) => member.id)} membersData={members} dates={dates} reports={reports} today={today} onSelectReport={(userId, date) => open({ kind: "report", userId, date })} />
      </Section>
      <DetailHost />
    </div>
  );
}

export function LaporanPreview(props: Props) {
  return (
    <DetailProvider>
      <SpvDataProvider value={{ isLive: true, members: props.members, teams: props.teams, rawReports: props.reports, today: props.today }}>
        <AppShell role={props.me.role} teamSlug={props.teamSlug} activeHref="/laporan" initialTheme={props.initialTheme}>
          <PreviewContent {...props} />
        </AppShell>
      </SpvDataProvider>
    </DetailProvider>
  );
}
