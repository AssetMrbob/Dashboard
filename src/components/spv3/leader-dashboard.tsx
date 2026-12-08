"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { MetricCard, MemberCard, InsightPanel } from "./cards";
import { CircularProgress } from "./circular-progress";
import { Sparkline } from "./sparkline";
import { SmoothAreaChart, DonutChart } from "./charts";
import { ReportCalendar, CalendarLegend } from "./report-calendar";
import { QuickPerformanceRow } from "./quick-performance";
import type { RingkasanPerforma } from "@/lib/ringkasan-performa";
import { OptionSelect } from "./filters";
import { DetailProvider, useDetail } from "./detail-context";
import { DetailHost } from "./detail-host";
import { SpvDataProvider, type SpvDataContextValue } from "./data-context";
import { AppShell } from "./app-shell";
import { PageHeader, PreviewIndicator } from "./page-header";
import { fadeUp, stagger } from "./motion";
import { dayLabel, hhmm, disciplineLabel } from "./stats";
import { ReportingSummaryBar } from "./reporting-summary-bar";
import type { LeaderDashboardData } from "@/lib/leader-types";
import type { MemberStat } from "./stats";

export interface LeaderDashboardProps {
  initialData: LeaderDashboardData;
  initialTheme?: "light" | "dark";
  quick?: RingkasanPerforma;
}

