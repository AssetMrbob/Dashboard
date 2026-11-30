"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  BadgeCheck,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  Ellipsis,
  FileText,
  Flag,
  House,
  ListTodo,
  Moon,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { SpvDashboardData, SpvMemberStat } from "@/lib/spv-live-types";
import { SpvDataProvider } from "./data-context";
import { CircularProgress } from "./circular-progress";
import { Sparkline } from "./sparkline";
import { SmoothAreaChart, DonutChart } from "./charts";
import { MetricCard, MemberCard, TeamCard, InsightPanel } from "./cards";
import { ReportCalendar, CalendarLegend } from "./report-calendar";
import { ReportingTimeline } from "./reporting-timeline";
import { DisciplineComparison } from "./discipline-comparison";
import { OptionSelect } from "./filters";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { DetailProvider, useDetail } from "./detail-context";
import { DetailHost } from "./detail-host";
import { fadeUp, stagger } from "./motion";
import { dayLabel, hhmm, disciplineLabel } from "./stats";

/* Navigasi Rail Desktop */
const NAV_MAIN = [
  { href: "/", label: "Dashboard Tim", icon: House },
  { href: "/todo", label: "To-do", icon: ListTodo },
  { href: "/laporan", label: "Laporan Tim", icon: Send },
  { href: "/target-kpi", label: "Target KPI", icon: Target },
  { href: "/kalender", label: "Kalender Konten", icon: CalendarDays },
  { href: "/qc", label: "Quality Control", icon: ShieldCheck },
  { href: "/performa-clean", label: "Performa Sosmed", icon: ChartNoAxesCombined },
  { href: "/anggota", label: "Anggota", icon: Users },
  { href: "/scorecard", label: "KPI Scorecard", icon: BadgeCheck },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
];

