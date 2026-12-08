import type { DailyReport, Period, Profile, Team, Todo } from "@/lib/types";
import {
  ELAPSED,
  MEMBERS,
  REPORTS,
  TEAMS,
  TODOS,
  TODAY,
  WORKDAYS,
  PERIOD,
} from "@/components/spv3/fixtures";
import { memberStat, summarize, trend } from "@/components/spv3/stats";
import type { LeaderDashboardData, LeaderDashboardResult } from "./leader-types";
import { generateLeaderInsights } from "./leader-insights";
import type { SpvMemberStat, SpvSummary } from "./spv-live-types";
import type { Slice } from "@/components/spv3/charts";
import type { SupabaseClient } from "@supabase/supabase-js";
import { absenceOn, loadAbsences } from "@/lib/absences";
import { todayWib, nowWib, workdaysBetween, REPORT_DEADLINE_MIN } from "@/lib/date";
import { visibleMembers } from "@/lib/members";
import { isLeaderOrAdmin } from "@/lib/auth";
import { OUTPUT_COMPOSITION_COLORS } from "@/lib/output-composition-colors";

/**
 * Memuat data fixture untuk Leader Tim (Sosmed atau Marketing).
 * Digunakan untuk visual testing dan preview terisolasi tanpa autentikasi / staging DB.
 */
export function loadLeaderFixture(teamSlug: "sosmed" | "marketing" = "sosmed"): LeaderDashboardData {
  const team = TEAMS.find((t) => t.slug === teamSlug) ?? TEAMS[0];
  const teamMembers = MEMBERS.filter((m) => m.team_id === team.id);
  const teamMemberIds = teamMembers.map((m) => m.id);

  // Hitung statistik per anggota tim
  const memberStats: SpvMemberStat[] = teamMembers.map((m) => {
    const s = memberStat(m);
    const mReports = REPORTS.filter((r) => r.user_id === m.id);
    return {
      id: s.profile.id,
      profile: s.profile,
      nickname: s.profile.nickname,
      job: s.profile.job_title,
      avatar: s.profile.avatar_url,
      teamId: s.profile.team_id,
      teamSlug: s.teamSlug,
      teamName: s.teamName,
      todayDone: s.todayDone,
      todayTotal: s.todayTotal,
      todayReport: s.todayReport,
      periodDone: s.periodDone,
      periodTotal: s.periodTotal,
      outputs: s.outputs,
      approved: s.approved,
      ideas: s.ideas,
      reported: mReports.length,
      onTime: s.onTime,
      expected: s.expected,
      discipline: s.discipline,
      days: s.days,
      spark: ELAPSED.slice(-10).map((day) => {
        const mine = TODOS.filter((t) => t.user_id === m.id && t.date === day);
        return mine.filter((t) => t.done).length;
      }),
    };
  });

  const sum = summarize(teamMembers.map(memberStat));
  const trendData = trend(teamMemberIds).map((t) => ({
    day: t.day,
    done: t.done,
    total: t.total,
    reports: t.reports,
    onTime: t.onTime,
    expected: t.expected,
  }));

  const teamTodos = TODOS.filter((t) => teamMemberIds.includes(t.user_id));
  const teamOutputs = teamTodos.filter((t) => t.done && !!t.output_type);

  const accCount = teamOutputs.filter((t) => t.approval === "disetujui").length;
  const pendingCount = teamOutputs.filter((t) => t.approval === "menunggu").length;
  const rejectedCount = teamOutputs.filter((t) => t.approval === "ditolak").length;
  const noNeedCount = teamOutputs.filter((t) => t.approval === "tidak_perlu").length;

  const outputSlices: Slice[] = [
    { key: "disetujui", label: "Disetujui", value: accCount, color: OUTPUT_COMPOSITION_COLORS.disetujui },
    { key: "menunggu", label: "Menunggu ACC", value: pendingCount, color: OUTPUT_COMPOSITION_COLORS.menunggu },
    { key: "ditolak", label: "Perlu Revisi", value: rejectedCount, color: OUTPUT_COMPOSITION_COLORS.ditolak },
    { key: "tidak_perlu", label: "Tanpa ACC", value: noNeedCount, color: OUTPUT_COMPOSITION_COLORS.tidak_perlu },
  ];

  const pendingTodos: Todo[] = TODOS.filter(
    (t) => teamMemberIds.includes(t.user_id) && t.done && t.approval === "menunggu"
  );

  const activities = [
    ...REPORTS.filter((r) => teamMemberIds.includes(r.user_id)).map((r) => ({
      at: r.submitted_at,
      user_id: r.user_id,
      kind: "laporan" as const,
      title: "Laporan harian",
      meta: r.on_time ? "Tepat waktu" : "Terlambat",
    })),
    ...teamTodos
      .filter((t) => t.done && t.done_at)
      .map((t) => ({
        at: t.done_at!,
        user_id: t.user_id,
        kind: "todo" as const,
        title: t.title,
        meta: t.output_type ?? "",
      })),
  ]
    .filter((a) => Date.parse(a.at) <= Date.now())
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 20);

  const insights = generateLeaderInsights({
    team,
    summary: sum,
    members: memberStats,
    pending: pendingTodos,
    isPastDeadline: true, // fixture diset jam 16:45 WIB
    today: TODAY,
    startDate: PERIOD.start_date,
  });

  return {
    team,
    period: PERIOD,
    today: TODAY,
    nowTime: "16:45 WIB",
    isPastDeadline: true,
    workdays: WORKDAYS,
    elapsed: ELAPSED,
    rawReports: REPORTS.filter((r) => teamMemberIds.includes(r.user_id)),
    summary: sum,
    members: memberStats,
    trend: trendData,
    outputSlices,
    pending: pendingTodos,
    rawTodos: teamTodos as unknown as Todo[],
    activity: activities,
    insights,
    isFixture: true,
    fixtureTeamSlug: teamSlug,
  };
}

