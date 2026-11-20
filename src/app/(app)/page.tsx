import Link from "next/link";
import clsx from "clsx";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { formatDate, formatLongDate, formatTime, todayWib, workdaysBetween } from "@/lib/date";
import type { DailyReport, Period, Profile, Todo } from "@/lib/types";
import { TeamTable } from "./team-table";

function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "good" | "warn" | "bad" }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={clsx("text-2xl font-semibold tracking-tight mt-1 tabular-nums",
        tone === "good" && "text-emerald-600 dark:text-emerald-400",
        tone === "warn" && "text-amber-600 dark:text-amber-400",
        tone === "bad" && "text-red-600 dark:text-red-400")}>{value}</div>
      {hint && <div className="text-xs text-muted mt-1">{hint}</div>}
    </div>
  );
}

export default async function DashboardPage() {
  const { supabase, profile, teams } = await getMe();
  const today = todayWib();
  const { data: period } = await supabase.from("periods").select("*").eq("status", "berjalan").maybeSingle<Period>();
  const workdays = period ? workdaysBetween(period.start_date, period.end_date) : [];
  const elapsed = workdays.filter((d) => d <= today);
  const periodHint = period ? `Periode ${formatDate(period.start_date)} – ${formatDate(period.end_date)} · hari kerja ${elapsed.length}/${workdays.length}` : "";
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "numeric", hour12: false }).format(new Date()));
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";

  if (profile.role === "member") return <MyDashboard {...{ supabase, profile, today, period, elapsed, periodHint, greet }} />;

  // ---------- Dashboard Tim (leader & Bayu) ----------
  const members = await visibleMembers(supabase);
  const ids = members.map((m) => m.id);
  const [{ data: todosToday }, { data: reportsToday }, { data: periodReports }, { count: donePeriod }, { count: pendingCount }] = await Promise.all([
    supabase.from("todos").select("user_id, done").in("user_id", ids).eq("date", today),
    supabase.from("daily_reports").select("*").in("user_id", ids).eq("date", today).returns<DailyReport[]>(),
    period
      ? supabase.from("daily_reports").select("user_id, on_time").in("user_id", ids).gte("date", period.start_date).lte("date", today)
      : Promise.resolve({ data: [] as { user_id: string; on_time: boolean }[] }),
    period
      ? supabase.from("todos").select("id", { count: "exact", head: true }).in("user_id", ids).eq("done", true).gte("date", period.start_date).lte("date", period.end_date)
      : Promise.resolve({ count: 0 }),
    supabase.from("todos").select("id", { count: "exact", head: true }).eq("approval", "menunggu").eq("done", true).neq("user_id", profile.id),
  ]);

  const rows = members.map((m) => {
    const t = (todosToday ?? []).filter((x) => x.user_id === m.id);
    return {
      id: m.id, nickname: m.nickname, avatar: m.avatar_url, job: m.job_title,
      team: teams.find((x) => x.id === m.team_id)?.name ?? "",
      todoDone: t.filter((x) => x.done).length, todoTotal: t.length,
      report: (reportsToday ?? []).find((r) => r.user_id === m.id) ?? null,
      periodReports: (periodReports ?? []).filter((r) => r.user_id === m.id).length,
    };
  });
  const sent = rows.filter((r) => r.report).length;
  const doneToday = (todosToday ?? []).filter((t) => t.done).length;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">{greet}, {profile.nickname}</h1>
        <p className="text-sm text-muted mt-0.5">{formatLongDate(today)}{periodHint && ` · ${periodHint}`}</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat label="Laporan hari ini" value={`${sent}/${rows.length}`} tone={sent === rows.length ? "good" : undefined} />
        <Stat label="To-do selesai hari ini" value={`${doneToday}/${(todosToday ?? []).length}`} />
        <Stat label="To-do selesai periode ini" value={donePeriod ?? 0} />
        <Stat label="Menunggu persetujuan" value={pendingCount ?? 0} tone={pendingCount ? "warn" : undefined}
          hint={pendingCount ? <Link href="/todo" className="underline">Tinjau</Link> : undefined} />
      </div>
      <TeamTable rows={rows} workdaysElapsed={elapsed.length} showTeam={profile.role === "super_admin"} today={today} />
      <p className="text-xs text-muted mt-3">Skor KPI tim, grafik tren, dan konten published muncul setelah Phase 4–6.</p>
    </div>
  );
}

