import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DailyReport, Period, Profile, Team, Todo } from "@/lib/types";
import { absenceOn, loadAbsences } from "@/lib/absences";
import { todayWib, nowWib, workdaysBetween, REPORT_DEADLINE_MIN } from "@/lib/date";
import { visibleMembers } from "@/lib/members";
import { isLeaderOrAdmin } from "@/lib/auth";
import type {
  DayStatus,
  SpvActivityItem,
  SpvDashboardData,
  SpvDashboardResult,
  SpvDayPoint,
  SpvMemberStat,
  SpvOutputSlice,
  SpvSummary,
  SpvTeamSummary,
} from "@/lib/spv-live-types";
import { generateDeterministicInsights } from "@/lib/spv-deterministic-insights";
import { OUTPUT_COMPOSITION_COLORS } from "@/lib/output-composition-colors";

type DailyRow = {
  user_id: string;
  day: string;
  todos_total: number;
  todos_done: number;
  outputs_done: number;
  outputs_approved: number;
  ideas: number;
};

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function computeSummary(stats: SpvMemberStat[]): SpvSummary {
  return {
    members: stats.length,
    sent: stats.filter((s) => s.todayReport).length,
    onTimeToday: stats.filter((s) => s.todayReport?.on_time).length,
    lateToday: stats.filter((s) => s.todayReport && !s.todayReport.on_time).length,
    missingToday: stats.filter((s) => !s.todayReport && !s.absentToday).length,
    todayDone: sum(stats.map((s) => s.todayDone)),
    todayTotal: sum(stats.map((s) => s.todayTotal)),
    periodDone: sum(stats.map((s) => s.periodDone)),
    periodTotal: sum(stats.map((s) => s.periodTotal)),
    outputs: sum(stats.map((s) => s.outputs)),
    approved: sum(stats.map((s) => s.approved)),
    ideas: sum(stats.map((s) => s.ideas)),
    discipline: avg(stats.map((s) => s.discipline)),
  };
}

/**
 * Data loader murni dan aman untuk Dashboard SPV Live (Real Data).
 * Menjalankan kueri read-only (TIDAK menjalankan carry_over_todos atau mutasi apa pun).
 */
