import Link from "next/link";
import { redirect } from "next/navigation";
import { previewRoleHome } from "@/lib/preview-navigation";
import { v3DefaultEnabled } from "@/lib/todo-operational";
import clsx from "clsx";
import {
  Check,
  Circle,
  Plus,
  Send,
  Sparkles,
  TrendingUp,
  Clock,
  Target,
  BarChart3,
  PieChart as PieIcon,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { formatDate, formatLongDate, formatTime } from "@/lib/date";
import {
  loadDashboard,
  disciplineTone,
  disciplineLabel,
  type MemberStat,
  type Activity,
} from "@/lib/dashboard";
import type { KpiIndicator, Profile, Todo } from "@/lib/types";
import { Avatar, Pill } from "@/components/avatar";
import {
  Ring,
  Sparkline,
  TrendChart,
  DisciplineGrid,
  DonutChart,
  TeamComparisonBars,
} from "@/components/charts";
import { DayStrip } from "@/components/day-strip";
import { PageHeader } from "@/components/page-header";
import { cekError } from "@/lib/query-error";
import { TeamTable } from "./team-table";
import { OUTPUT_COMPOSITION_COLORS } from "@/lib/output-composition-colors";

export const metadata = { title: "Dashboard" };

function greet() {
  const h = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "numeric",
      hour12: false,
    }).format(new Date())
  );
  return h < 11
    ? "Selamat pagi"
    : h < 15
    ? "Selamat siang"
    : h < 18
    ? "Selamat sore"
    : "Selamat malam";
}

