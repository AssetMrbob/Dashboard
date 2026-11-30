"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  ListTodo,
  Send,
  Sparkles,
  Target,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Avatar } from "@/components/ui/avatar";
import { AppShell } from "./app-shell";
import { MetricCard } from "./cards";
import { CircularProgress } from "./circular-progress";
import { CountUp } from "./count-up";
import { fadeUp, stagger } from "./motion";
import { dayLabel, hhmm, disciplineLabel } from "./stats";
import type { StaffDashboardData, StaffKpiProgress } from "@/lib/staff-types";
import { grade } from "@/lib/skor";

export interface StaffDashboardProps {
  initialData: StaffDashboardData;
  initialTheme?: "light" | "dark";
}

export function StaffDashboard({
  initialData,
  initialTheme = "light",
}: StaffDashboardProps) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [data, setData] = React.useState<StaffDashboardData>(initialData);

  // Perbarui state jika initialData berubah
  React.useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const {
    profile,
    team,
    period,
    today,
    nowTime,
    isPastDeadline,
    todayReport,
    summary,
    todayTodos,
    upcomingDeadlines,
    pendingOutputs,
    kpiProgress,
    days,
    workdays,
    elapsed,
    insights,
    isFixture,
    fixtureMemberId,
  } = data;

  const sectionAnim = reduce ? {} : { variants: fadeUp };
  const switchFixtureMember = (memberId: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("mode", "fixture");
    url.searchParams.set("u", memberId);
    router.push(`${url.pathname}${url.search}`);
  };

  // Hitung grade resmi skor KPI
  const kpiGrade = summary.overallKpiScore !== null ? grade(summary.overallKpiScore) : null;

  const periodLabel = period
    ? `Periode ${dayLabel(period.start_date, { day: "numeric", month: "short" })} – ${dayLabel(
        period.end_date,
        { day: "numeric", month: "short" }
      )} · Hari ke-${elapsed.length} dari ${workdays.length} hari kerja`
    : `Bulan Berjalan`;

  // Sapaan berdasarkan jam WIB saat ini
  const hour = Number(nowTime.split(":")[0]) || 12;
  const greeting =
    hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";

  return (
    <AppShell
      role="member"
      teamSlug={team?.slug}
      activeHref="/preview-dashboard/staff-v3"
      initialTheme={initialTheme}
      isPreview={true}
      banner={
        isFixture ? (
          <div className="border-b border-[var(--s3-border)] bg-[var(--s3-soft)] px-4 py-2 text-center text-[12px] font-medium text-[var(--s3-action-text)] flex items-center justify-center gap-3 flex-wrap">
            <span>
              <strong>MODE CONTOH RUANG KERJA STAF:</strong> Menampilkan simulasi dashboard produktivitas pribadi untuk{" "}
              <strong>{profile.nickname}</strong> ({profile.job_title}).
            </span>
            {isFixture && (
              <div className="inline-flex rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => switchFixtureMember("m-a")}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-semibold transition-colors cursor-pointer",
                    fixtureMemberId === "m-a"
                      ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]"
                      : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
                  )}
                >
                  Creator (m-a)
                </button>
                <button
                  type="button"
                  onClick={() => switchFixtureMember("m-b")}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-semibold transition-colors cursor-pointer",
                    fixtureMemberId === "m-b"
                      ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]"
                      : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
                  )}
                >
                  Editor (m-b)
                </button>
                <button
                  type="button"
                  onClick={() => switchFixtureMember("m-c")}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-semibold transition-colors cursor-pointer",
                    fixtureMemberId === "m-c"
                      ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]"
                      : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
                  )}
                >
                  Desainer (m-c)
                </button>
                <button
                  type="button"
                  onClick={() => switchFixtureMember("m-f")}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-semibold transition-colors cursor-pointer",
                    fixtureMemberId === "m-f"
                      ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]"
                      : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
                  )}
                >
                  Marketing (m-f)
                </button>
              </div>
            )}
          </div>
        ) : null
      }
    >
      <motion.div initial="hidden" animate="show" variants={stagger} className="flex flex-col gap-4">
        {/* 1. Header Personal Workspace */}
        <motion.header {...sectionAnim} className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <Avatar name={profile.nickname} src={profile.avatar_url} size={46} />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-[var(--s3-action-text)]">
                  {profile.job_title || "Anggota Tim"}
                </span>
                <span className="text-[12px] text-[var(--s3-muted)]">•</span>
                <span className="text-[12px] text-[var(--s3-muted)] font-medium">
                  {team ? `Tim ${team.name}` : "Semua Tim"}
                </span>
              </div>
              <h1 className="m-0 text-[22px] md:text-[26px] font-bold tracking-[-0.02em] text-[var(--s3-text)]">
                {greeting}, {profile.nickname}!
              </h1>
              <p className="m-0 mt-0.5 text-[12.5px] text-[var(--s3-muted)]">{periodLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--s3-nested)] px-3 py-1 text-[12px] font-semibold text-[var(--s3-muted)]">
              {nowTime}
            </span>
          </div>
        </motion.header>

        {/* 2. Hero Action Card: Status Laporan & Pengingat Batas Jam 16:30 WIB */}
        <motion.section {...sectionAnim}>
          <div
            className={cn(
              "s3-surface flex flex-wrap items-center justify-between gap-4 rounded-[20px] p-4 md:p-5 border",
              todayReport
                ? "border-[color-mix(in_srgb,var(--s3-ok)_30%,transparent)]"
                : isPastDeadline
                ? "border-[color-mix(in_srgb,var(--s3-bad)_40%,transparent)] bg-[color-mix(in_srgb,var(--s3-bad-soft)_35%,transparent)]"
                : "border-[var(--s3-border)] bg-[color-mix(in_srgb,var(--s3-soft)_30%,transparent)]"
            )}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={cn(
                  "grid size-12 shrink-0 place-items-center rounded-2xl shadow-sm",
                  todayReport
                    ? "bg-[var(--s3-ok-soft)] text-[var(--s3-ok)]"
                    : isPastDeadline
                    ? "bg-[var(--s3-bad-soft)] text-[var(--s3-bad)]"
                    : "bg-[var(--s3-soft)] text-[var(--s3-action-text)]"
                )}
              >
                {todayReport ? (
                  <Check className="size-6" strokeWidth={2.5} />
                ) : isPastDeadline ? (
                  <AlertCircle className="size-6" />
                ) : (
                  <Send className="size-5" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-bold text-[var(--s3-text)] truncate">
                    {todayReport
                      ? `Laporan Terkirim (${hhmm(todayReport.submitted_at)} WIB)`
                      : isPastDeadline
                      ? "Laporan Hari Ini Terlambat"
                      : "Laporan Hari Ini Belum Dikirim"}
                  </h2>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider",
                      todayReport
                        ? todayReport.on_time
                          ? "bg-[var(--s3-ok-soft)] text-[var(--s3-ok)]"
                          : "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]"
                        : isPastDeadline
                        ? "bg-[var(--s3-bad-soft)] text-[var(--s3-bad)]"
                        : "bg-[var(--s3-soft)] text-[var(--s3-action-text)]"
                    )}
                  >
                    {todayReport
                      ? todayReport.on_time
                        ? "Tepat Waktu"
                        : "Terlambat"
                      : isPastDeadline
                      ? "Lewat 16:30"
                      : "Batas 16:30 WIB"}
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-[var(--s3-muted)]">
                  {todayReport
                    ? todayReport.on_time
                      ? "Laporan Anda telah tercatat rapi sebelum pukul 16:30 WIB. Kerja bagus!"
                      : "Laporan terkirim melewati batas waktu 16:30 WIB."
                    : `${summary.todayDone} dari ${summary.todayTotal} to-do tuntas. Pastikan kirim laporan sebelum batas toleransi sore ini.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {todayReport ? (
                <Button variant="secondary" size="sm" asChild>
                  <Link href="/laporan">Lihat Laporan Saya</Link>
                </Button>
              ) : (
                <Button variant="primary" size="sm" asChild>
                  <Link href="/laporan">
                    <Send className="size-3.5 mr-1" /> Kirim Laporan Sekarang
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </motion.section>

        {/* 3. 4 Kartu Metrik Personal Ringkas */}
        <motion.section
          {...sectionAnim}
          aria-label="Metrik Personal"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <MetricCard
            label="To-do Hari Ini"
            value={summary.todayDone}
            total={summary.todayTotal}
            onOpen={() => {}}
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
            label="To-do Periode"
            value={summary.periodDone}
            total={summary.periodTotal}
            onOpen={() => {}}
            indicator={
              <span className="rounded-lg bg-[var(--s3-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--s3-action-text)]">
                {summary.periodTotal
                  ? Math.round((summary.periodDone / summary.periodTotal) * 100)
                  : 0}
                %
              </span>
            }
          />

          <MetricCard
            label="Disiplin Laporan"
            value={summary.discipline}
            suffix="%"
            onOpen={() => {}}
            indicator={
              <span className="rounded-lg bg-[var(--s3-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--s3-action-text)]">
                {disciplineLabel(summary.discipline)}
              </span>
            }
          />

          <MetricCard
            label="Skor KPI Sementara"
            value={summary.overallKpiScore !== null ? Math.round(summary.overallKpiScore) : 0}
            suffix="/100"
            onOpen={() => {}}
            indicator={
              kpiGrade ? (
                <span className="grid size-8 place-items-center rounded-xl bg-[var(--s3-ok-soft)] text-[14px] font-black text-[var(--s3-ok)]">
                  {kpiGrade}
                </span>
              ) : undefined
            }
          />
        </motion.section>

        {/* 4. Wawasan Personal (Deterministik) */}
        {insights.length > 0 && (
          <motion.section {...sectionAnim} className="flex flex-col gap-2">
            {insights.map((ins) => (
              <div
                key={ins.id}
                className={cn(
                  "s3-surface flex items-center justify-between gap-3 rounded-[16px] p-3 md:p-3.5 border text-[13px]",
                  ins.severity === "bad"
                    ? "border-[color-mix(in_srgb,var(--s3-bad)_30%,transparent)] bg-[color-mix(in_srgb,var(--s3-bad-soft)_25%,transparent)]"
                    : ins.severity === "warn"
                    ? "border-[color-mix(in_srgb,var(--s3-warn)_30%,transparent)] bg-[color-mix(in_srgb,var(--s3-warn-soft)_25%,transparent)]"
                    : "border-[var(--s3-border)] bg-[var(--s3-nested)]"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "size-2 rounded-full shrink-0",
                      ins.severity === "bad"
                        ? "bg-[var(--s3-bad)]"
                        : ins.severity === "warn"
                        ? "bg-[var(--s3-warn-fill)]"
                        : "bg-[var(--s3-action)]"
                    )}
                  />
                  <div className="min-w-0">
                    <strong className="block font-bold text-[var(--s3-text)] truncate">
                      {ins.title}
                    </strong>
                    <span className="block text-[12px] text-[var(--s3-muted)] truncate">
                      {ins.desc}
                    </span>
                  </div>
                </div>

                {ins.actionHref && (
                  <Button variant="ghost" size="sm" asChild className="shrink-0 text-[12px]">
                    <Link href={ins.actionHref}>
                      {ins.actionLabel || "Lihat"} <ArrowRight className="size-3 ml-1" />
                    </Link>
                  </Button>
                )}
              </div>
            ))}
          </motion.section>
        )}

        {/* 5. Fokus Tugas Hari Ini ("What to do next") */}
        <motion.section {...sectionAnim}>
          <Card className="s3-surface rounded-[20px] p-4 md:p-5">
            <CardHeader className="p-0 pb-3 flex-row items-center justify-between">
              <div>
                <CardTitle className="text-[15px] font-bold text-[var(--s3-text)]">
                  Fokus Tugas Hari Ini ({todayTodos.length})
                </CardTitle>
                <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                  {summary.todayDone} selesai • {summary.todayTotal - summary.todayDone} tersisa
                </p>
              </div>

              <Button variant="link" size="sm" asChild>
                <Link href="/preview-dashboard/todo-v3">
                  Kelola To-do Lengkap <ArrowRight className="size-3.5 ml-1" />
                </Link>
              </Button>
            </CardHeader>

            <div className="divide-y divide-[var(--s3-border)]">
              {todayTodos.map((todo) => (
                <div
                  key={todo.id}
                  className="flex items-center justify-between gap-3 py-3 text-[13px] hover:bg-[var(--s3-nested)] px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span
                      className={cn(
                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border text-white transition-colors",
                        todo.done
                          ? "bg-[var(--s3-ok)] border-[var(--s3-ok)]"
                          : "border-[var(--s3-border)] bg-[var(--s3-card)]"
                      )}
                    >
                      {todo.done && <Check className="size-3 text-white" strokeWidth={3} />}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div
                        className={cn(
                          "font-semibold text-[13.5px]",
                          todo.done ? "text-[var(--s3-muted)] line-through" : "text-[var(--s3-text)]"
                        )}
                      >
                        {todo.title}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--s3-muted)]">
                        {todo.output_type && (
                          <span className="rounded-md bg-[var(--s3-soft)] px-1.5 py-0.5 font-semibold text-[var(--s3-action-text)]">
                            {todo.output_type}
                          </span>
                        )}
                        {todo.category && <span>{todo.category}</span>}
                        {todo.deadline && (
                          <span className="flex items-center gap-1 text-[var(--s3-muted)]">
                            <Clock className="size-3" /> Tenggat: {todo.deadline}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {!todo.done && todo.progress > 0 && (
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-[var(--s3-track)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--s3-brand)] rounded-full"
                            style={{ width: `${todo.progress}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-[var(--s3-muted)] tabular-nums">
                          {todo.progress}%
                        </span>
                      </div>
                    )}

                    {todo.approval && todo.approval !== "tidak_perlu" && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-bold",
                          todo.approval === "disetujui"
                            ? "bg-[var(--s3-ok-soft)] text-[var(--s3-ok)]"
                            : todo.approval === "ditolak"
                            ? "bg-[var(--s3-bad-soft)] text-[var(--s3-bad)]"
                            : "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]"
                        )}
                      >
                        {todo.approval === "disetujui"
                          ? "ACC"
                          : todo.approval === "ditolak"
                          ? "Revisi"
                          : "Menunggu ACC"}
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {todayTodos.length === 0 && (
                <div className="py-8 text-center text-[13px] text-[var(--s3-muted)]">
                  Belum ada to-do terjadwal untuk hari ini.
                </div>
              )}
            </div>
          </Card>
        </motion.section>

        {/* 6. Progres Target KPI Pribadi (Dinamis Sesuai Beban Anggota) */}
        <motion.section {...sectionAnim}>
          <Card className="s3-surface rounded-[20px] p-4 md:p-5">
            <CardHeader className="p-0 pb-3 flex-row items-center justify-between">
              <div>
                <CardTitle className="text-[15px] font-bold text-[var(--s3-text)]">
                  Progres Target KPI Periode Berjalan
                </CardTitle>
                <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                  Dihitung otomatis dari bobot dan target indikator yang dibebankan kepada Anda
                </p>
              </div>

              <Button variant="link" size="sm" asChild>
                <Link href="/scorecard">
                  Rapor Scorecard <ExternalLink className="size-3.5 ml-1" />
                </Link>
              </Button>
            </CardHeader>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {kpiProgress.map((kpi) => (
                <div
                  key={kpi.indicatorId}
                  className="rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--s3-muted)]">
                        Bobot {kpi.weight}%
                      </div>
                      <h4 className="mt-0.5 text-[14px] font-bold text-[var(--s3-text)]">
                        {kpi.name}
                      </h4>
                    </div>

                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-bold",
                        kpi.status === "tercapai"
                          ? "bg-[var(--s3-ok-soft)] text-[var(--s3-ok)]"
                          : kpi.status === "kurang"
                          ? "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]"
                          : "bg-[var(--s3-soft)] text-[var(--s3-action-text)]"
                      )}
                    >
                      {kpi.status === "tercapai"
                        ? "Tercapai"
                        : kpi.status === "kurang"
                        ? "Kurang"
                        : "Berjalan"}
                    </span>
                  </div>

                  {/* Nilai numerik & perbandingan */}
                  <div className="flex items-baseline justify-between text-[13px]">
                    <div>
                      <span className="s3-tnum text-[22px] font-extrabold text-[var(--s3-text)]">
                        {kpi.realisasi !== null ? new Intl.NumberFormat("id-ID").format(kpi.realisasi) : "—"}
                      </span>
                      <span className="text-[var(--s3-muted)] font-semibold text-[13px] ml-1">
                        / {new Intl.NumberFormat("id-ID").format(kpi.target)} {kpi.unit}
                      </span>
                    </div>

                    <span className="s3-tnum text-[13px] font-bold text-[var(--s3-muted)]">
                      {kpi.progressPct}%
                    </span>
                  </div>

                  {/* Horizontal progress bar */}
                  <Progress value={kpi.progressPct} className="h-2" />

                  {/* Sisa target */}
                  <div className="flex items-center justify-between text-[11.5px] text-[var(--s3-muted)] pt-1 border-t border-[var(--s3-border)]">
                    <span>
                      {kpi.remaining > 0 ? (
                        <>
                          Sisa: <strong className="text-[var(--s3-text)]">{new Intl.NumberFormat("id-ID").format(kpi.remaining)} {kpi.unit}</strong> lagi
                        </>
                      ) : (
                        <span className="text-[var(--s3-ok)] font-semibold">✓ Target terpenuhi</span>
                      )}
                    </span>
                    <span>Skor Indikator: {kpi.score !== null ? kpi.score : 0}</span>
                  </div>
                </div>
              ))}

              {kpiProgress.length === 0 && (
                <div className="col-span-full py-8 text-center text-[13px] text-[var(--s3-muted)]">
                  Target KPI periode ini belum diatur oleh Leader Anda.
                </div>
              )}
            </div>
          </Card>
        </motion.section>

        {/* 7. Dua Kolom: Status Output Menunggu ACC & Tenggat Waktu Mendekat */}
        <motion.section {...sectionAnim} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Status Output & ACC */}
          <Card className="s3-surface rounded-[20px] p-4 md:p-5">
            <CardHeader className="p-0 pb-3">
              <CardTitle className="text-[15px] font-bold text-[var(--s3-text)]">
                Status Output & Persetujuan ({pendingOutputs.length})
              </CardTitle>
              <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                Karya to-do output yang sedang ditinjau atau memerlukan revisi
              </p>
            </CardHeader>

            <div className="divide-y divide-[var(--s3-border)]">
              {pendingOutputs.map((out) => (
                <div key={out.id} className="py-2.5 flex items-center justify-between gap-3 text-[13px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--s3-text)] truncate">{out.title}</div>
                    <div className="text-[11px] text-[var(--s3-muted)] mt-0.5">
                      {out.output_type} • Selesai: {out.date}
                    </div>
                  </div>

                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0",
                      out.approval === "ditolak"
                        ? "bg-[var(--s3-bad-soft)] text-[var(--s3-bad)]"
                        : "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]"
                    )}
                  >
                    {out.approval === "ditolak" ? "Perlu Revisi" : "Menunggu ACC"}
                  </span>
                </div>
              ))}

              {pendingOutputs.length === 0 && (
                <div className="py-6 text-center text-[12.5px] text-[var(--s3-muted)]">
                  Tidak ada output tertahan. Seluruh karya Anda telah disetujui atau belum diajukan.
                </div>
              )}
            </div>
          </Card>

          {/* Tenggat Waktu Mendekat */}
          <Card className="s3-surface rounded-[20px] p-4 md:p-5">
            <CardHeader className="p-0 pb-3">
              <CardTitle className="text-[15px] font-bold text-[var(--s3-text)]">
                Tenggat Waktu Mendekat ({upcomingDeadlines.length})
              </CardTitle>
              <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                Tugas yang memiliki batas penyelesaian terdekat
              </p>
            </CardHeader>

            <div className="divide-y divide-[var(--s3-border)]">
              {upcomingDeadlines.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-[13px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--s3-text)] truncate">{item.title}</div>
                    <div className="text-[11px] text-[var(--s3-muted)] mt-0.5">
                      {item.category || "Tugas"} • Progress: {item.progress}%
                    </div>
                  </div>

                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0",
                      item.deadline === today
                        ? "bg-[var(--s3-bad-soft)] text-[var(--s3-bad)]"
                        : "bg-[var(--s3-soft)] text-[var(--s3-action-text)]"
                    )}
                  >
                    {item.deadline === today ? "Hari Ini" : item.deadline}
                  </span>
                </div>
              ))}

              {upcomingDeadlines.length === 0 && (
                <div className="py-6 text-center text-[12.5px] text-[var(--s3-muted)]">
                  Tidak ada tugas mendesak dengan tenggat dekat.
                </div>
              )}
            </div>
          </Card>
        </motion.section>

        {/* 8. Kalender Riwayat Kedisiplinan Laporan Pribadi */}
        <motion.section {...sectionAnim}>
          <Card className="s3-surface rounded-[20px] p-4 md:p-5">
            <CardHeader className="p-0 pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-[15px] font-bold text-[var(--s3-text)]">
                    Riwayat Kedisiplinan Pelaporan Saya
                  </CardTitle>
                  <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">
                    Kepatuhan jam kirim laporan harian ({summary.onTimeReports} tepat dari {summary.expectedReports} hari kerja)
                  </p>
                </div>
                <span className="rounded-full bg-[var(--s3-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--s3-action-text)]">
                  {summary.discipline}% Disiplin
                </span>
              </div>
            </CardHeader>

            {/* Strip hari kerja visual sederhana */}
            <div className="pt-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {workdays.map((date) => {
                  const status = days[date] || "nanti";
                  const isCurrent = date === today;

                  return (
                    <div
                      key={date}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-xl p-2 min-w-[52px] flex-1 text-center border transition-all",
                        isCurrent && "ring-2 ring-[var(--s3-brand)]",
                        status === "tepat"
                          ? "bg-[var(--s3-ok-soft)] border-[color-mix(in_srgb,var(--s3-ok)_30%,transparent)] text-[var(--s3-ok)]"
                          : status === "telat"
                          ? "bg-[var(--s3-warn-soft)] border-[color-mix(in_srgb,var(--s3-warn)_30%,transparent)] text-[var(--s3-warn)]"
                          : status === "kosong"
                          ? "bg-[var(--s3-bad-soft)] border-[color-mix(in_srgb,var(--s3-bad)_30%,transparent)] text-[var(--s3-bad)]"
                          : status === "hari-ini"
                          ? "bg-[var(--s3-soft)] border-[var(--s3-action)] text-[var(--s3-action-text)]"
                          : "bg-[var(--s3-nested)] border-[var(--s3-border)] text-[var(--s3-muted)] opacity-60"
                      )}
                    >
                      <span className="text-[10px] font-bold uppercase">
                        {dayLabel(date, { weekday: "narrow" })}
                      </span>
                      <strong className="text-[13px] font-bold tabular-nums">
                        {date.split("-")[2]}
                      </strong>
                      <span className="mt-0.5 text-[9px] font-semibold">
                        {status === "tepat"
                          ? "Tepat"
                          : status === "telat"
                          ? "Telat"
                          : status === "kosong"
                          ? "Kosong"
                          : status === "hari-ini"
                          ? "Hari Ini"
                          : "Nanti"}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Legenda warna */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[var(--s3-muted)] pt-3 border-t border-[var(--s3-border)]">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-[var(--s3-ok)]" /> Tepat Waktu (&lt;16:30)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-[var(--s3-warn)]" /> Terlambat (&gt;16:30)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-[var(--s3-bad)]" /> Tidak Lapor
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-[var(--s3-action)]" /> Hari Ini
                </span>
              </div>
            </div>
          </Card>
        </motion.section>
      </motion.div>
    </AppShell>
  );
}
