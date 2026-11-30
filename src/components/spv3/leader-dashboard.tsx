"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { MetricCard, MemberCard, InsightPanel } from "./cards";
import { CircularProgress } from "./circular-progress";
import { Sparkline } from "./sparkline";
import { SmoothAreaChart, DonutChart } from "./charts";
import { ReportingTimeline } from "./reporting-timeline";
import { OptionSelect } from "./filters";
import { DetailProvider, useDetail } from "./detail-context";
import { DetailHost } from "./detail-host";
import { SpvDataProvider, type SpvDataContextValue } from "./data-context";
import { AppShell } from "./app-shell";
import { fadeUp, stagger } from "./motion";
import { dayLabel, hhmm, disciplineLabel } from "./stats";
import type { LeaderDashboardData } from "@/lib/leader-types";
import type { MemberStat } from "./stats";

export interface LeaderDashboardProps {
  initialData: LeaderDashboardData;
  initialTheme?: "light" | "dark";
}

function LeaderDashboardInner({
  data,
  initialTheme = "light",
}: {
  data: LeaderDashboardData;
  initialTheme?: "light" | "dark";
}) {
  const router = useRouter();
  const detail = useDetail();
  const reduce = useReducedMotion();
  const [filterStatus, setFilterStatus] = React.useState<"all" | "missing" | "low_disc">("all");

  const { team, summary, members, trend, outputSlices, pending, activity, insights, isFixture, fixtureTeamSlug } =
    data;

  // Filter anggota tim
  const filteredMembers = React.useMemo(() => {
    if (filterStatus === "missing") return members.filter((m) => !m.todayReport);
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

  const periodLabel = data.period
    ? `Periode ${dayLabel(data.period.start_date, { day: "numeric", month: "short" })} – ${dayLabel(
        data.period.end_date,
        { day: "numeric", month: "short" }
      )} · Hari ke-${data.elapsed.length} dari ${data.workdays.length} hari kerja`
    : `Bulan Berjalan`;

  return (
    <AppShell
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
        <motion.header {...sectionAnim} className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--s3-soft)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--s3-action-text)]">
                <Users className="size-3" /> Tim {team.name}
              </span>
              <span className="text-[12px] text-[var(--s3-muted)]">
                {isFixture ? "Data Contoh Terisolasi" : "Data Aktual"}
              </span>
            </div>
            <h1 className="m-0 mt-1 text-[24px] md:text-[26px] font-bold tracking-[-0.02em] text-[var(--s3-text)]">
              Dashboard Operasional Tim {team.name}
            </h1>
            <p className="m-0 mt-0.5 text-[13px] text-[var(--s3-muted)]">{periodLabel}</p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--s3-nested)] px-3 py-1 text-[12px] font-semibold text-[var(--s3-muted)]">
              {data.nowTime}
            </span>
          </div>
        </motion.header>

        {/* 2. Ringkasan Pelaporan Hari Ini (Hero Card) */}
        <motion.section {...sectionAnim}>
          <div className="s3-surface flex flex-wrap items-center justify-between gap-4 rounded-[20px] p-4 md:p-5">
            <div className="flex items-center gap-4">
              <div
                className="cursor-pointer"
                onClick={() => detail.open({ kind: "reports-today" })}
                title="Buka rincian pelaporan hari ini"
              >
                <CircularProgress
                  value={summary.sent}
                  total={summary.members}
                  size={58}
                  stroke={6}
                  hint={false}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-bold text-[var(--s3-text)]">Pelaporan Hari Ini</h2>
                  <span className="text-[12px] text-[var(--s3-muted)]">Batas 16:30 WIB</span>
                </div>
                <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                  {summary.sent} dari {summary.members} anggota telah mengirim laporan harian.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => detail.open({ kind: "reports-today" })}
                className="s3-focus flex items-center gap-2 rounded-xl bg-[var(--s3-nested)] px-3 py-1.5 text-[12px] font-medium transition-colors hover:bg-[var(--s3-soft)] cursor-pointer"
              >
                <span className="size-2 rounded-full bg-[var(--s3-ok)]" />
                <span className="text-[var(--s3-text)] font-semibold">{summary.onTimeToday}</span>
                <span className="text-[var(--s3-muted)]">Tepat Waktu</span>
              </button>
              <button
                type="button"
                onClick={() => detail.open({ kind: "reports-today" })}
                className="s3-focus flex items-center gap-2 rounded-xl bg-[var(--s3-nested)] px-3 py-1.5 text-[12px] font-medium transition-colors hover:bg-[var(--s3-soft)] cursor-pointer"
              >
                <span className="size-2 rounded-full bg-[var(--s3-warn)]" />
                <span className="text-[var(--s3-text)] font-semibold">{summary.lateToday}</span>
                <span className="text-[var(--s3-muted)]">Terlambat</span>
              </button>
              <button
                type="button"
                onClick={() => detail.open({ kind: "reports-today" })}
                className="s3-focus flex items-center gap-2 rounded-xl bg-[var(--s3-nested)] px-3 py-1.5 text-[12px] font-medium transition-colors hover:bg-[var(--s3-soft)] cursor-pointer"
              >
                <span className="size-2 rounded-full bg-[var(--s3-bad)]" />
                <span className="text-[var(--s3-text)] font-semibold">{summary.missingToday}</span>
                <span className="text-[var(--s3-muted)]">Belum Lapor</span>
              </button>
            </div>
          </div>
        </motion.section>

        {/* 3. 5 Kartu Metrik Utama Tim */}
        <motion.section
          {...sectionAnim}
          aria-label="Metrik Utama Tim"
          className="grid grid-cols-2 gap-3 lg:grid-cols-5"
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
            label="Disiplin tim"
            value={summary.discipline}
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
            indicator={
              <CircularProgress
                value={summary.approved}
                total={summary.outputs}
                size={40}
                stroke={4}
                hint={false}
              />
            }
          />
          <MetricCard
            label="Menunggu ACC"
            value={pending.length}
            onOpen={() => detail.open({ kind: "pending" })}
            compactOnMobile={true}
            indicator={
              pending.length > 0 ? (
                <span className="block size-2.5 rounded-full bg-[var(--s3-warn-fill)]" />
              ) : undefined
            }
          />
        </motion.section>

        {/* 4. Wawasan Operasional Tim (Deterministik) & Tren Produktivitas */}
        <motion.section {...sectionAnim} className="flex flex-wrap gap-4">
          <InsightPanel
            items={insights}
            onOpen={(id) => detail.open({ kind: "insight", id })}
          />

          <Card className="min-w-0 flex-[2] basis-[460px]">
            <CardHeader className="flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-[15px] font-bold">
                  Ritme Produktivitas Tim {team.name}
                </CardTitle>
                <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                  To-do tuntas per hari kerja sepanjang periode berjalan
                </p>
              </div>
              <span className="rounded-full bg-[var(--s3-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--s3-action-text)]">
                {trend.length} Hari Kerja
              </span>
            </CardHeader>
            <div className="px-3 pb-4 pt-2">
              <SmoothAreaChart
                ariaLabel={`To-do selesai ${trend.length} hari kerja`}
                data={trend as unknown as Record<string, string | number>[]}
                xKey="day"
                yKey="done"
                label="To-do selesai"
                height={230}
                xFormatter={(v) => dayLabel(String(v), { day: "numeric", month: "short" })}
                tooltipLabel={(v) => dayLabel(String(v))}
                onPointClick={(row) => detail.open({ kind: "day", date: String(row.day) })}
              />
            </div>
          </Card>
        </motion.section>

        {/* 5. Komposisi Output Tim */}
        <motion.section {...sectionAnim} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="s3-surface flex flex-col rounded-[20px] p-5">
            <CardHeader className="p-0 pb-3">
              <CardTitle className="text-[15px] font-bold text-[var(--s3-text)]">
                Status Output & Persetujuan
              </CardTitle>
              <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                Komposisi to-do output tim {team.name} pada periode berjalan
              </p>
            </CardHeader>
            <div className="flex flex-1 items-center justify-center py-2">
              <DonutChart
                data={outputSlices}
                size={170}
                ariaLabel="Komposisi Output Tim"
                center={
                  <span>
                    <strong className="s3-tnum block text-[26px] leading-tight">
                      {summary.outputs}
                    </strong>
                    <span className="text-[11px] text-[var(--s3-muted)]">Output</span>
                  </span>
                }
                onSelect={(key) => detail.open({ kind: "output", focus: key })}
              />
            </div>
          </Card>

          {/* Aktivitas Terkini Tim */}
          <Card className="s3-surface rounded-[20px] p-5 flex flex-col justify-between">
            <CardHeader className="p-0 pb-3">
              <CardTitle className="text-[15px] font-bold text-[var(--s3-text)]">
                Aktivitas Terkini Tim {team.name}
              </CardTitle>
              <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                Catatan to-do selesai dan laporan yang baru dikirimkan anggota tim
              </p>
            </CardHeader>
            <div className="divide-y divide-[var(--s3-border)] flex-1 overflow-auto max-h-[220px]">
              {activity.slice(0, 6).map((act, idx) => {
                const member = members.find((m) => m.id === act.user_id);
                return (
                  <div key={idx} className="flex items-center justify-between py-2 text-[12.5px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "size-2 rounded-full shrink-0",
                          act.kind === "laporan"
                            ? "bg-[var(--s3-ok)]"
                            : act.kind === "acc"
                            ? "bg-[var(--s3-action)]"
                            : "bg-[var(--s3-brand)]"
                        )}
                      />
                      <strong className="font-semibold text-[var(--s3-text)] shrink-0">
                        {member?.nickname ?? "Anggota"}:
                      </strong>
                      <span className="truncate text-[var(--s3-muted)]">{act.title}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-[var(--s3-muted)]">
                      <span>{act.meta}</span>
                      <span>•</span>
                      <span>{hhmm(act.at)} WIB</span>
                    </div>
                  </div>
                );
              })}
              {activity.length === 0 && (
                <div className="py-6 text-center text-[12px] text-[var(--s3-muted)]">
                  Belum ada aktivitas tercatat pada hari ini.
                </div>
              )}
            </div>
          </Card>
        </motion.section>

        {/* 6. Kartu Kinerja Anggota Tim */}
        <motion.section {...sectionAnim} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div>
              <h3 className="m-0 text-[16px] font-bold text-[var(--s3-text)]">
                Kinerja Anggota Tim ({filteredMembers.length})
              </h3>
              <p className="m-0 mt-0.5 text-[12px] text-[var(--s3-muted)]">
                Pantau progres tugas harian dan skor disiplin seluruh personel
              </p>
            </div>

            <div className="flex items-center gap-2">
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
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
        </motion.section>

        {/* 7. Matriks Kalender Kedisiplinan Tim */}
        <motion.section {...sectionAnim}>
          <Card className="s3-surface rounded-[20px] p-4 md:p-5">
            <CardHeader className="p-0 pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-[15px] font-bold text-[var(--s3-text)]">
                    Timeline Kedisiplinan Laporan Tim {team.name}
                  </CardTitle>
                  <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                    Riwayat jam kirim dan kepatuhan pelaporan per tanggal kerja
                  </p>
                </div>
              </div>
            </CardHeader>
            <div className="p-1 pt-2">
              <ReportingTimeline
                userIds={filteredMembers.map((m) => m.id)}
                onSelectReport={(userId, date) => detail.open({ kind: "report", userId, date })}
                onSelectDate={(date) => detail.open({ kind: "day", date })}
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
      rawTodos: [],
      rawReports: [],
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
        />
      </DetailProvider>
    </SpvDataProvider>
  );
}