function LeaderDashboardInner({
  data,
  initialTheme = "light",
  quick,
}: {
  data: LeaderDashboardData;
  initialTheme?: "light" | "dark";
  quick?: RingkasanPerforma;
}) {
  const router = useRouter();
  const detail = useDetail();
  const reduce = useReducedMotion();
  const [filterStatus, setFilterStatus] = React.useState<"all" | "missing" | "low_disc">("all");

  const { team, summary, members, trend, outputSlices, pending, activity, insights, isFixture, fixtureTeamSlug } =
    data;

  // Filter anggota tim
  const filteredMembers = React.useMemo(() => {
    if (filterStatus === "missing") return members.filter((m) => !m.todayReport && !m.absentToday);
    if (filterStatus === "low_disc") return members.filter((m) => m.discipline < 80);
    return members;
  }, [members, filterStatus]);

  const sectionAnim = reduce ? {} : { variants: fadeUp };
  const switchFixtureTeam = (slug: "sosmed" | "marketing") => {
    const url = new URL(window.location.href);
    url.searchParams.set("mode", "fixture");
    url.searchParams.set("tim", slug);
    router.push(`${url.pathname}${url.search}`);
  };

  return (
    <AppShell
      dataFixture={isFixture}
      role="leader"
      teamSlug={team.slug}
      activeHref="/preview-dashboard/leader-v3"
      initialTheme={initialTheme}
      isPreview={true}
      banner={
        isFixture ? (
          <div className="border-b border-[var(--s3-border)] bg-[var(--s3-soft)] px-4 py-2 text-center text-[12px] font-medium text-[var(--s3-action-text)] flex items-center justify-center gap-3 flex-wrap">
            <span>
              <strong>MODE CONTOH LEADER TIM:</strong> Menampilkan antarmuka operasional khusus Tim {team.name}.
            </span>
            {isFixture && (
              <div className="inline-flex rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => switchFixtureTeam("sosmed")}
                  className={cn(
                    "rounded-md px-2.5 py-0.5 font-semibold transition-colors cursor-pointer",
                    fixtureTeamSlug === "sosmed"
                      ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]"
                      : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
                  )}
                >
                  Leader Sosmed
                </button>
                <button
                  type="button"
                  onClick={() => switchFixtureTeam("marketing")}
                  className={cn(
                    "rounded-md px-2.5 py-0.5 font-semibold transition-colors cursor-pointer",
                    fixtureTeamSlug === "marketing"
                      ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]"
                      : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
                  )}
                >
                  Leader Marketing
                </button>
              </div>
            )}
          </div>
        ) : null
      }
    >
      <motion.div initial="hidden" animate="show" variants={stagger} className="flex flex-col gap-4">
        {/* 1. Header Judul & Ringkasan Tim */}
        <motion.div {...sectionAnim}><PageHeader title="Dashboard" date={dayLabel(data.today, { weekday: "long", day: "numeric", month: "long" })} indicator={<PreviewIndicator>{isFixture ? "DATA CONTOH" : "DATA AKTUAL (LIVE)"}</PreviewIndicator>} /></motion.div>

        {/* 2. Ringkasan pelaporan hari ini, sama dengan SPV */}
        <ReportingSummaryBar
          time={data.nowTime} isPastDeadline={data.isPastDeadline}
          sent={summary.sent} members={summary.members}
          missing={summary.missingToday} pending={pending.length}
          onTime={summary.onTimeToday} late={summary.lateToday}
          onOpenReports={() => detail.open({ kind: "reports-today" })}
          onOpenPending={() => detail.open({ kind: "pending" })}
        />

        {/* 3. 5 Kartu Metrik Utama Tim */}
        <motion.section
          {...sectionAnim}
          aria-label="Metrik Utama Tim"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <MetricCard
            label="To-do hari ini"
            value={summary.todayDone}
            total={summary.todayTotal}
            onOpen={() => detail.open({ kind: "today" })}
            indicator={
              <CircularProgress
                value={summary.todayDone}
                total={summary.todayTotal}
                size={40}
                stroke={4}
                hint={false}
              />
            }
          />
          <MetricCard
            label="To-do periode"
            value={summary.periodDone}
            total={summary.periodTotal}
            onOpen={() => detail.open({ kind: "period" })}
            indicator={<Sparkline values={trend.slice(-10).map((d) => d.done)} />}
          />
          <MetricCard
            label="Disiplin laporan"
            value={summary.discipline}
            empty={!members.some((m) => m.expected > 0)}
            suffix="%"
            onOpen={() => detail.open({ kind: "discipline" })}
            indicator={
              <span className="rounded-lg bg-[var(--s3-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--s3-action-text)]">
                {disciplineLabel(summary.discipline)}
              </span>
            }
          />
          <MetricCard
            label="Output selesai"
            value={summary.outputs}
            onOpen={() => detail.open({ kind: "output" })}
            indicator={<span className="s3-tnum rounded-lg bg-[var(--s3-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--s3-action-text)]">{summary.approved} di-ACC</span>}
          />
        </motion.section>

        {/* 4. Insight dan tren produktivitas */}
        <motion.section {...sectionAnim} className="flex flex-wrap gap-4">
          <InsightPanel
            items={insights}
            onOpen={(id) => detail.open({ kind: "insight", id })}
          />

          <Card className="min-w-0 flex-[2] basis-[460px]">
            <CardHeader>
              <CardTitle>To-do selesai per hari</CardTitle>
              <Button variant="link" size="sm" onClick={() => detail.open({ kind: "period" })}>Rincian</Button>
            </CardHeader>
            <div className="px-3 pb-4 pt-2">
              <SmoothAreaChart
                ariaLabel={`To-do selesai ${trend.length} hari kerja`}
                data={trend as unknown as Record<string, string | number>[]}
                xKey="day"
                yKey="done"
                label="To-do selesai"
                height={200}
                xFormatter={(v) => dayLabel(String(v), { day: "numeric", month: "short" })}
                tooltipLabel={(v) => dayLabel(String(v))}
                onPointClick={(row) => detail.open({ kind: "day", date: String(row.day) })}
              />
            </div>
          </Card>
        </motion.section>

        {/* 5. Komposisi output + aktivitas (kartu Laporan hari ini digabung ke strip atas) */}
        <motion.section {...sectionAnim} className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Komposisi output</CardTitle></CardHeader>
            <div className="p-5 pt-4">
              <DonutChart
                data={outputSlices}
                size={140}
                ariaLabel="Komposisi Output Tim"
                center={
                  <span>
                    <strong className="s3-tnum block text-[28px] leading-tight">
                      {summary.outputs}
                    </strong>
                    <span className="text-[12px] text-[var(--s3-muted)]">Output</span>
                  </span>
                }
                onSelect={(key) => detail.open({ kind: "output", focus: key })}
              />
            </div>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Aktivitas terbaru</CardTitle>
              <Button variant="link" size="sm" onClick={() => detail.open({ kind: "activity" })}>Semua</Button>
            </CardHeader>
            <ol className="m-0 list-none px-5 pb-3 pt-2">
              {activity.length > 0 ? activity.slice(0, 4).map((act, idx) => {
                const member = members.find((m) => m.id === act.user_id);
                return (
                  <li key={idx} className="flex gap-3 border-b border-[var(--s3-border)] py-2.5 last:border-0">
                    <Avatar name={member?.nickname ?? "Anggota"} src={member?.avatar} size={32} />
                    <span className="min-w-0 flex-1 text-[13px] leading-snug">
                      <strong>{member?.nickname ?? "Anggota"}</strong> · {act.title}
                      {act.meta ? <span className="text-[var(--s3-muted)]"> · {act.meta}</span> : null}
                      <span className="block text-[12px] text-[var(--s3-muted)]">{hhmm(act.at)} WIB</span>
                    </span>
                  </li>
                );
              }) : <li className="py-4 text-center text-[13px] text-[var(--s3-muted)]">Belum ada aktivitas tercatat.</li>}
            </ol>
          </Card>
        </motion.section>

        {/* Ringkasan cepat Instagram, TikTok, Iklan: 3 card satu baris, di atas Anggota */}
        {quick ? (
          <motion.section {...sectionAnim}>
            <QuickPerformanceRow sosmed={quick.sosmed} iklan={quick.iklan} />
          </motion.section>
        ) : null}

        {/* 6. Kartu Kinerja Anggota Tim */}
        <motion.section {...sectionAnim}>
          <Card>
            <CardHeader>
              <CardTitle>Anggota Tim ({filteredMembers.length})</CardTitle>
              <OptionSelect
                label="Filter Status Anggota"
                value={filterStatus}
                onChange={(v) => setFilterStatus(v as "all" | "missing" | "low_disc")}
                options={[
                  { value: "all", label: `Semua Anggota (${members.length})` },
                  { value: "missing", label: `Belum Lapor (${summary.missingToday})` },
                  {
                    value: "low_disc",
                    label: `Disiplin < 80% (${members.filter((m) => m.discipline < 80).length})`,
                  },
                ]}
              />
            </CardHeader>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3 p-5 pt-4">
              {filteredMembers.map((m) => (
                <MemberCard
                  key={m.id}
                  s={m as unknown as MemberStat}
                  onOpen={() => detail.open({ kind: "member", id: m.id })}
                />
              ))}
              {filteredMembers.length === 0 && (
                <div className="col-span-full rounded-2xl border border-dashed border-[var(--s3-border)] p-8 text-center text-[13px] text-[var(--s3-muted)]">
                  Tidak ada anggota tim yang cocok dengan filter yang dipilih.
                </div>
              )}
            </div>
          </Card>
        </motion.section>

        {/* 7. Kalender disiplin laporan (pengganti timeline, permintaan 8 Des) */}
        <motion.section {...sectionAnim}>
          <Card>
            <CardHeader className="flex-wrap">
              <CardTitle>Kalender disiplin laporan</CardTitle>
              <CalendarLegend />
            </CardHeader>
            <div className="p-5 pt-4">
              <ReportCalendar
                stats={filteredMembers as unknown as MemberStat[]}
                onCell={(userId, date) => detail.open({ kind: "report", userId, date })}
                onDay={(date) => detail.open({ kind: "day", date })}
              />
            </div>
          </Card>
        </motion.section>


      </motion.div>

      {/* Host Modal Detail Analitis */}
      <DetailHost />
    </AppShell>
  );
}