function Panel({
  title,
  action,
  children,
  className,
  icon: Icon,
  subtitle,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  icon?: React.ElementType;
  subtitle?: string;
}) {
  return (
    <section className={clsx("card p-5 min-w-0 shadow-xs", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-1 border-b border-[color-mix(in_srgb,var(--border)_60%,transparent)]">
        <div className="flex items-center gap-2.5">
          {Icon && (
            <div className="size-8 rounded-xl bg-kobalt-soft text-kobalt grid place-items-center shrink-0">
              <Icon className="size-4" />
            </div>
          )}
          <div>
            <h2 className="text-[15px] font-extrabold tracking-tight text-main">{title}</h2>
            {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
          </div>
        </div>
        {action && <div>{action}</div>}
      </div>
      {children}
    </section>
  );
}

function StatTile({
  label,
  value,
  sub,
  children,
  accent,
  trend,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  children?: React.ReactNode;
  accent?: "kobalt" | "hijau" | "kunyit" | "merah" | "purple";
  trend?: string;
}) {
  return (
    <div
      className={clsx(
        "card p-4 sm:p-5 flex flex-col justify-between gap-3 min-w-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md relative overflow-hidden group",
        accent === "kobalt" && "hover:border-kobalt/40",
        accent === "hijau" && "hover:border-hijau/40",
        accent === "kunyit" && "hover:border-kunyit/40",
        accent === "merah" && "hover:border-merah/40"
      )}
    >
      {/* Aksen garis halus di atas kartu */}
      {accent && (
        <span
          className={clsx(
            "absolute top-0 inset-x-0 h-1",
            accent === "kobalt" && "bg-kobalt",
            accent === "hijau" && "bg-hijau",
            accent === "kunyit" && "bg-kunyit",
            accent === "merah" && "bg-merah",
            accent === "purple" && "bg-purple-500"
          )}
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="text-[13px] text-muted font-semibold tracking-tight">{label}</div>
        {trend && (
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sunken text-muted border border-line">
            {trend}
          </span>
        )}
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-2xl sm:text-[28px] leading-none font-black tracking-tight tabular-nums text-main">
            {value}
          </div>
          {sub && <div className="text-xs text-muted mt-2 font-medium">{sub}</div>}
        </div>
        {children && <div className="shrink-0">{children}</div>}
      </div>
    </div>
  );
}

function PeriodBadge({
  start,
  end,
  elapsed,
  total,
}: {
  start: string;
  end: string;
  elapsed: number;
  total: number;
}) {
  const pct = total ? Math.min(100, Math.round((elapsed / total) * 100)) : 0;
  const left = Math.max(0, total - elapsed);

  return (
    <div className="card px-4 py-3 min-w-[240px] sm:min-w-[280px] bg-surface shadow-xs">
      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-main">
          <Calendar className="size-3.5 text-kobalt" />
          <span>
            {formatDate(start)} – {formatDate(end)}
          </span>
        </div>
        <span className="font-black text-kobalt px-2 py-0.5 rounded-full bg-kobalt-soft text-[11px] tabular-nums">
          {pct}%
        </span>
      </div>
      <div className="mt-2.5 h-2 rounded-full bg-sunken overflow-hidden border border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-kobalt/80 to-kobalt transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex justify-between items-center text-[11px] text-muted mt-1.5 tabular-nums">
        <span>
          Hari ke-<strong className="text-main font-bold">{elapsed}</strong> dari {total} hari kerja
        </span>
        <span>{left > 0 ? `${left} hari lagi` : "Periode berakhir"}</span>
      </div>
    </div>
  );
}

function ActivityFeed({
  items,
  names,
}: {
  items: Activity[];
  names: Map<string, { nickname: string; avatar: string | null }>;
}) {
  if (!items.length) {
    return (
      <div className="py-10 text-center">
        <Clock className="size-8 text-muted mx-auto mb-2 opacity-50" />
        <p className="text-sm text-muted font-medium">Belum ada aktivitas tercatat.</p>
        <p className="text-xs text-muted mt-1">To-do yang selesai dan laporan harian akan muncul di sini.</p>
      </div>
    );
  }

  return (
    <ol className="relative space-y-3.5 before:absolute before:left-3.5 before:top-3 before:bottom-3 before:w-[1.5px] before:bg-line">
      {items.map((a, i) => {
        const who = names.get(a.user_id);
        const isReport = a.kind === "laporan";
        const isAcc = a.kind === "acc";
        const isProject = a.kind === "project";

        return (
          <li key={i} className="flex gap-3 relative pl-1 group">
            <div className="relative shrink-0 z-10">
              <Avatar name={who?.nickname ?? "?"} url={who?.avatar ?? null} size={28} />
              <span
                className={clsx(
                  "absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full grid place-items-center ring-2 ring-[var(--surface)] text-white dark:text-black",
                  isReport
                    ? "bg-hijau"
                    : isAcc
                    ? a.meta === "disetujui"
                      ? "bg-kobalt"
                      : "bg-merah"
                    : isProject
                    ? "bg-purple-500"
                    : "bg-kobalt"
                )}
              >
                {isReport ? (
                  <Send className="size-2 text-white dark:text-black" strokeWidth={3} />
                ) : (
                  <Check className="size-2 text-white dark:text-black" strokeWidth={4} />
                )}
              </span>
            </div>

            <div className="min-w-0 flex-1 rounded-xl bg-sunken/60 hover:bg-sunken p-2.5 transition-colors border border-[color-mix(in_srgb,var(--border)_40%,transparent)] text-[13px] leading-snug">
              <div className="flex flex-wrap items-baseline gap-1">
                <span className="font-extrabold text-main">{who?.nickname ?? "Seseorang"}</span>
                <span className="text-muted">
                  {isReport
                    ? "mengirim laporan"
                    : isProject
                    ? "menuntaskan target project"
                    : isAcc
                    ? a.meta === "disetujui"
                      ? "mendapat ACC untuk"
                      : "ditolak untuk"
                    : "menyelesaikan to-do"}
                </span>
                {!isReport && <span className="font-bold text-main">{a.title}</span>}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-muted mt-1">
                <span>
                  {formatDate(
                    new Date(a.at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }),
                    { weekday: "short", day: "numeric", month: "short" }
                  )}
                  , {formatTime(a.at)} WIB
                </span>
                {a.meta && (
                  <>
                    <span>•</span>
                    <span className="font-medium text-main">{a.meta}</span>
                  </>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default async function DashboardPage() {
  const { supabase, profile, teams } = await getMe();
  // Cutover is disabled by default. The legacy route remains available on rollback.
  if (v3DefaultEnabled(process.env.NODE_ENV)) redirect(previewRoleHome(profile.role));
  if (profile.role === "member") {
    return <MyDashboard supabase={supabase} profile={profile} teams={teams} />;
  }

  // ---------- Dashboard Tim (leader & Bayu) ----------
  const members = await visibleMembers(supabase);
  const d = await loadDashboard(supabase, members, teams);
  const { stats, today } = d;

  const sent = stats.filter((s) => s.todayReport);
  const sentOnTime = stats.filter((s) => s.todayReport?.on_time).length;
  const sentLate = stats.filter((s) => s.todayReport && !s.todayReport.on_time).length;
  const notSent = stats.filter((s) => !s.todayReport).length;

  const doneToday = stats.reduce((s, x) => s + x.todayDone, 0);
  const totalToday = stats.reduce((s, x) => s + x.todayTotal, 0);
  const donePeriod = stats.reduce((s, x) => s + x.periodDone, 0);
  const teamDiscipline = stats.length
    ? Math.round(stats.reduce((s, x) => s + x.discipline, 0) / stats.length)
    : 0;

  const totalOutputs = stats.reduce((s, x) => s + x.outputs, 0);
  const totalApproved = stats.reduce((s, x) => s + x.approved, 0);
  const ideas = stats.reduce((s, x) => s + x.ideas, 0);

  const names = new Map(stats.map((s) => [s.id, { nickname: s.nickname, avatar: s.avatar }]));
  const teamSpark = d.elapsed.slice(-10).map((day) => d.trend.find((t) => t.day === day)?.done ?? 0);
  const isAdmin = profile.role === "super_admin";

  const teamSummaries = isAdmin
    ? teams.map((t) => {
        const s = stats.filter((x) => x.teamSlug === t.slug);
        const top = s.slice().sort((a, b) => b.periodDone - a.periodDone)[0];
        return {
          slug: t.slug,
          name: t.name,
          membersCount: s.length,
          sentToday: s.filter((x) => x.todayReport).length,
          donePeriod: s.reduce((a, x) => a + x.periodDone, 0),
          discipline: s.length ? Math.round(s.reduce((a, x) => a + x.discipline, 0) / s.length) : 0,
          todayDone: s.reduce((a, x) => a + x.todayDone, 0),
          todayTotal: s.reduce((a, x) => a + x.todayTotal, 0),
          outputs: s.reduce((a, x) => a + x.outputs, 0),
          approved: s.reduce((a, x) => a + x.approved, 0),
          topMemberName: top?.nickname,
          topMemberDone: top?.periodDone,
          members: s.map((m) => ({
            id: m.id,
            nickname: m.nickname,
            avatar: m.avatar,
            reported: !!m.todayReport,
            onTime: m.todayReport?.on_time,
          })),
        };
      })
    : [];

  // Segmen Donut untuk status Laporan Hari Ini
  const reportSegments = [
    { label: "Tepat Waktu", value: sentOnTime, tone: "hijau" as const },
    { label: "Terlambat", value: sentLate, tone: "kunyit" as const },
    { label: "Belum Lapor", value: notSent, tone: "merah" as const },
  ];

  // Segmen Donut untuk Output & Inovasi
  const outputSegments = [
    { label: "ACC Disetujui", value: totalApproved, color: OUTPUT_COMPOSITION_COLORS.disetujui },
    { label: "Ide Baru", value: ideas, color: OUTPUT_COMPOSITION_COLORS.ide },
    { label: "Output Berjalan", value: Math.max(0, totalOutputs - totalApproved), color: OUTPUT_COMPOSITION_COLORS.berjalan },
  ];

  return (
    <div className="space-y-6">
      {/* Banner Akses Uji Dashboard Anti-Slop */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 p-3 sm:px-4 rounded-xl border border-line bg-sunken/70 text-xs">
        <div className="flex items-center gap-2 text-muted">
          <span className="size-2 rounded-full bg-kobalt inline-block" />
          <span><strong className="text-main">Eksperimen Desain:</strong> Ingin melihat perbandingan dashboard versi Anti-Slop (Decision-Driven)?</span>
        </div>
        <Link
          href="/uji-dashboard"
          className="font-bold text-kobalt hover:underline flex items-center gap-1 shrink-0"
        >
          <span>Buka Uji Dashboard</span>
          <span>→</span>
        </Link>
      </div>

      {/* Header Utama dengan Periode & Ucapan Selamat */}
      <PageHeader
        eyebrow={`${greet()}, ${profile.nickname}`}
        title={
          isAdmin
            ? "Creative Marketing Overview"
            : `Dashboard Tim ${teams.find((t) => t.id === profile.team_id)?.name ?? ""}`
        }
        subtitle={`${formatLongDate(today)} • Ringkasan produktivitas harian dan capaian tim`}
        action={
          d.period && (
            <PeriodBadge
              start={d.period.start_date}
              end={d.period.end_date}
              elapsed={d.elapsed.length}
              total={d.workdays.length}
            />
          )
        }
      />

      {/* Hero Section: Status Laporan Hari Ini & Timeline Real-time DayStrip */}
      <div className="grid gap-5 lg:grid-cols-12 items-stretch">
        {/* Kartu Status Laporan Hari Ini dengan Donut Chart */}
        <section className="card p-5 lg:col-span-6 flex flex-col justify-between gap-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-[color-mix(in_srgb,var(--border)_60%,transparent)] pb-3">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-kobalt animate-pulse" />
              <h2 className="text-[15px] font-extrabold tracking-tight">Status Laporan Hari Ini</h2>
            </div>
            <span className="text-xs font-bold text-muted tabular-nums">
              {sent.length} dari {stats.length} lapor
            </span>
          </div>

          <div className="py-1">
            <DonutChart
              segments={reportSegments}
              size={150}
              thickness={20}
              centerValue={`${sent.length}/${stats.length}`}
              centerLabel="Terkirim"
              legendLayout="vertical"
            />
          </div>

          {/* Avatar Baris: Siapa sudah lapor & belum */}
          <div className="pt-3 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)]">
            <div className="text-[11px] font-bold text-muted mb-2 flex items-center justify-between">
              <span>Roster Anggota Hari Ini</span>
              <span>
                {notSent === 0 ? "Semua telah lapor" : `${notSent} orang belum lapor`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stats.map((s) => (
                <div
                  key={s.id}
                  className="relative group"
                  title={`${s.nickname}: ${
                    s.todayReport
                      ? `Lapor pukul ${formatTime(s.todayReport.submitted_at)} WIB (${
                          s.todayReport.on_time ? "Tepat Waktu" : "Terlambat"
                        })`
                      : "Belum lapor"
                  }`}
                >
                  <Avatar name={s.nickname} url={s.avatar} size={32} dim={!s.todayReport} />
                  {s.todayReport && (
                    <span
                      className={clsx(
                        "absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-[var(--surface)]",
                        s.todayReport.on_time ? "bg-hijau" : "bg-kunyit"
                      )}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Kartu DayStrip & Panduan Jam Kerja */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-3.5">
          <DayStrip done={sent.length === stats.length && stats.length > 0} />

          {/* 2 Kartu Metrik Ringkas Pengisi Ruang agar Tidak Ada Ruang Kosong */}
          <div className="grid grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-[var(--surface)] p-4 border border-line shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-muted">
                <span className="text-[10px] font-extrabold uppercase tracking-wider">To-do Hari Ini</span>
                <CheckCircle2 className="size-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <div className="mt-2">
                <div className="text-2xl font-black text-main tabular-nums">
                  {doneToday} <span className="text-xs font-bold text-muted">/ {totalToday}</span>
                </div>
                <div className="text-[11px] text-muted font-medium mt-0.5">
                  {totalToday ? Math.round((doneToday / totalToday) * 100) : 0}% tugas tuntas
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--surface)] p-4 border border-line shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-muted">
                <span className="text-[10px] font-extrabold uppercase tracking-wider">Disiplin Tim</span>
                <Clock className="size-4 text-kobalt" />
              </div>
              <div className="mt-2">
                <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {teamDiscipline}%
                </div>
                <div className="text-[11px] text-muted font-medium mt-0.5">
                  {sent.length} dari {stats.length} lapor hari ini
                </div>
              </div>
            </div>
          </div>

          {/* Quick Action & Insight Banner */}
          <div className="card p-4 bg-gradient-to-br from-kobalt-soft/50 via-surface to-surface border border-line flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-kobalt text-white dark:text-black grid place-items-center shrink-0">
                <ShieldCheck className="size-5" />
              </div>
              <div>
                <div className="text-[13px] font-extrabold text-main">
                  {d.pending > 0
                    ? `${d.pending} To-do Menunggu ACC`
                    : "Semua To-do Telah Divalidasi"}
                </div>
                <div className="text-xs text-muted">
                  {d.pending > 0
                    ? "Tinjau to-do yang diajukan anggota untuk di-ACC"
                    : "Kinerja tim berjalan lancar tanpa pending approval"}
                </div>
              </div>
            </div>
            <Link
              href="/todo"
              className="btn-primary text-xs h-9 px-4 shrink-0 w-full sm:w-auto"
            >
              {d.pending > 0 ? "Tinjau Sekarang" : "Buka To-do Tim"}
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Baris Kartu Metrik Utama (5 Stat Tiles) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <StatTile
          label="To-do Hari Ini"
          accent="kobalt"
          value={
            <>
              {doneToday}
              <span className="text-muted text-base font-bold">/{totalToday}</span>
            </>
          }
          sub={
            totalToday
              ? `${Math.round((doneToday / totalToday) * 100)}% tuntas hari ini`
              : "Belum ada to-do terdaftar"
          }
        >
          <Ring value={doneToday} total={totalToday} size={48} strokeWidth={6} />
        </StatTile>

        <StatTile
          label="To-do Periode"
          accent="hijau"
          value={donePeriod}
          sub="10 hari kerja terakhir"
          trend={`${d.trend.length} hari`}
        >
          <Sparkline values={teamSpark} width={80} height={32} tone="hijau" />
        </StatTile>

        <StatTile
          label="Disiplin Laporan"
          accent="kobalt"
          value={`${teamDiscipline}%`}
          sub="Rata-rata tepat waktu"
        >
          <Pill tone={disciplineTone(teamDiscipline)}>{disciplineLabel(teamDiscipline)}</Pill>
        </StatTile>

        <StatTile
          label="Output Selesai"
          accent="purple"
          value={totalOutputs}
          sub={`${totalApproved} di-ACC • ${ideas} ide baru`}
        >
          <Sparkles className="size-5 text-purple-500" />
        </StatTile>

        <StatTile
          label="Menunggu ACC"
          accent={d.pending > 0 ? "kunyit" : undefined}
          value={d.pending}
          sub={
            d.pending > 0 ? (
              <Link href="/todo" className="text-kunyit-text font-bold hover:underline">
                Perlu ditinjau →
              </Link>
            ) : (
              "Semua beres"
            )
          }
        >
          {d.pending > 0 ? (
            <span className="size-7 rounded-full bg-kunyit-soft text-kunyit-text font-black text-xs grid place-items-center animate-pulse">
              !
            </span>
          ) : (
            <CheckCircle2 className="size-5 text-hijau" />
          )}
        </StatTile>
      </div>

      {/* Bagian Visualisasi Grafik (Trend Chart & Donut Output) */}
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel
          title="Ritme Kerja & Beban Harian Periode Ini"
          subtitle="Progres to-do harian dan kepatuhan pengiriman laporan"
          icon={BarChart3}
          className="xl:col-span-2"
        >
          <TrendChart points={d.trend} today={today} />
        </Panel>

        <Panel
          title="Komposisi Output & Ide"
          subtitle="Distribusi hasil kerja dan inovasi periode ini"
          icon={PieIcon}
        >
          <div className="py-2">
            <DonutChart
              segments={outputSegments}
              size={155}
              thickness={22}
              centerValue={totalOutputs}
              centerLabel="Total Output"
              legendLayout="vertical"
            />
          </div>
          <div className="pt-3 mt-3 border-t border-line text-xs text-muted flex items-center justify-between">
            <span>Rasio ACC:</span>
            <span className="font-extrabold text-hijau tabular-nums">
              {totalOutputs ? Math.round((totalApproved / totalOutputs) * 100) : 0}% ACC
            </span>
          </div>
        </Panel>
      </div>

      {/* Perbandingan Kinerja Antar Tim (Sosmed vs Marketing untuk Super Admin) */}
      {isAdmin && teamSummaries.length > 0 && (
        <Panel
          title="Perbandingan Kinerja Antar Tim"
          subtitle="Komparasi produktivitas dan kedisiplinan tim Sosmed vs Marketing"
          icon={Layers}
        >
          <TeamComparisonBars teams={teamSummaries} />
        </Panel>
      )}

      {/* Kinerja & Produktivitas Anggota (Kartu Grid & Tabel) */}
      <Panel
        title="Kinerja & Produktivitas Anggota"
        subtitle="Kartu kontribusi tiap anggota, peringkat capaian, to-do harian, dan rekaman laporan"
        icon={Target}
        action={
          <span className="text-xs text-muted hidden sm:inline">
            Tersedia tampilan Kartu (default) dan Tabel
          </span>
        }
      >
        <TeamTable rows={stats} elapsed={d.elapsed.length} showTeam={isAdmin} />
      </Panel>

      {/* Kalender Disiplin Laporan & Aktivitas Terbaru */}
      <div className="grid gap-5 xl:grid-cols-3 items-start">
        <Panel
          title="Kalender Disiplin Laporan"
          subtitle={`${d.workdays.length} hari kerja dalam periode berjalan`}
          icon={Calendar}
          className="xl:col-span-2"
        >
          <DisciplineGrid stats={stats} workdays={d.workdays} today={today} />
        </Panel>

        <Panel
          title="Aktivitas Terbaru"
          subtitle="Pembaruan to-do dan laporan langsung dari tim"
          icon={Clock}
        >
          <ActivityFeed items={d.activity} names={names} />
        </Panel>
      </div>
    </div>
  );
}

// ---------- Dashboard Saya (Member Role) ----------
async function MyDashboard({
  supabase,
  profile,
  teams,
}: {
  supabase: Awaited<ReturnType<typeof getMe>>["supabase"];
  profile: Profile;
  teams: Awaited<ReturnType<typeof getMe>>["teams"];
}) {
  const carry = await supabase.rpc("carry_over_todos", { p_user: profile.id });
  cekError(carry.error, "pemindahan to-do kemarin");

  const d = await loadDashboard(supabase, [profile], teams);
  const me: MemberStat = d.stats[0];

  const [todosRes, kpiRes] = await Promise.all([
    supabase
      .from("todos")
      .select("*")
      .eq("user_id", profile.id)
      .eq("date", d.today)
      .order("done")
      .order("sort_order")
      .returns<Todo[]>(),
    d.period
      ? supabase
          .from("kpi_indicators")
          .select("*")
          .eq("user_id", profile.id)
          .eq("period_id", d.period.id)
          .order("weight", { ascending: false })
          .returns<KpiIndicator[]>()
      : Promise.resolve({ data: [] as KpiIndicator[], error: null }),
  ]);
  cekError(todosRes.error, "to-do hari ini");
  cekError(kpiRes.error, "target KPI");

  const todos = todosRes.data,
    kpi = kpiRes.data;
  const list = todos ?? [];
  const names = new Map([[profile.id, { nickname: profile.nickname, avatar: profile.avatar_url }]]);
  const report = me.todayReport;

  // Breakdown To-do Hari Ini
  const doneCount = list.filter((t) => t.done).length;
  const inProgressCount = list.filter((t) => !t.done && t.progress > 0).length;
  const notStartedCount = list.filter((t) => !t.done && t.progress === 0).length;

  const todoSegments = [
    { label: "Selesai", value: doneCount, tone: "hijau" as const },
    { label: "Sedang Berjalan", value: inProgressCount, tone: "kobalt" as const },
    { label: "Belum Dimulai", value: notStartedCount, tone: "neutral" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={formatLongDate(d.today)}
        title={`${greet()}, ${profile.nickname}!`}
        subtitle="Fokus kerja hari ini dan progres pencapaian target KPI pribadi Anda"
        action={
          d.period && (
            <PeriodBadge
              start={d.period.start_date}
              end={d.period.end_date}
              elapsed={d.elapsed.length}
              total={d.workdays.length}
            />
          )
        }
      />

      {/* Hero Section: Kartu Performa Saya & DayStrip Real-time */}
      <div className="grid gap-5 lg:grid-cols-12 items-stretch">
        {/* Kartu Performa Individual Saya (Desain Rujukan) */}
        <div className="lg:col-span-5">
          <div className="card p-5 sm:p-6 rounded-3xl border border-line hover:border-emerald-500/50 transition-all duration-300 hover:shadow-[0_4px_24px_rgba(16,185,129,0.08)] flex flex-col justify-between gap-4 h-full bg-[var(--surface)]">
            {/* 1. Header: Nama & Tim + Avatar */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-xl sm:text-2xl font-black text-main tracking-tight leading-none truncate">
                  {profile.nickname}
                </h3>
                <div className="text-xs font-bold text-muted truncate mt-1.5">
                  {profile.job_title || "Anggota Tim"} · {teams.find((t) => t.id === profile.team_id)?.name ?? "Semua Tim"}
                </div>
              </div>

              <Avatar
                name={profile.nickname}
                url={profile.avatar_url}
                size={48}
                className="ring-2 ring-emerald-500/30 shrink-0"
              />
            </div>

            {/* 2. Skor KPI Sementara (Bersih & Fokus: Misal 94/100) */}
            <div className="rounded-2xl bg-sunken/80 border border-line p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                    Skor KPI Sementara
                  </div>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-3xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {me.discipline}
                    </span>
                    <span className="text-muted font-bold text-sm">/ 100</span>
                  </div>
                </div>

                <span
                  className={clsx(
                    "px-3 py-1 rounded-full text-[11px] font-black tracking-wider uppercase border",
                    me.discipline >= 90
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                      : me.discipline >= 75
                      ? "bg-kobalt-soft text-kobalt border-kobalt/30"
                      : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                  )}
                >
                  {me.discipline >= 90 ? "BAGUS" : me.discipline >= 75 ? "DISIPLIN" : "CUKUP"}
                </span>
              </div>

              {/* Satu Progress Bar Halus */}
              <div className="mt-3">
                <div className="h-2 rounded-full bg-sunken overflow-hidden border border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                    style={{ width: `${Math.min(100, Math.max(0, me.discipline))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 3. Ringkasan Kinerja Esensial: To-do Tuntas & Output ACC */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-sunken/60 border border-[color-mix(in_srgb,var(--border)_80%,transparent)] p-2.5">
                <div className="text-[10px] font-bold text-muted uppercase tracking-wider">
                  To-do Tuntas
                </div>
                <div className="font-black text-main mt-0.5 tabular-nums">
                  <span className="text-emerald-700 dark:text-emerald-400 font-black">{me.periodDone}</span>
                  <span className="text-muted font-medium ml-1">/ {me.periodTotal || me.periodDone}</span>
                </div>
              </div>

              <div className="rounded-xl bg-sunken/60 border border-[color-mix(in_srgb,var(--border)_80%,transparent)] p-2.5">
                <div className="text-[10px] font-bold text-muted uppercase tracking-wider">
                  Output ACC
                </div>
                <div className="font-black text-amber-500 dark:text-amber-400 mt-0.5 tabular-nums">
                  {me.approved} <span className="text-muted font-medium text-[11px]">revisi</span>
                </div>
              </div>
            </div>

            {/* 4. Footer */}
            <div className="pt-2 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)] flex items-center justify-between text-xs">
              <span className="text-muted">
                {report ? (
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                    ✓ Lapor {formatTime(report.submitted_at)} WIB ({report.on_time ? "Tepat" : "Telat"})
                  </span>
                ) : (
                  <span className="text-amber-500 font-semibold flex items-center gap-1">
                    ⚠ Belum kirim laporan hari ini
                  </span>
                )}
              </span>
              <Link href="/scorecard" className="text-amber-500 dark:text-amber-400 font-bold hover:underline">
                Lihat scorecard →
              </Link>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: DayStrip & Banner Status Pengiriman Laporan */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          <DayStrip done={Boolean(report)} />

          <section className="card p-5 flex items-center gap-4 bg-gradient-to-br from-kobalt-soft/20 via-surface to-surface border border-line shadow-xs">
            <div
              className={clsx(
                "size-14 rounded-2xl grid place-items-center shrink-0 shadow-xs",
                report ? "bg-hijau-soft text-hijau" : "bg-kobalt-soft text-kobalt"
              )}
            >
              {report ? <Check className="size-7" strokeWidth={2.5} /> : <Send className="size-6" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-extrabold text-main">
                {report
                  ? `Laporan Terkirim (${formatTime(report.submitted_at)} WIB)`
                  : "Laporan Hari Ini Belum Dikirim"}
              </div>
              <div className="text-xs text-muted mt-0.5">
                {report
                  ? report.on_time
                    ? "Tepat waktu sebelum 16.30. Hebat!"
                    : "Terkirim setelah pukul 16.30 WIB."
                  : `${me.todayDone} dari ${me.todayTotal} to-do tuntas. Pastikan kirim sebelum 16.30 WIB.`}
              </div>
              {!report && (
                <Link href="/laporan" className="btn-primary mt-2.5 text-xs h-8 px-3.5 inline-flex">
                  <Send className="size-3.5" /> Kirim Laporan Sekarang
                </Link>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Kartu Metrik Pribadi */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <StatTile
          label="To-do Hari Ini"
          accent="kobalt"
          value={
            <>
              {me.todayDone}
              <span className="text-muted text-base font-bold">/{me.todayTotal}</span>
            </>
          }
          sub={
            me.todayTotal
              ? `${Math.round((me.todayDone / me.todayTotal) * 100)}% selesai hari ini`
              : "Belum ada to-do"
          }
        >
          <Ring value={me.todayDone} total={me.todayTotal} size={48} strokeWidth={6} />
        </StatTile>

        <StatTile
          label="To-do Periode Berjalan"
          accent="hijau"
          value={me.periodDone}
          sub="10 hari kerja terakhir"
        >
          <Sparkline values={me.spark} width={80} height={32} tone="hijau" />
        </StatTile>

        <StatTile
          label="Disiplin Laporan"
          accent="kobalt"
          value={`${me.discipline}%`}
          sub={`${me.onTime} dari ${me.expected} hari tepat waktu`}
        >
          <Pill tone={disciplineTone(me.discipline)}>{disciplineLabel(me.discipline)}</Pill>
        </StatTile>

        <StatTile
          label="Output Selesai"
          accent="purple"
          value={me.outputs}
          sub={`${me.approved} di-ACC • ${me.ideas} ide baru`}
        >
          <Sparkles className="size-5 text-purple-500" />
        </StatTile>
      </div>

      {/* To-do Hari Ini & Grafik Ritme Kerja Saya */}
      <div className="grid gap-5 xl:grid-cols-3">
        {/* Panel To-do Hari Ini */}
        <Panel
          title="To-do Hari Ini"
          subtitle={`${doneCount} dari ${list.length} selesai`}
          icon={CheckCircle2}
          action={
            <Link href="/todo" className="btn-outline h-8 text-xs px-3">
              <Plus className="size-3.5" /> Tambah
            </Link>
          }
        >
          {list.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-muted">Belum ada to-do untuk hari ini.</p>
              <Link href="/todo" className="btn-primary text-xs h-8 px-3.5 mt-3 inline-flex">
                Mulai Tulis To-do
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <DonutChart
                segments={todoSegments}
                size={130}
                thickness={18}
                centerValue={`${doneCount}/${list.length}`}
                centerLabel="Tuntas"
                legendLayout="vertical"
              />

              <ul className="space-y-2 pt-2 border-t border-line">
                {list.slice(0, 6).map((t) => (
                  <li
                    key={t.id}
                    className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-sunken/60 transition-colors text-xs leading-snug"
                  >
                    {t.done ? (
                      <span className="mt-0.5 size-4 rounded-md bg-hijau text-white dark:text-black grid place-items-center shrink-0">
                        <Check className="size-2.5" strokeWidth={3} />
                      </span>
                    ) : (
                      <Circle className="mt-0.5 size-4 text-muted shrink-0" />
                    )}
                    <span className={clsx("flex-1", t.done && "text-muted line-through font-medium")}>
                      {t.title}
                    </span>
                    {!t.done && t.progress > 0 && (
                      <span className="text-[11px] font-bold text-kobalt tabular-nums">
                        {t.progress}%
                      </span>
                    )}
                  </li>
                ))}
                {list.length > 6 && (
                  <li className="text-[11px] text-muted text-center pt-1">
                    +{list.length - 6} to-do lainnya di menu To-do
                  </li>
                )}
              </ul>
            </div>
          )}
        </Panel>

        {/* Panel Ritme Kerja Saya */}
        <Panel
          title="Ritme Produktivitas Saya"
          subtitle="Statistik to-do selesai dan laporan yang dikirim tiap hari"
          icon={TrendingUp}
          className="xl:col-span-2"
        >
          <TrendChart points={d.trend} today={d.today} />
        </Panel>
      </div>

      {/* Target KPI Periode & Aktivitas Saya */}
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel
          title="Target KPI Periode Ini"
          subtitle="Indikator capaian kinerja utama yang dibebankan"
          icon={Target}
          className="xl:col-span-2"
          action={
            <Link href="/target-kpi" className="text-xs font-bold text-kobalt hover:underline">
              Lihat Detail KPI →
            </Link>
          }
        >
          <ul className="divide-y divide-line">
            {(kpi ?? []).slice(0, 6).map((k) => (
              <li key={k.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-main truncate">{k.name}</div>
                  <div className="text-[11px] text-muted mt-0.5">
                    Bobot: <strong>{Number(k.weight)}</strong> • Arah:{" "}
                    {k.direction === "max" ? "Maksimal" : "Minimal"}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-black text-sm tabular-nums text-main">
                    {new Intl.NumberFormat("id-ID").format(Number(k.target))}
                    {k.unit === "%" ? "%" : ` ${k.unit}`}
                  </div>
                  <span className="text-[10px] text-muted font-semibold">Target</span>
                </div>
              </li>
            ))}
            {!kpi?.length && (
              <li className="py-6 text-center text-xs text-muted">
                Target KPI periode ini belum diatur oleh Leader.
              </li>
            )}
          </ul>
        </Panel>

        <Panel
          title="Aktivitas Saya"
          subtitle="Catatan riwayat pekerjaan Anda"
          icon={Clock}
        >
          <ActivityFeed items={d.activity.slice(0, 6)} names={names} />
        </Panel>
      </div>

      {/* Kalender Disiplin Laporan Saya */}
      <Panel
        title="Kalender Laporan Saya"
        subtitle="Ketepatan waktu pengiriman laporan harian selama periode ini"
        icon={Calendar}
      >
        <DisciplineGrid stats={[me]} workdays={d.workdays} today={d.today} />
      </Panel>
    </div>
  );
}