async function MyDashboard({ supabase, profile, today, period, elapsed, periodHint, greet }: {
  supabase: Awaited<ReturnType<typeof getMe>>["supabase"]; profile: Profile; today: string; period: Period | null;
  elapsed: string[]; periodHint: string; greet: string;
}) {
  await supabase.rpc("carry_over_todos", { p_user: profile.id });
  const [{ data: todos }, { data: report }, { data: periodReports }, { count: donePeriod }] = await Promise.all([
    supabase.from("todos").select("*").eq("user_id", profile.id).eq("date", today).order("done").order("sort_order").returns<Todo[]>(),
    supabase.from("daily_reports").select("*").eq("user_id", profile.id).eq("date", today).maybeSingle<DailyReport>(),
    period ? supabase.from("daily_reports").select("date, on_time").eq("user_id", profile.id).gte("date", period.start_date)
      : Promise.resolve({ data: [] as { date: string; on_time: boolean }[] }),
    period ? supabase.from("todos").select("id", { count: "exact", head: true }).eq("user_id", profile.id).eq("done", true)
        .gte("date", period.start_date).lte("date", period.end_date)
      : Promise.resolve({ count: 0 }),
  ]);
  const list = todos ?? [];
  const done = list.filter((t) => t.done).length;
  const reportedDays = new Set((periodReports ?? []).map((r) => r.date));

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">{greet}, {profile.nickname}</h1>
        <p className="text-sm text-muted mt-0.5">{formatLongDate(today)}</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat label="To-do hari ini" value={`${done}/${list.length}`} tone={list.length && done === list.length ? "good" : undefined} />
        <Stat label="Laporan hari ini" value={report ? formatTime(report.submitted_at) : "Belum"}
          tone={report ? (report.on_time ? "good" : "bad") : undefined}
          hint={report ? (report.on_time ? "Tepat waktu" : "Terlambat") : <Link href="/laporan" className="underline">Kirim sebelum 16.30</Link>} />
        <Stat label="Laporan periode ini" value={`${reportedDays.size}/${elapsed.length}`} hint="hari kerja berjalan" />
        <Stat label="To-do selesai periode ini" value={donePeriod ?? 0} />
      </div>

      {/* Kalender disiplin laporan periode berjalan */}
      {period && (
        <div className="card p-4 mb-6">
          <div className="text-xs text-muted mb-3">{periodHint}</div>
          <div className="flex flex-wrap gap-1.5">
            {elapsed.map((d) => {
              const r = (periodReports ?? []).find((x) => x.date === d);
              return (
                <div key={d} title={`${formatDate(d, { weekday: "short", day: "numeric", month: "short" })}: ${r ? (r.on_time ? "tepat waktu" : "terlambat") : d === today ? "belum" : "tidak lapor"}`}
                  className={clsx("size-6 rounded-md grid place-items-center text-[10px] tabular-nums",
                    r ? (r.on_time ? "bg-emerald-500 text-white" : "bg-amber-400 text-white") : d === today ? "border border-dashed border-zinc-300 dark:border-zinc-600 text-muted" : "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300")}>
                  {Number(d.slice(8))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div className="text-[13px] font-medium">To-do hari ini</div>
          <Link href="/todo" className="text-xs text-muted hover:text-main">Buka To-do →</Link>
        </div>
        {list.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Belum ada to-do. <Link href="/todo" className="underline">Tambah</Link>.</p> : (
          <ul className="px-5 pb-4 space-y-1.5">
            {list.slice(0, 8).map((t) => (
              <li key={t.id} className={clsx("text-sm flex gap-2", t.done && "text-muted line-through")}>
                <span className={clsx("mt-1.5 size-1.5 rounded-full shrink-0", t.done ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600")} />{t.title}
              </li>
            ))}
            {list.length > 8 && <li className="text-xs text-muted">+{list.length - 8} lainnya</li>}
          </ul>
        )}
      </div>
    </div>
  );
}