const NAV_MORE = [
  { href: "/target-mingguan", label: "Target Mingguan", icon: Flag },
  { href: "/request", label: "Request Marketing", icon: ClipboardList },
  { href: "/naskah", label: "Buat Naskah", icon: FileText },
  { href: "/validasi", label: "Validasi KPI", icon: BadgeCheck },
  { href: "/panduan", label: "Panduan KPI", icon: BookOpen },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

function Rail({ dark, onTheme, onNav }: { dark: boolean; onTheme: () => void; onNav: (label: string) => void }) {
  const item =
    "s3-focus grid size-11 shrink-0 place-items-center rounded-[14px] transition-colors duration-150 cursor-pointer";
  return (
    <nav
      aria-label="Menu utama"
      className="s3-surface z-20 hidden shrink-0 gap-1 p-2 md:sticky md:top-4 md:flex md:flex-col md:self-start"
    >
      {NAV_MAIN.map((n, i) => (
        <Tooltip key={n.href}>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={n.label}
              aria-current={i === 0 ? "page" : undefined}
              onClick={() => i && onNav(n.label)}
              className={cn(
                item,
                i === 0
                  ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]"
                  : "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]"
              )}
            >
              <n.icon className="size-5" strokeWidth={1.8} aria-hidden />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">{n.label}</TooltipContent>
        </Tooltip>
      ))}
      <Popover>
        <PopoverTrigger
          className={cn(item, "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]")}
          aria-label="Menu lainnya"
        >
          <Ellipsis className="size-5" aria-hidden />
        </PopoverTrigger>
        <PopoverContent side="right" className="w-[220px]">
          {NAV_MORE.map((n) => (
            <button
              key={n.href}
              type="button"
              onClick={() => onNav(n.label)}
              className="s3-focus flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-medium hover:bg-[var(--s3-nested)]"
            >
              <n.icon className="size-4 text-[var(--s3-muted)]" aria-hidden />
              {n.label}
            </button>
          ))}
        </PopoverContent>
      </Popover>
      <span className="md:mt-auto" />
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onTheme}
            aria-label={dark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
            className={cn(item, "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]")}
          >
            {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{dark ? "Mode terang" : "Mode gelap"}</TooltipContent>
      </Tooltip>
    </nav>
  );
}

function LiveOverview({
  data,
  dark,
  onTheme,
}: {
  data: SpvDashboardData;
  dark: boolean;
  onTheme: () => void;
}) {
  const { open } = useDetail();
  const reduce = useReducedMotion();
  const [notice, setNotice] = React.useState<string | null>(null);
  const [team, setTeam] = React.useState<string>("all");

  // Filter anggota berdasarkan filter tim atau status belum lapor
  const filteredStats = React.useMemo(() => {
    if (team === "all") return data.stats;
    if (team === "missing") return data.stats.filter((s) => !s.todayReport);
    return data.stats.filter((s) => s.teamId === team || s.teamSlug === team);
  }, [data.stats, team]);

  // Hitung ulang ringkasan ketika filter berubah
  const activeSummary = React.useMemo(() => {
    if (team === "all") return data.summary;
    const stats = filteredStats;
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
    return {
      members: stats.length,
      sent: stats.filter((s) => s.todayReport).length,
      onTimeToday: stats.filter((s) => s.todayReport?.on_time).length,
      lateToday: stats.filter((s) => s.todayReport && !s.todayReport.on_time).length,
      missingToday: stats.filter((s) => !s.todayReport).length,
      todayDone: sum(stats.map((s) => s.todayDone)),
      todayTotal: sum(stats.map((s) => s.todayTotal)),
      periodDone: sum(stats.map((s) => s.periodDone)),
      periodTotal: sum(stats.map((s) => s.periodTotal)),
      outputs: sum(stats.map((s) => s.outputs)),
      approved: sum(stats.map((s) => s.approved)),
      ideas: sum(stats.map((s) => s.ideas)),
      discipline: avg(stats.map((s) => s.discipline)),
    };
  }, [data.summary, filteredStats, team]);

  // Data bar comparison disiplin per anggota
  const comparisonItems = React.useMemo(() => {
    return filteredStats.map((s) => ({
      id: s.id,
      name: s.nickname,
      value: s.discipline,
      sub: s.teamName,
    }));
  }, [filteredStats]);

  const benchmarkDiscipline = activeSummary.discipline || 85;

  const sectionAnim = reduce ? {} : { variants: fadeUp };

  const periodLabel = data.period
    ? `Periode ${dayLabel(data.period.start_date, { day: "numeric", month: "short" })} – ${dayLabel(
        data.period.end_date,
        { day: "numeric", month: "short", year: "numeric" }
      )}`
    : `Bulan Berjalan`;

  return (
    <div className="mx-auto flex max-w-[1360px] gap-4 max-md:flex-col">
      <Rail dark={dark} onTheme={onTheme} onNav={(l) => setNotice(l)} />
      <motion.main initial="hidden" animate="show" variants={stagger} className="flex min-w-0 flex-1 flex-col gap-4">
        {/* 1. Header Judul & Status Live */}
        <motion.header {...sectionAnim} className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <h1 className="m-0 text-[26px] font-bold tracking-[-0.02em]">Creative Marketing SPV Dashboard</h1>
            <p className="m-0 mt-0.5 text-[13px] text-[var(--s3-muted)]">
              {dayLabel(data.today, { weekday: "long", day: "numeric", month: "long" })} · {periodLabel} (Hari kerja ke-
              {data.elapsed.length} dari {data.workdays.length})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--s3-soft)] px-3 py-1.5 text-[12px] font-bold text-[var(--s3-action)]">
              DATA AKTUAL (LIVE)
            </span>
          </div>
        </motion.header>

        {notice ? (
          <div role="status" className="s3-surface flex items-center justify-between gap-3 px-4 py-3 text-[14px]">
            <span>
              Halaman <strong>{notice}</strong> dapat diakses melalui menu navigasi resmi aplikasi.
            </span>
            <Button variant="ghost" size="sm" onClick={() => setNotice(null)}>
              Tutup
            </Button>
          </div>
        ) : null}

        {/* 2. Hero Ringkasan Laporan Hari Ini */}
        <motion.section
          {...sectionAnim}
          aria-label="Ringkasan laporan hari ini"
          className="s3-surface flex flex-wrap items-center gap-x-7 gap-y-3 px-5 py-3.5"
        >
          <div className="flex flex-1 basis-[220px] items-center gap-2.5">
            <span
              aria-hidden
              className={cn(
                "size-2.5 rounded-full",
                data.isPastDeadline ? "bg-[var(--s3-warn-fill)]" : "bg-[var(--s3-action)]"
              )}
            />
            <span>
              <strong className="text-[15px]">{data.nowTimeText}</strong>{" "}
              <span className="text-[13px] text-[var(--s3-muted)]">
                · {data.isPastDeadline ? "lewat batas 16:30" : "batas kirim 16:30"}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => open({ kind: "reports-today" })}
            className="s3-focus cursor-pointer rounded-lg text-left"
          >
            <strong className="s3-tnum text-[22px]">
              {activeSummary.sent}/{activeSummary.members}
            </strong>{" "}
            <span className="text-[13px] text-[var(--s3-muted)]">lapor</span>
          </button>
          <button
            type="button"
            onClick={() => open({ kind: "reports-today" })}
            className="s3-focus cursor-pointer rounded-lg text-left"
          >
            <strong className="s3-tnum text-[22px] text-[var(--s3-bad)]">{activeSummary.missingToday}</strong>{" "}
            <span className="text-[13px] text-[var(--s3-muted)]">belum</span>
          </button>
          <Button size="pill" onClick={() => open({ kind: "pending" })}>
            {data.pendingTodos.length} menunggu ACC
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <OptionSelect
              label="Saring tim"
              value={team}
              onChange={setTeam}
              options={[
                { value: "all", label: "Semua tim" },
                ...data.teams.map((x) => ({ value: x.id, label: x.name })),
                { value: "missing", label: "Belum lapor hari ini" },
              ]}
            />
            {team !== "all" ? (
              <Button variant="ghost" size="sm" onClick={() => setTeam("all")}>
                Reset
              </Button>
            ) : null}
            {data.isLive ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="inline-flex cursor-not-allowed items-center rounded-full bg-[var(--s3-soft)] px-3 py-1.5 text-[12px] font-bold text-[var(--s3-muted)]"
                    aria-disabled="true"
                  >
                    Lapor Tim
                  </span>
                </TooltipTrigger>
                <TooltipContent>Mode pratinjau read-only · Laporan diisi melalui menu Laporan resmi</TooltipContent>
              </Tooltip>
            ) : (
              <Button
                size="pill"
                variant="primary"
                onClick={() => {
                  window.location.href = "/laporan";
                }}
              >
                Lapor Tim
              </Button>
            )}
          </div>
        </motion.section>

        {/* 3. Lima Kartu Metrik Utama */}
        <motion.div {...sectionAnim} className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <MetricCard
            label="To-do hari ini"
            value={activeSummary.todayDone}
            total={activeSummary.todayTotal}
            onOpen={() => open({ kind: "today" })}
            indicator={
              <CircularProgress
                value={activeSummary.todayDone}
                total={activeSummary.todayTotal}
                size={40}
                stroke={4}
                hint={false}
              />
            }
          />
          <MetricCard
            label="To-do periode"
            value={activeSummary.periodDone}
            total={activeSummary.periodTotal}
            onOpen={() => open({ kind: "period" })}
            indicator={<Sparkline values={data.trend.slice(-10).map((d) => d.done)} />}
          />
          <MetricCard
            label="Disiplin laporan"
            value={activeSummary.discipline}
            suffix="%"
            onOpen={() => open({ kind: "discipline" })}
            indicator={
              <span className="rounded-lg bg-[var(--s3-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--s3-action)]">
                {disciplineLabel(activeSummary.discipline)}
              </span>
            }
          />
          <MetricCard
            label="Output selesai"
            value={activeSummary.outputs}
            onOpen={() => open({ kind: "output" })}
            indicator={
              <CircularProgress
                value={activeSummary.approved}
                total={activeSummary.outputs}
                size={40}
                stroke={4}
                hint={false}
              />
            }
          />
          <MetricCard
            label="Menunggu ACC"
            value={data.pendingTodos.length}
            onOpen={() => open({ kind: "pending" })}
            compactOnMobile={true}
            indicator={
              data.pendingTodos.length ? (
                <span className="block size-2.5 rounded-full bg-[var(--s3-warn-fill)]" />
              ) : undefined
            }
          />
        </motion.div>

        {/* 4. Insight Panel + Grafik Tren Harian */}
        <motion.div {...sectionAnim} className="flex flex-wrap gap-4">
          <InsightPanel items={data.insights} onOpen={(id) => open({ kind: "insight", id })} />
          <Card className="min-w-0 flex-[2] basis-[460px]">
            <CardHeader>
              <CardTitle>To-do selesai per hari</CardTitle>
              <Button variant="link" size="sm" onClick={() => open({ kind: "period" })}>
                Rincian
              </Button>
            </CardHeader>
            <div className="px-3 pb-4 pt-2">
              <SmoothAreaChart
                ariaLabel={`To-do selesai ${data.trend.length} hari kerja`}
                data={data.trend as unknown as Record<string, string | number>[]}
                xKey="day"
                yKey="done"
                label="To-do selesai"
                height={230}
                xFormatter={(v) => dayLabel(String(v), { day: "numeric", month: "short" })}
                tooltipLabel={(v) => dayLabel(String(v))}
                onPointClick={(row) => open({ kind: "day", date: String(row.day) })}
              />
            </div>
          </Card>
        </motion.div>

        {/* 5. Cincin Laporan Hari Ini + Komposisi Output */}
        <motion.div {...sectionAnim} className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Laporan hari ini</CardTitle>
            </CardHeader>
            <div className="flex flex-wrap items-center gap-6 p-5 pt-4">
              <CircularProgress
                value={activeSummary.sent}
                total={activeSummary.members}
                label="Laporan terkirim (tepat + terlambat)"
                center={
                  <span>
                    <strong className="s3-tnum block text-[30px] leading-tight">
                      {activeSummary.sent}/{activeSummary.members}
                    </strong>
                    <span className="text-[12px] text-[var(--s3-muted)]">Terkirim</span>
                  </span>
                }
              />
              <dl className="m-0 flex min-w-[150px] flex-1 flex-col gap-1 text-[14px]">
                {[
                  { k: "Tepat waktu", v: activeSummary.onTimeToday, cls: "" },
                  {
                    k: "Terlambat",
                    v: activeSummary.lateToday,
                    cls: activeSummary.lateToday ? "text-[var(--s3-warn)]" : "",
                  },
                  {
                    k: "Belum lapor",
                    v: activeSummary.missingToday,
                    cls: activeSummary.missingToday ? "text-[var(--s3-bad)]" : "",
                  },
                ].map((r) => (
                  <button
                    key={r.k}
                    type="button"
                    onClick={() => open({ kind: "reports-today" })}
                    className="s3-focus flex min-h-10 cursor-pointer items-center justify-between rounded-[10px] px-2 hover:bg-[var(--s3-nested)]"
                  >
                    <dt className="text-[var(--s3-muted)]">{r.k}</dt>
                    <dd className={cn("s3-tnum m-0 font-bold", r.cls)}>{r.v}</dd>
                  </button>
                ))}
              </dl>
            </div>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Komposisi output</CardTitle>
            </CardHeader>
            <div className="p-5 pt-4">
              <DonutChart
                ariaLabel={`${activeSummary.outputs} output`}
                data={data.outputSlices}
                size={140}
                onSelect={(k) => open({ kind: "output", focus: k })}
                center={
                  <span>
                    <strong className="s3-tnum block text-[28px] leading-tight">{activeSummary.outputs}</strong>
                    <span className="text-[12px] text-[var(--s3-muted)]">Output</span>
                  </span>
                }
              />
              <button
                type="button"
                onClick={() => open({ kind: "output", focus: "ide" })}
                className="s3-focus mt-2 flex min-h-10 w-full cursor-pointer items-center justify-between rounded-[10px] border-t border-[var(--s3-border)] px-2.5 pt-1 text-[13px] hover:bg-[var(--s3-nested)]"
              >
                <span className="text-[var(--s3-muted)]">Ide baru (di luar total)</span>
                <strong className="s3-tnum">{activeSummary.ideas}</strong>
              </button>
            </div>
          </Card>
        </motion.div>

        {/* 6. Perbandingan Tim */}
        <motion.div {...sectionAnim} className="grid gap-4 md:grid-cols-2">
          {data.teamSummaries.map((ts) => (
            <TeamCard
              key={ts.team.id}
              name={ts.team.name}
              discipline={ts.summary.discipline}
              sent={ts.summary.sent}
              members={ts.summary.members}
              todayDone={ts.summary.todayDone}
              todayTotal={ts.summary.todayTotal}
              onOpen={() => open({ kind: "team", id: ts.team.id })}
            />
          ))}
        </motion.div>

        {/* 7. Kartu Anggota */}
        <motion.div {...sectionAnim}>
          <Card>
            <CardHeader>
              <CardTitle>Anggota ({filteredStats.length})</CardTitle>
              <OptionSelect
                label="Saring anggota"
                value={team}
                onChange={setTeam}
                options={[
                  { value: "all", label: "Semua tim" },
                  ...data.teams.map((x) => ({ value: x.id, label: x.name })),
                  { value: "missing", label: "Belum lapor" },
                ]}
              />
            </CardHeader>
            <div className="grid grid-cols-2 gap-3 p-5 pt-4 lg:grid-cols-3 xl:grid-cols-4">
              {filteredStats.map((s) => (
                <MemberCard
                  key={s.id}
                  s={s as unknown as import("./stats").MemberStat}
                  onOpen={() => open({ kind: "member", id: s.id })}
                />
              ))}
            </div>
          </Card>
        </motion.div>

        {/* 8. Disiplin vs Benchmark Tim */}
        <motion.div {...sectionAnim}>
          <DisciplineComparison
            items={comparisonItems}
            benchmark={benchmarkDiscipline}
            onSelectMember={(id) => open({ kind: "member", id })}
          />
        </motion.div>

        {/* 9. Timeline Matriks Pelaporan Anggota */}
        <motion.div {...sectionAnim}>
          <Card>
            <CardHeader>
              <CardTitle>Timeline Kedisiplinan Laporan (Periode Berjalan)</CardTitle>
            </CardHeader>
            <div className="p-5 pt-3">
              <ReportingTimeline
                userIds={filteredStats.map((s) => s.id)}
                onSelectReport={(userId, date) => open({ kind: "report", userId, date })}
                onSelectDate={(date) => open({ kind: "day", date })}
              />
            </div>
          </Card>
        </motion.div>

        {/* 10. Kalender + Aktivitas Terbaru */}
        <motion.div {...sectionAnim} className="flex flex-wrap items-stretch gap-4">
          <Card className="min-w-0 flex-[2] basis-[520px]">
            <CardHeader className="flex-wrap">
              <CardTitle>Kalender disiplin laporan</CardTitle>
              <CalendarLegend />
            </CardHeader>
            <div className="p-5 pt-4">
              <ReportCalendar
                stats={filteredStats as unknown as import("./stats").MemberStat[]}
                onCell={(u, d) => open({ kind: "report", userId: u, date: d })}
                onDay={(d) => open({ kind: "day", date: d })}
              />
            </div>
          </Card>
          <Card className="min-w-0 flex-1 basis-[300px]">
            <CardHeader>
              <CardTitle>Aktivitas terbaru</CardTitle>
              <Button variant="link" size="sm" onClick={() => open({ kind: "activity" })}>
                Semua
              </Button>
            </CardHeader>
            <ol className="m-0 list-none px-5 pb-3 pt-2">
              {data.activity.length > 0 ? (
                data.activity.slice(0, 6).map((a, i) => {
                  const m = data.members.find((x) => x.id === a.user_id);
                  const name = m?.nickname ?? "Anggota";
                  return (
                    <li key={i} className="flex gap-3 border-b border-[var(--s3-border)] py-2.5 last:border-0">
                      <Avatar name={name} size={32} />
                      <span className="min-w-0 flex-1 text-[13px] leading-snug">
                        <strong>{name}</strong>{" "}
                        {a.kind === "laporan"
                          ? `mengirim laporan${a.meta === "Terlambat" ? " (terlambat)" : ""}`
                          : a.kind === "acc"
                          ? `mendapat ACC: ${a.title}`
                          : `menyelesaikan ${a.title}`}
                        <span className="block text-[12px] text-[var(--s3-muted)]">{hhmm(a.at)} WIB</span>
                      </span>
                    </li>
                  );
                })
              ) : (
                <li className="py-4 text-center text-[13px] text-[var(--s3-muted)]">Belum ada aktivitas tercatat.</li>
              )}
            </ol>
          </Card>
        </motion.div>
      </motion.main>
      <MobileBottomNav onNav={(l) => setNotice(l)} />
    </div>
  );
}