/**
 * Data loader murni dan aman untuk Dashboard Leader Live (Real Data dari database).
 * Menjalankan kueri read-only (TIDAK menjalankan carry_over_todos atau mutasi apa pun).
 * Membatasi data HANYA untuk tim yang dipimpin oleh currentUser.
 */
export async function loadLeaderLiveDashboard(
  supabase: SupabaseClient,
  currentUser: Profile
): Promise<LeaderDashboardResult> {
  // 1. Verifikasi Otorisasi Role
  if (!isLeaderOrAdmin(currentUser)) {
    return {
      success: false,
      code: "NOT_AUTHORIZED",
      error: "Akses ditolak: Hanya Leader dan Super Admin yang diizinkan mengakses Dashboard Leader Tim.",
    };
  }

  try {
    const today = todayWib();
    const now = nowWib();
    const nowTimeText = `${String(now.h).padStart(2, "0")}:${String(now.m).padStart(2, "0")} WIB`;
    const isPastDeadline = now.minutes >= REPORT_DEADLINE_MIN;

    // 2. Ambil data tim & periode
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
    const allVisible = membersRes ?? [];

    // Tentukan tim Leader
    let leaderTeam: Team | undefined;
    if (currentUser.team_id) {
      leaderTeam = teams.find((t) => t.id === currentUser.team_id);
    }
    // Jika Super Admin membuka preview leader dan tidak punya team_id, default ke tim pertama
    if (!leaderTeam && currentUser.role === "super_admin" && teams.length > 0) {
      leaderTeam = teams[0];
    }

    if (!leaderTeam) {
      return {
        success: false,
        code: "NO_TEAM",
        error: "Pengguna tidak terdaftar dalam tim mana pun atau tim tidak ditemukan.",
      };
    }

    // Filter anggota HANYA untuk tim Leader ini
    const teamMembers = allVisible.filter((m) => m.team_id === leaderTeam.id);
    const teamMemberIds = teamMembers.map((m) => m.id);

    const start = period?.start_date ?? today;
    const end = period?.end_date ?? today;
    const workdays = workdaysBetween(start, end);
    const elapsed = workdays.filter((d) => d <= today);
    const closed = elapsed.filter((d) => d < today);

    if (teamMemberIds.length === 0) {
      const emptySummary: SpvSummary = {
        members: 0,
        sent: 0,
        onTimeToday: 0,
        lateToday: 0,
        missingToday: 0,
        todayDone: 0,
        todayTotal: 0,
        periodDone: 0,
        periodTotal: 0,
        outputs: 0,
        approved: 0,
        ideas: 0,
        discipline: 100,
      };
      return {
        success: true,
        data: {
          team: leaderTeam,
          period,
          today,
          nowTime: nowTimeText,
          isPastDeadline,
          workdays,
          elapsed,
          rawReports: [],
          summary: emptySummary,
          members: [],
          trend: [],
          outputSlices: [],
          pending: [],
          activity: [],
          insights: [],
          isFixture: false,
        },
      };
    }

    // 3. Ambil data operasional harian secara paralel khusus tim leader
    const [dailyRes, reportsRes, pendingRes, rawTodosRes] = await Promise.all([
      supabase.rpc("dash_daily", { p_start: start, p_end: end }),
      supabase
        .from("daily_reports")
        .select("*")
        .in("user_id", teamMemberIds)
        .gte("date", start)
        .lte("date", end)
        .returns<DailyReport[]>(),
      supabase
        .from("todos")
        .select("*")
        .in("user_id", teamMemberIds)
        .eq("approval", "menunggu")
        .eq("done", true)
        .returns<Todo[]>(),
      supabase
        .from("todos")
        .select("*")
        .in("user_id", teamMemberIds)
        .gte("date", start)
        .lte("date", end)
        .returns<Todo[]>(),
    ]);

    if (dailyRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat agregat harian: ${dailyRes.error.message}` };
    }
    if (reportsRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat laporan harian: ${reportsRes.error.message}` };
    }
    if (pendingRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat to-do pending: ${pendingRes.error.message}` };
    }

    type DailyRow = {
      user_id: string;
      day: string;
      todos_total: number;
      todos_done: number;
      outputs_done: number;
      outputs_approved: number;
      ideas: number;
    };

    const daily = ((dailyRes.data ?? []) as DailyRow[]).filter((d) =>
      teamMemberIds.includes(d.user_id)
    );
    const reports = (reportsRes.data ?? []) as DailyReport[];
    const pendingTodos = (pendingRes.data ?? []) as Todo[];
    const rawTodos = (rawTodosRes.data ?? []) as Todo[];
    const absences = await loadAbsences(supabase, teamMemberIds, start, end);

    // 4. Transformasi statistik per anggota
    const memberStats: SpvMemberStat[] = teamMembers.map((m) => {
      const mDaily = daily.filter((d) => d.user_id === m.id);
      const mReports = reports.filter((r) => r.user_id === m.id);
      const todayDaily = mDaily.find((d) => d.day === today);
      const todayRep = mReports.find((r) => r.date === today) ?? null;

      const days: SpvMemberStat["days"] = {};
      for (const d of workdays) {
        const r = mReports.find((x) => x.date === d);
        const off = r ? null : absenceOn(absences, m.id, d);
        if (r) {
          days[d] = r.on_time ? "tepat" : "telat";
        } else if (off && d <= today) {
          days[d] = off.kind;
        } else if (d === today) {
          days[d] = "hari-ini";
        } else if (d > today) {
          days[d] = "nanti";
        } else {
          days[d] = "kosong";
        }
      }

      const onTime = mReports.filter((r) => r.on_time && elapsed.includes(r.date)).length;
      // Hari tidak masuk (tanpa laporan) tidak dihitung wajib lapor.
      const offClosed = closed.filter((d) => !mReports.some((r) => r.date === d) && absenceOn(absences, m.id, d)).length;
      const expected = closed.length - offClosed + (todayRep ? 1 : 0);
      const discipline = expected > 0 ? Math.round((onTime / expected) * 100) : 100;

      const periodDone = mDaily.reduce((acc, x) => acc + (x.todos_done || 0), 0);
      const periodTotal = mDaily.reduce((acc, x) => acc + (x.todos_total || 0), 0);
      const outputs = mDaily.reduce((acc, x) => acc + (x.outputs_done || 0), 0);
      const approved = mDaily.reduce((acc, x) => acc + (x.outputs_approved || 0), 0);
      const ideas = mDaily.reduce((acc, x) => acc + (x.ideas || 0), 0);

      const recentDays = elapsed.slice(-10);
      const spark = recentDays.map((d) => {
        const found = mDaily.find((x) => x.day === d);
        return found ? found.todos_done : 0;
      });

      return {
        id: m.id,
        profile: m,
        nickname: m.nickname,
        job: m.job_title,
        avatar: m.avatar_url,
        teamId: leaderTeam.id,
        teamName: leaderTeam.name,
        teamSlug: leaderTeam.slug,
        todayDone: todayDaily?.todos_done ?? 0,
        todayTotal: todayDaily?.todos_total ?? 0,
        todayReport: todayRep,
        absentToday: todayRep ? null : absenceOn(absences, m.id, today)?.kind ?? null,
        periodDone,
        periodTotal,
        outputs,
        approved,
        ideas,
        reported: mReports.length,
        onTime,
        expected,
        discipline,
        days,
        spark,
      };
    });

    // 5. Ringkasan Tim
    const sumMembers = memberStats.length;
    const sentCount = memberStats.filter((s) => s.todayReport).length;
    const onTimeCount = memberStats.filter((s) => s.todayReport?.on_time).length;
    const lateCount = memberStats.filter((s) => s.todayReport && !s.todayReport.on_time).length;
    const missingCount = memberStats.filter((s) => !s.todayReport && !s.absentToday).length;

    const summary: SpvSummary = {
      members: sumMembers,
      sent: sentCount,
      onTimeToday: onTimeCount,
      lateToday: lateCount,
      missingToday: missingCount,
      todayDone: memberStats.reduce((acc, s) => acc + s.todayDone, 0),
      todayTotal: memberStats.reduce((acc, s) => acc + s.todayTotal, 0),
      periodDone: memberStats.reduce((acc, s) => acc + s.periodDone, 0),
      periodTotal: memberStats.reduce((acc, s) => acc + s.periodTotal, 0),
      outputs: memberStats.reduce((acc, s) => acc + s.outputs, 0),
      approved: memberStats.reduce((acc, s) => acc + s.approved, 0),
      ideas: memberStats.reduce((acc, s) => acc + s.ideas, 0),
      discipline:
        sumMembers > 0
          ? Math.round(memberStats.reduce((acc, s) => acc + s.discipline, 0) / sumMembers)
          : 100,
    };

    // 6. Ritme Produktivitas Tim (Trend)
    const trendData = elapsed.map((day) => {
      const dayDaily = daily.filter((d) => d.day === day);
      const dayReports = reports.filter((r) => r.date === day);
      return {
        day,
        done: dayDaily.reduce((acc, d) => acc + (d.todos_done || 0), 0),
        total: dayDaily.reduce((acc, d) => acc + (d.todos_total || 0), 0),
        reports: dayReports.length,
        onTime: dayReports.filter((r) => r.on_time).length,
        expected: sumMembers,
      };
    });

    // 7. Komposisi Output Tim
    const outputsWithApproval = rawTodos.filter((t) => t.done && !!t.output_type);
    const accOutputs = outputsWithApproval.filter((t) => t.approval === "disetujui").length;
    const pendingOutputs = outputsWithApproval.filter((t) => t.approval === "menunggu").length;
    const rejectedOutputs = outputsWithApproval.filter((t) => t.approval === "ditolak").length;
    const noNeedOutputs = outputsWithApproval.filter(
      (t) => !t.approval || t.approval === "tidak_perlu"
    ).length;

    const outputSlices: Slice[] = [
      { key: "disetujui", label: "Disetujui", value: accOutputs, color: OUTPUT_COMPOSITION_COLORS.disetujui },
      { key: "menunggu", label: "Menunggu ACC", value: pendingOutputs, color: OUTPUT_COMPOSITION_COLORS.menunggu },
      { key: "ditolak", label: "Perlu Revisi", value: rejectedOutputs, color: OUTPUT_COMPOSITION_COLORS.ditolak },
      { key: "tidak_perlu", label: "Tanpa ACC", value: noNeedOutputs, color: OUTPUT_COMPOSITION_COLORS.tidak_perlu },
    ];

    // 8. Aktivitas Tim
    const activities = [
      ...reports.map((r) => ({
        at: r.submitted_at,
        user_id: r.user_id,
        kind: "laporan" as const,
        title: "Laporan harian",
        meta: r.on_time ? "Tepat waktu" : "Terlambat",
      })),
      ...rawTodos
        .filter((t) => t.done && t.done_at)
        .map((t) => ({
          at: t.done_at!,
          user_id: t.user_id,
          kind: "todo" as const,
          title: t.title,
          meta: t.output_type ?? "",
        })),
    ]
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, 20);

    // 9. Wawasan Deterministik
    const insights = generateLeaderInsights({
      team: leaderTeam,
      summary,
      members: memberStats,
      pending: pendingTodos,
      isPastDeadline,
      today,
      startDate: start,
    });

    return {
      success: true,
      data: {
        team: leaderTeam,
        period,
        today,
        nowTime: nowTimeText,
        isPastDeadline,
        workdays,
        elapsed,
        rawReports: reports,
        absences,
        summary,
        members: memberStats,
        trend: trendData,
        outputSlices,
        pending: pendingTodos,
        rawTodos,
        activity: activities,
        insights,
        isFixture: false,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, code: "DB_ERROR", error: `Kesalahan tak terduga memuat data: ${msg}` };
  }
}