export async function loadSpvLiveDashboard(
  supabase: SupabaseClient,
  currentUser: Profile
): Promise<SpvDashboardResult> {
  // 1. Verifikasi Otorisasi Role (Hanya Leader atau Super Admin)
  if (!isLeaderOrAdmin(currentUser)) {
    return {
      success: false,
      code: "NOT_AUTHORIZED",
      error: "Akses ditolak: Hanya Leader dan Super Admin yang diizinkan melihat Dashboard SPV Tim.",
    };
  }

  try {
    const today = todayWib();
    const now = nowWib();
    const nowTimeText = `${String(now.h).padStart(2, "0")}:${String(now.m).padStart(2, "0")} WIB`;
    const isPastDeadline = now.minutes >= REPORT_DEADLINE_MIN;

    // 2. Ambil metadata dasar secara paralel
    const [periodRes, teamsRes, membersRes] = await Promise.all([
      supabase.from("periods").select("*").eq("status", "berjalan").maybeSingle<Period>(),
      supabase.from("teams").select("*").returns<Team[]>(),
      visibleMembers(supabase, true),
    ]);

    if (periodRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat periode: ${periodRes.error.message}` };
    }
    if (teamsRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat tim: ${teamsRes.error.message}` };
    }

    const period = periodRes.data ?? null;
    const teams = teamsRes.data ?? [];
    const members = membersRes ?? [];

    const start = period?.start_date ?? today;
    const end = period?.end_date ?? today;
    const workdays = workdaysBetween(start, end);
    const elapsed = workdays.filter((d) => d <= today);
    const closed = elapsed.filter((d) => d < today);
    const ids = members.map((m) => m.id);

    // 3. Ambil data operasional harian secara paralel
    const [dailyRes, reportsRes, activityRes, pendingRes, rawTodosRes] = await Promise.all([
      supabase.rpc("dash_daily", { p_start: start, p_end: end }),
      supabase
        .from("daily_reports")
        .select("*")
        .in("user_id", ids)
        .gte("date", start)
        .lte("date", end)
        .returns<DailyReport[]>(),
      supabase.rpc("dash_activity", { p_limit: 30 }),
      supabase
        .from("todos")
        .select("*")
        .eq("approval", "menunggu")
        .eq("done", true)
        .returns<Todo[]>(),
      supabase
        .from("todos")
        .select("*")
        .in("user_id", ids)
        .gte("date", start)
        .lte("date", end)
        .returns<Todo[]>(),
    ]);

    // Verifikasi kesalahan query
    if (dailyRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat agregat harian: ${dailyRes.error.message}` };
    }
    if (reportsRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat laporan harian: ${reportsRes.error.message}` };
    }
    if (activityRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat aktivitas: ${activityRes.error.message}` };
    }
    if (pendingRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat to-do pending: ${pendingRes.error.message}` };
    }

    const daily = (dailyRes.data ?? []) as DailyRow[];
    const reports = (reportsRes.data ?? []) as DailyReport[];
    const activity = (activityRes.data ?? []) as SpvActivityItem[];
    const pendingTodos = (pendingRes.data ?? []) as Todo[];
    const rawTodos = (rawTodosRes.data ?? []) as Todo[];
    const absences = await loadAbsences(supabase, ids, start, end);

    const rows = daily.filter((r) => ids.includes(r.user_id));

    // 4. Hitung statistik per anggota sesuai rumus resmi
    const stats: SpvMemberStat[] = members.map((m) => {
      const mine = rows.filter((r) => r.user_id === m.id);
      const myReps = reports.filter((r) => r.user_id === m.id);
      const t = mine.find((r) => r.day === today);

      const days: Record<string, DayStatus> = {};
      for (const d of workdays) {
        const r = myReps.find((x) => x.date === d);
        const off = r ? null : absenceOn(absences, m.id, d);
        days[d] = r ? (r.on_time ? "tepat" : "telat") : off && d <= today ? off.kind : d === today ? "hari-ini" : d > today ? "nanti" : "kosong";
      }

      const onTime = myReps.filter((r) => r.on_time && elapsed.includes(r.date)).length;
      // Hari tidak masuk (tanpa laporan) tidak dihitung wajib lapor.
      const offClosed = closed.filter((d) => !myReps.some((r) => r.date === d) && absenceOn(absences, m.id, d)).length;
      const expected = closed.length - offClosed + (myReps.some((r) => r.date === today) ? 1 : 0);
      const todayRep = myReps.find((r) => r.date === today) ?? null;
      const team = teams.find((x) => x.id === m.team_id);

      return {
        id: m.id,
        profile: m,
        nickname: m.nickname,
        job: m.job_title,
        avatar: m.avatar_url,
        teamId: m.team_id,
        teamSlug: team?.slug ?? null,
        teamName: team?.name ?? "Tanpa Tim",
        todayDone: t?.todos_done ?? 0,
        todayTotal: t?.todos_total ?? 0,
        todayReport: todayRep,
        absentToday: todayRep ? null : absenceOn(absences, m.id, today)?.kind ?? null,
        periodDone: mine.reduce((s, r) => s + r.todos_done, 0),
        periodTotal: mine.reduce((s, r) => s + r.todos_total, 0),
        outputs: mine.reduce((s, r) => s + r.outputs_done, 0),
        approved: mine.reduce((s, r) => s + r.outputs_approved, 0),
        ideas: mine.reduce((s, r) => s + r.ideas, 0),
        reported: myReps.filter((r) => elapsed.includes(r.date)).length,
        onTime,
        expected,
        discipline: expected ? Math.round((onTime / expected) * 100) : 100,
        days,
        spark: elapsed.slice(-10).map((d) => mine.find((r) => r.day === d)?.todos_done ?? 0),
      };
    });

    // 5. Agregat ringkasan keseluruhan & per tim
    const summary = computeSummary(stats);

    const teamSummaries: SpvTeamSummary[] = teams.map((t) => {
      const tStats = stats.filter((s) => s.teamId === t.id);
      return {
        team: t,
        stats: tStats,
        summary: computeSummary(tStats),
      };
    });

    // 6. Ritme harian (trend area chart)
    const trend: SpvDayPoint[] = workdays.map((d) => {
      const dayRows = rows.filter((r) => r.day === d);
      const dayReps = reports.filter((r) => r.date === d);
      return {
        day: d,
        done: dayRows.reduce((s, r) => s + r.todos_done, 0),
        total: dayRows.reduce((s, r) => s + r.todos_total, 0),
        reports: dayReps.length,
        onTime: dayReps.filter((r) => r.on_time).length,
        expected: members.filter((m) => dayReps.some((r) => r.user_id === m.id) || !absenceOn(absences, m.id, d)).length,
      };
    });

    // 7. Komposisi output (Donut slices)
    const outputs = rawTodos.filter((t) => t.done && !!t.output_type);
    const outputSlices: SpvOutputSlice[] = [
      {
        key: "disetujui",
        label: "Di-ACC",
        value: outputs.filter((o) => o.approval === "disetujui").length,
        color: OUTPUT_COMPOSITION_COLORS.disetujui,
      },
      {
        key: "menunggu",
        label: "Menunggu ACC",
        value: outputs.filter((o) => o.approval === "menunggu").length,
        color: OUTPUT_COMPOSITION_COLORS.menunggu,
      },
      {
        key: "ditolak",
        label: "Ditolak",
        value: outputs.filter((o) => o.approval === "ditolak").length,
        color: OUTPUT_COMPOSITION_COLORS.ditolak,
      },
      {
        key: "tidak_perlu",
        label: "Tanpa ACC",
        value: outputs.filter((o) => o.approval === "tidak_perlu").length,
        color: OUTPUT_COMPOSITION_COLORS.tidak_perlu,
      },
    ];

    // 8. Generate Factual Deterministic Insights
    const insights = generateDeterministicInsights({
      stats,
      summary,
      teamSummaries,
      trend,
      pendingTodos,
      today,
      nowTimeText,
      isPastDeadline,
      period,
    });

    return {
      success: true,
      data: {
        isLive: true,
        today,
        nowTimeText,
        isPastDeadline,
        period,
        workdays,
        elapsed,
        closed,
        teams,
        members,
        stats,
        summary,
        teamSummaries,
        trend,
        outputSlices,
        pendingTodos,
        rawTodos,
        rawReports: reports,
        absences,
        activity: activity.filter((a) => ids.includes(a.user_id)).slice(0, 8),
        insights,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      code: "DB_ERROR",
      error: `Kesalahan saat memuat data SPV live: ${msg}`,
    };
  }
}