export function LeaderDashboard({
  initialData,
  initialTheme = "light",
  quick,
}: LeaderDashboardProps) {
  // Bentuk adapter value untuk SpvDataProvider agar modal SPV yang sudah ada dapat dikonsumsi langsung
  const contextValue: SpvDataContextValue = React.useMemo(() => {
    return {
      isLive: !initialData.isFixture,
      today: initialData.today,
      nowTimeText: initialData.nowTime,
      isPastDeadline: initialData.isPastDeadline,
      period: initialData.period,
      workdays: initialData.workdays,
      elapsed: initialData.elapsed,
      closed: initialData.elapsed.filter((d) => d < initialData.today),
      teams: [initialData.team],
      members: initialData.members.map((m) => m.profile),
      stats: initialData.members as unknown as MemberStat[],
      summary: initialData.summary as unknown as typeof import("./stats").ALL,
      teamSummaries: [
        {
          team: initialData.team,
          stats: initialData.members as unknown as MemberStat[],
          ...initialData.summary,
        },
      ] as unknown as typeof import("./stats").TEAM_SUMMARY,
      trend: initialData.trend as unknown as typeof import("./stats").trend extends () => infer R
        ? R
        : never,
      outputSlices: initialData.outputSlices,
      pendingTodos: initialData.pending,
      rawTodos: initialData.rawTodos ?? [],
      rawReports: initialData.rawReports,
      absences: initialData.absences,
      activity: initialData.activity,
      insights: initialData.insights,
    };
  }, [initialData]);

  return (
    <SpvDataProvider value={contextValue}>
      <DetailProvider>
        <LeaderDashboardInner
          data={initialData}
          initialTheme={initialTheme}
          quick={quick}
        />
      </DetailProvider>
    </SpvDataProvider>
  );
}