export function Spv3LiveDashboard({
  data,
  initialTheme = "light",
}: {
  data: SpvDashboardData;
  initialTheme?: "light" | "dark";
}) {
  const [dark, setDark] = React.useState(initialTheme === "dark");

  React.useEffect(() => {
    const el = document.documentElement;
    el.dataset.spv3 = dark ? "dark" : "light";
    return () => {
      delete el.dataset.spv3;
    };
  }, [dark]);

  return (
    <TooltipProvider delayDuration={120}>
      <DetailProvider>
        <SpvDataProvider
          value={{
            isLive: true,
            today: data.today,
            nowTimeText: data.nowTimeText,
            isPastDeadline: data.isPastDeadline,
            period: data.period,
            workdays: data.workdays,
            elapsed: data.elapsed,
            closed: data.closed,
            teams: data.teams,
            members: data.members,
            stats: data.stats as unknown as import("./stats").MemberStat[],
            summary: data.summary,
            teamSummaries: data.teamSummaries as unknown as import("./data-context").SpvTeamSummaryItem[],
            trend: data.trend,
            outputSlices: data.outputSlices,
            pendingTodos: data.pendingTodos,
            rawTodos: data.rawTodos,
            rawReports: data.rawReports,
            activity: data.activity as unknown as import("./data-context").SpvActivityItem[],
            insights: data.insights,
          }}
        >
          <div
            data-spv3={dark ? "dark" : "light"}
            className="min-h-dvh bg-[var(--s3-canvas)] p-3 font-sans text-[var(--s3-text)] transition-colors duration-200 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-4 md:p-4 [padding-left:max(0.75rem,env(safe-area-inset-left))] [padding-right:max(0.75rem,env(safe-area-inset-right))]"
          >
            <LiveOverview data={data} dark={dark} onTheme={() => setDark((d) => !d)} />
            <DetailHost />
          </div>
        </SpvDataProvider>
      </DetailProvider>
    </TooltipProvider>
  );
}
