"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";

import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { FIXTURE_LABEL, MEMBERS, TEAMS, TODAY } from "./fixtures";
import { ACTIVITY, ALL, PENDING, STATS, TEAM_SUMMARY, dayLabel, hhmm, trend } from "./stats";
import { INSIGHTS } from "./insights";
import { CircularProgress } from "./circular-progress";
import { Sparkline } from "./sparkline";
import { SmoothAreaChart, DonutChart } from "./charts";
import { MetricCard, MemberCard, TeamCard, InsightPanel } from "./cards";
import { ReportCalendar, CalendarLegend } from "./report-calendar";
import { OptionSelect } from "./filters";
import { AppShell } from "./app-shell";
import { DetailProvider, useDetail } from "./detail-context";
import { DetailHost } from "./detail-host";
import { outputSlices } from "./output-slices";
import { ReportingSummaryBar } from "./reporting-summary-bar";
import { fadeUp, stagger } from "./motion";

function Overview() {
  const { open } = useDetail();
  const reduce = useReducedMotion();
  const [team, setTeam] = React.useState<"all" | string>("all");
  const t = React.useMemo(() => trend(), []);
  const slices = React.useMemo(() => outputSlices(), []);
  const members = STATS.filter((s) => team === "all" || (team === "missing" ? !s.todayReport : s.profile.team_id === team));
  const sectionAnim = reduce ? {} : { variants: fadeUp };

  return (
    <>
      <motion.main initial="hidden" animate="show" variants={stagger} className="flex min-w-0 flex-1 flex-col gap-4">
        {/* 1. Judul halaman */}
        <motion.header {...sectionAnim} className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <h1 className="m-0 text-[26px] font-bold tracking-[-0.02em]">Creative Marketing Overview</h1>
            <p className="m-0 mt-0.5 text-[13px] text-[var(--s3-muted)]">{dayLabel(TODAY, { weekday: "long", day: "numeric", month: "long" })} · Periode 10 Nov – 7 Des</p>
          </div>
          <span className="rounded-full bg-[var(--s3-soft)] px-3 py-1.5 text-[12px] font-bold text-[var(--s3-action-text)]">{FIXTURE_LABEL}</span>
        </motion.header>

        {/* 2. Ringkasan laporan harian */}
        <ReportingSummaryBar
          time="16:45 WIB" isPastDeadline sent={ALL.sent} members={ALL.members}
          missing={ALL.missingToday} pending={PENDING.length}
          onOpenReports={() => open({ kind: "reports-today" })}
          onOpenPending={() => open({ kind: "pending" })}
        />

        {/* 3. Lima kartu angka */}
        <motion.div {...sectionAnim} className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <MetricCard label="To-do hari ini" value={ALL.todayDone} total={ALL.todayTotal} onOpen={() => open({ kind: "today" })}
            indicator={<CircularProgress value={ALL.todayDone} total={ALL.todayTotal} size={40} stroke={4} hint={false} />} />
          <MetricCard label="To-do periode" value={ALL.periodDone} onOpen={() => open({ kind: "period" })} indicator={<Sparkline values={t.slice(-10).map((d) => d.done)} />} />
          <MetricCard label="Disiplin laporan" value={ALL.discipline} suffix="%" onOpen={() => open({ kind: "discipline" })}
            indicator={<span className="rounded-lg bg-[var(--s3-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--s3-action-text)]">Baik</span>} />
          <MetricCard label="Output selesai" value={ALL.outputs} onOpen={() => open({ kind: "output" })}
            indicator={<CircularProgress value={ALL.approved} total={ALL.outputs} size={40} stroke={4} hint={false} />} />
          <MetricCard label="Menunggu ACC" value={PENDING.length} onOpen={() => open({ kind: "pending" })}
            compactOnMobile={true}
            indicator={PENDING.length ? <span className="block size-2.5 rounded-full bg-[var(--s3-warn-fill)]" /> : undefined} />
        </motion.div>

        {/* 4. Insight + grafik garis */}
        <motion.div {...sectionAnim} className="flex flex-wrap gap-4">
          <InsightPanel items={INSIGHTS} onOpen={(id) => open({ kind: "insight", id })} />
          <Card className="min-w-0 flex-[2] basis-[460px]">
            <CardHeader>
              <CardTitle>To-do selesai per hari</CardTitle>
              <Button variant="link" size="sm" onClick={() => open({ kind: "period" })}>Rincian</Button>
            </CardHeader>
            <div className="px-3 pb-4 pt-2">
              <SmoothAreaChart ariaLabel={`To-do selesai ${t.length} hari kerja, hari ini ${t[t.length - 1].done}`} data={t} xKey="day" yKey="done" label="To-do selesai" height={230}
                xFormatter={(v) => dayLabel(String(v), { day: "numeric", month: "short" })} tooltipLabel={(v) => dayLabel(String(v))}
                onPointClick={(row) => open({ kind: "day", date: String(row.day) })} />
            </div>
          </Card>
        </motion.div>

        {/* 5. Lingkaran laporan + komposisi output */}
        <motion.div {...sectionAnim} className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Laporan hari ini</CardTitle></CardHeader>
            <div className="flex flex-wrap items-center gap-6 p-5 pt-4">
              <CircularProgress value={ALL.sent} total={ALL.members} label="Laporan terkirim (tepat + terlambat)"
                center={<span><strong className="s3-tnum block text-[30px] leading-tight">{ALL.sent}/{ALL.members}</strong><span className="text-[12px] text-[var(--s3-muted)]">Terkirim</span></span>} />
              <dl className="m-0 flex min-w-[150px] flex-1 flex-col gap-1 text-[14px]">
                {[
                  { k: "Tepat waktu", v: ALL.onTimeToday, cls: "" },
                  { k: "Terlambat", v: ALL.lateToday, cls: ALL.lateToday ? "text-[var(--s3-warn)]" : "" },
                  { k: "Belum lapor", v: ALL.missingToday, cls: ALL.missingToday ? "text-[var(--s3-bad)]" : "" },
                ].map((r) => (
                  <button key={r.k} type="button" onClick={() => open({ kind: "reports-today" })} className="s3-focus flex min-h-10 cursor-pointer items-center justify-between rounded-[10px] px-2 hover:bg-[var(--s3-nested)]">
                    <dt className="text-[var(--s3-muted)]">{r.k}</dt><dd className={cn("s3-tnum m-0 font-bold", r.cls)}>{r.v}</dd>
                  </button>
                ))}
              </dl>
            </div>
          </Card>
          <Card>
            <CardHeader><CardTitle>Komposisi output</CardTitle></CardHeader>
            <div className="p-5 pt-4">
              <DonutChart ariaLabel={`${ALL.outputs} output: ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`} data={slices} size={140}
                onSelect={(k) => open({ kind: "output", focus: k })}
                center={<span><strong className="s3-tnum block text-[28px] leading-tight">{ALL.outputs}</strong><span className="text-[12px] text-[var(--s3-muted)]">Output</span></span>} />
              <button type="button" onClick={() => open({ kind: "output", focus: "ide" })} className="s3-focus mt-2 flex min-h-10 w-full cursor-pointer items-center justify-between rounded-[10px] border-t border-[var(--s3-border)] px-2.5 pt-1 text-[13px] hover:bg-[var(--s3-nested)]">
                <span className="text-[var(--s3-muted)]">Ide baru (di luar total)</span><strong className="s3-tnum">{ALL.ideas}</strong>
              </button>
            </div>
          </Card>
        </motion.div>

        {/* 6. Perbandingan tim */}
        <motion.div {...sectionAnim} className="grid gap-4 md:grid-cols-2">
          {TEAM_SUMMARY.map((ts) => (
            <TeamCard key={ts.team.id} name={ts.team.name} discipline={ts.discipline} sent={ts.sent} members={ts.members}
              todayDone={ts.todayDone} todayTotal={ts.todayTotal} onOpen={() => open({ kind: "team", id: ts.team.id })} />
          ))}
        </motion.div>

        {/* 7. Kartu anggota */}
        <motion.div {...sectionAnim}>
          <Card>
            <CardHeader>
              <CardTitle>Anggota</CardTitle>
              <OptionSelect label="Saring anggota" value={team} onChange={setTeam}
                options={[{ value: "all", label: "Semua tim" }, ...TEAMS.map((x) => ({ value: x.id, label: x.name })), { value: "missing", label: "Belum lapor" }]} />
            </CardHeader>
            <div className="grid grid-cols-2 gap-3 p-5 pt-4 lg:grid-cols-3 xl:grid-cols-4">
              {members.map((s) => <MemberCard key={s.profile.id} s={s} onOpen={() => open({ kind: "member", id: s.profile.id })} />)}
            </div>
          </Card>
        </motion.div>

        {/* 8. Kalender + aktivitas */}
        <motion.div {...sectionAnim} className="flex flex-wrap items-stretch gap-4">
          <Card className="min-w-0 flex-[2] basis-[520px]">
            <CardHeader className="flex-wrap"><CardTitle>Kalender disiplin laporan</CardTitle><CalendarLegend /></CardHeader>
            <div className="p-5 pt-4">
              <ReportCalendar stats={STATS} onCell={(u, d) => open({ kind: "report", userId: u, date: d })} onDay={(d) => open({ kind: "day", date: d })} />
            </div>
          </Card>
          <Card className="min-w-0 flex-1 basis-[300px]">
            <CardHeader>
              <CardTitle>Aktivitas terbaru</CardTitle>
              <Button variant="link" size="sm" onClick={() => open({ kind: "activity" })}>Semua</Button>
            </CardHeader>
            <ol className="m-0 list-none px-5 pb-3 pt-2">
              {ACTIVITY.slice(0, 6).map((a, i) => {
                const m = MEMBERS.find((x) => x.id === a.user_id)!;
                return (
                  <li key={i} className="flex gap-3 border-b border-[var(--s3-border)] py-2.5 last:border-0">
                    <Avatar name={m.nickname} size={32} />
                    <span className="min-w-0 flex-1 text-[13px] leading-snug">
                      <strong>{m.nickname}</strong> {a.kind === "laporan" ? `mengirim laporan${a.meta === "Terlambat" ? " (terlambat)" : ""}` : a.kind === "acc" ? `mendapat ACC: ${a.title}` : `menyelesaikan ${a.title}`}
                      <span className="block text-[12px] text-[var(--s3-muted)]">{hhmm(a.at)} WIB</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </Card>
        </motion.div>
      </motion.main>
    </>
  );
}

/**
 * Prototipe Dashboard SPV v3 (DATA CONTOH). Tidak membaca atau menulis database.
 * Tema dipasang di <html data-spv3> agar isi portal (dialog, tooltip, dropdown) ikut bertema.
 */
export function Spv3Dashboard({ initialTheme = "light" }: { initialTheme?: "light" | "dark" }) {
  return (
    <DetailProvider>
      <AppShell role="super_admin" activeHref="/preview-dashboard/spv-v3" initialTheme={initialTheme}>
        <Overview />
        <DetailHost />
      </AppShell>
    </DetailProvider>
  );
}
