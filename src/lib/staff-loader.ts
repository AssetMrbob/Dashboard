import type { DailyReport, KpiIndicator, KpiRealisasi, Period, Profile, Team, Todo } from "@/lib/types";
import {
  ELAPSED,
  MEMBERS,
  TEAMS,
  TODOS,
  TODAY,
  WORKDAYS,
  PERIOD,
  KPI,
  KPI_REAL,
} from "@/components/spv3/fixtures";
import { memberStat } from "@/components/spv3/stats";
import type {
  StaffDashboardData,
  StaffDashboardResult,
  StaffKpiProgress,
  StaffPersonalSummary,
} from "./staff-types";
import { generateStaffInsights } from "./staff-insights";
import { skorIndikator, skorKpi } from "@/lib/skor";
import { loadKpiProposals } from "@/lib/kpi-proposals";
import { loadEffectiveWeights,applyEffectiveWeights } from "@/lib/kpi-effective-weights";
import { activeSourceRules,isCurrentValidation,isSystemKpi } from "@/lib/kpi-source-validation";
import { effectiveFollowerTarget,isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import type { Usulan } from "@/lib/kpi-otomatis";
import type { SupabaseClient } from "@supabase/supabase-js";
import { absenceOn, loadAbsences } from "@/lib/absences";
import { todayWib, nowWib, workdaysBetween, REPORT_DEADLINE_MIN } from "@/lib/date";

/**
 * Menghitung progres dan skor indikator KPI dinamis menggunakan rumus resmi skor.ts.
 */
export function calculateKpiProgress(
  indicators: KpiIndicator[],
  realisasiList: KpiRealisasi[],
  usulan: Record<string,Usulan> = {},
  sourceContext?:{role:Profile["role"];active:boolean}
): { progress: StaffKpiProgress[]; overallScore: number | null } {
  const progressList: StaffKpiProgress[] = indicators.map((ind) => {
    const realisasiRecord = realisasiList.find((r) => r.indicator_id === ind.id);
    const proposal=usulan[ind.id]?.nilai;
    const val = sourceContext?.active&&isSystemKpi(ind,sourceContext.role)?(typeof proposal==="number"&&Number.isFinite(proposal)?proposal:null):realisasiRecord?.nilai ?? (typeof proposal==="number"&&Number.isFinite(proposal)?proposal:null);

    const indScore = skorIndikator({
      weight: Number(ind.weight),
      target: Number(ind.target),
      direction: ind.direction,
      realisasi: val !== null ? Number(val) : null,
    });

    const wScore = indScore !== null ? (indScore * Number(ind.weight)) / 100 : 0;
    const targetNum = Number(ind.target);
    const valNum = val !== null ? Number(val) : 0;

    let progressPct = 0;
    let remaining = 0;

    if (ind.direction === "max") {
      progressPct = targetNum > 0 ? Math.min(100, Math.round((valNum / targetNum) * 100)) : 0;
      remaining = Math.max(0, targetNum - valNum);
    } else {
      // Indikator minimal (mis. revisi / komplain)
      progressPct = valNum <= targetNum ? 100 : Math.max(0, Math.round((targetNum / valNum) * 100));
      remaining = valNum > targetNum ? valNum - targetNum : 0;
    }

    if(val===null){progressPct=0;remaining=0;}
    let status: "tercapai" | "berjalan" | "kurang" | "kosong" = "berjalan";
    if (val === null) {
      status = "kosong";
    } else if (progressPct >= 100) {
      status = "tercapai";
    } else if (progressPct < 70) {
      status = "kurang";
    }

    return {
      indicatorId: ind.id,
      name: ind.name,
      weight: Number(ind.weight),
      target: targetNum,
      unit: ind.unit || "satuan",
      direction: ind.direction,
      realisasi: val !== null ? Number(val) : null,
      score: indScore !== null ? Math.round(indScore * 10) / 10 : null,
      weightedScore: Math.round(wScore * 10) / 10,
      progressPct,
      remaining,
      status,
    };
  });

  const skorInput = indicators.map((ind) => {
    const r = realisasiList.find((x) => x.indicator_id === ind.id);
    return {
      weight: Number(ind.weight),
      target: Number(ind.target),
      direction: ind.direction,
      realisasi: sourceContext?.active?(isCurrentValidation(ind,sourceContext.role,r,usulan[ind.id],true)?Number(r!.nilai):null):r?.nilai != null ? Number(r.nilai) : Number.isFinite(usulan[ind.id]?.nilai) ? usulan[ind.id].nilai : null,
    };
  });

  const totalScore = indicators.length > 0 && (!sourceContext?.active||skorInput.some(i=>i.realisasi!==null&&i.weight>0)) ? skorKpi(skorInput) : null;

  return { progress: progressList, overallScore: totalScore };
}

/**
 * Memuat data fixture untuk Staff Dashboard (Data Contoh Pribadi).
 * Default ke Anggota A (Content Creator) atau memberId yang ditentukan.
 */
export function loadStaffFixture(memberId: string = "m-a"): StaffDashboardData {
  const profile = MEMBERS.find((m) => m.id === memberId) ?? MEMBERS[0];
  const team = TEAMS.find((t) => t.id === profile.team_id) ?? null;
  const stat = memberStat(profile);

  // Ambil semua to-do member ini
  const myTodos = TODOS.filter((t) => t.user_id === profile.id);
  const todayTodos = myTodos
    .filter((t) => t.date === TODAY)
    .sort((a, b) => (a.done === b.done ? (a.sort_order ?? 0) - (b.sort_order ?? 0) : a.done ? 1 : -1));

  const upcomingDeadlines = myTodos
    .filter((t) => !t.done && t.deadline && t.deadline >= TODAY)
    .sort((a, b) => (a.deadline! > b.deadline! ? 1 : -1))
    .slice(0, 5);

  const pendingOutputs = myTodos
    .filter((t) => t.done && (t.approval === "menunggu" || t.approval === "ditolak"))
    .slice(0, 5);

  const memberKpi = KPI.filter((k) => k.user_id === profile.id);
  const memberReal = KPI_REAL.filter((r) => r.user_id === profile.id);

  const { progress: kpiProgress, overallScore } = calculateKpiProgress(memberKpi, memberReal);

  const todayReport = stat.todayReport;
  const todayDone = stat.todayDone;
  const todayTotal = stat.todayTotal;
  const todayProgressPct = todayTotal > 0 ? Math.round((todayDone / todayTotal) * 100) : 0;

  const summary: StaffPersonalSummary = {
    todayDone,
    todayTotal,
    todayProgressPct,
    periodDone: stat.periodDone,
    periodTotal: stat.periodTotal,
    discipline: stat.discipline,
    onTimeReports: stat.onTime,
    expectedReports: stat.expected,
    outputsTotal: stat.outputs,
    approvedOutputs: stat.approved,
    pendingApprovals: myTodos.filter((t) => t.done && t.approval === "menunggu").length,
    rejectedOutputs: myTodos.filter((t) => t.done && t.approval === "ditolak").length,
    overallKpiScore: overallScore,
  };

  const insights = generateStaffInsights({
    today: TODAY,
    nowTime: "16:45 WIB",
    isPastDeadline: true,
    todayReport,
    summary,
    todayTodos,
    upcomingDeadlines,
    pendingOutputs,
    kpiProgress,
  });

  return {
    profile,
    team,
    period: PERIOD,
    today: TODAY,
    nowTime: "16:45 WIB",
    isPastDeadline: true,
    todayReport,
    summary,
    todayTodos,
    upcomingDeadlines,
    pendingOutputs,
    kpiProgress,
    days: stat.days,
    workdays: WORKDAYS,
    elapsed: ELAPSED,
    insights,
    isFixture: true,
    fixtureMemberId: profile.id,
  };
}

/**
 * Data loader murni dan aman untuk Staff Dashboard Live (Real Data dari database).
 * Menjalankan kueri read-only (TIDAK menjalankan carry_over_todos atau mutasi apa pun).
 * Membatasi data HANYA untuk pengguna yang sedang login (profile.id).
 */
export async function loadStaffLiveDashboard(
  supabase: SupabaseClient,
  currentUser: Profile
): Promise<StaffDashboardResult> {
  try {
    const today = todayWib();
    const now = nowWib();
    const nowTimeText = `${String(now.h).padStart(2, "0")}:${String(now.m).padStart(2, "0")} WIB`;
    const isPastDeadline = now.minutes >= REPORT_DEADLINE_MIN;

    // 1. Ambil metadata dasar secara paralel
    const [periodRes, teamsRes] = await Promise.all([
      supabase.from("periods").select("*").eq("status", "berjalan").maybeSingle<Period>(),
      supabase.from("teams").select("*").returns<Team[]>(),
    ]);

    if (periodRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat periode: ${periodRes.error.message}` };
    }

    const period = periodRes.data ?? null;
    const teams = teamsRes.data ?? [];
    const team = teams.find((t) => t.id === currentUser.team_id) ?? null;

    const start = period?.start_date ?? today;
    const end = period?.end_date ?? today;
    const workdays = workdaysBetween(start, end);
    const elapsed = workdays.filter((d) => d <= today);
    const closed = elapsed.filter((d) => d < today);

    // 2. Ambil data spesifik staf secara paralel
    const [todosRes, reportsRes, kpiRes] = await Promise.all([
      supabase
        .from("todos")
        .select("*")
        .eq("user_id", currentUser.id)
        .gte("date", start)
        .lte("date", end)
        .returns<Todo[]>(),
      supabase
        .from("daily_reports")
        .select("*")
        .eq("user_id", currentUser.id)
        .gte("date", start)
        .lte("date", end)
        .returns<DailyReport[]>(),
      period
        ? supabase
            .from("kpi_indicators")
            .select("*")
            .eq("user_id", currentUser.id)
            .eq("period_id", period.id)
            .order("sort_order")
            .returns<KpiIndicator[]>()
        : Promise.resolve({ data: [] as KpiIndicator[], error: null }),
    ]);

    if (todosRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat to-do: ${todosRes.error.message}` };
    }
    if (reportsRes.error) {
      return { success: false, code: "DB_ERROR", error: `Gagal memuat laporan: ${reportsRes.error.message}` };
    }

    const allTodos = (todosRes.data ?? []) as Todo[];
    const allReports = (reportsRes.data ?? []) as DailyReport[];
    const storedIndicators = (kpiRes.data ?? []) as KpiIndicator[];
    if(kpiRes.error)throw Error(kpiRes.error.message);
    const baseline=storedIndicators.some(isFollowerTarget)?await loadFollowerBaseline(supabase,period):null;
    const indicators=applyEffectiveWeights(storedIndicators.map(i=>effectiveFollowerTarget(i,baseline)),await loadEffectiveWeights(supabase,period?.id));

    // 3. Ambil realisasi KPI jika ada indikator
    let realisasiList: KpiRealisasi[] = [];
    if (indicators.length > 0) {
      const indIds = indicators.map((i) => i.id);
      const { data: realData,error: realError } = await supabase
        .from("kpi_realisasi")
        .select("*")
        .in("indicator_id", indIds)
        .returns<KpiRealisasi[]>();
      if(realError)throw Error(realError.message);
      realisasiList = realData ?? [];
    }

    // 4. Hitung to-do hari ini
    const todayTodos = allTodos
      .filter((t) => t.date === today)
      .sort((a, b) => (a.done === b.done ? (a.sort_order ?? 0) - (b.sort_order ?? 0) : a.done ? 1 : -1));

    const todayDone = todayTodos.filter((t) => t.done).length;
    const todayTotal = todayTodos.length;
    const todayProgressPct = todayTotal > 0 ? Math.round((todayDone / todayTotal) * 100) : 0;

    const upcomingDeadlines = allTodos
      .filter((t) => !t.done && t.deadline && t.deadline >= today)
      .sort((a, b) => (a.deadline! > b.deadline! ? 1 : -1))
      .slice(0, 5);

    const pendingOutputs = allTodos
      .filter((t) => t.done && (t.approval === "menunggu" || t.approval === "ditolak"))
      .slice(0, 5);

    // 5. Hitung kedisiplinan pelaporan
    const todayReport = allReports.find((r) => r.date === today) ?? null;
    const absences = await loadAbsences(supabase, [currentUser.id], start, end);
    const onTimeReports = allReports.filter((r) => r.on_time && elapsed.includes(r.date)).length;
    // Hari tidak masuk (tanpa laporan) tidak dihitung wajib lapor.
    const offClosed = closed.filter((d) => !allReports.some((r) => r.date === d) && absenceOn(absences, currentUser.id, d)).length;
    const expectedReports = closed.length - offClosed + (todayReport ? 1 : 0);
    const discipline =
      expectedReports > 0 ? Math.round((onTimeReports / expectedReports) * 100) : 100;

    const days: StaffDashboardData["days"] = {};
    for (const d of workdays) {
      const r = allReports.find((x) => x.date === d);
      const off = r ? null : absenceOn(absences, currentUser.id, d);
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

    // 6. Hitung output
    const outputs = allTodos.filter((t) => t.done && !!t.output_type);
    const approvedOutputs = outputs.filter((t) => t.approval === "disetujui").length;
    const pendingApprovals = outputs.filter((t) => t.approval === "menunggu").length;
    const rejectedOutputs = outputs.filter((t) => t.approval === "ditolak").length;

    // 7. Hitung KPI dinamis
    const {usulan,staleIds}=await loadKpiProposals(supabase,currentUser,period,indicators,false);
    const { progress: kpiProgress, overallScore } = calculateKpiProgress(indicators, realisasiList.map(r=>({...r,source_stale:staleIds.has(r.indicator_id)})),usulan,{role:currentUser.role,active:activeSourceRules(period)});

    const summary: StaffPersonalSummary = {
      todayDone,
      todayTotal,
      todayProgressPct,
      periodDone: allTodos.filter((t) => t.done).length,
      periodTotal: allTodos.length,
      discipline,
      onTimeReports,
      expectedReports,
      outputsTotal: outputs.length,
      approvedOutputs,
      pendingApprovals,
      rejectedOutputs,
      overallKpiScore: overallScore,
    };

    // 8. Wawasan deterministik staf
    const insights = generateStaffInsights({
      today,
      nowTime: nowTimeText,
      isPastDeadline,
      todayReport,
      absentToday: todayReport ? null : absenceOn(absences, currentUser.id, today)?.kind ?? null,
      summary,
      todayTodos,
      upcomingDeadlines,
      pendingOutputs,
      kpiProgress,
    });

    return {
      success: true,
      data: {
        profile: currentUser,
        team,
        period,
        today,
        nowTime: nowTimeText,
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
        isFixture: false,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, code: "DB_ERROR", error: `Kesalahan memuat dashboard staf: ${msg}` };
  }
}
