import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DailyReport, Period, Profile, Team } from "@/lib/types";
import { todayWib, workdaysBetween } from "@/lib/date";

type DailyRow = { user_id: string; day: string; todos_total: number; todos_done: number; outputs_done: number; outputs_approved: number; ideas: number };
type ReportRow = Pick<DailyReport, "user_id" | "date" | "on_time" | "submitted_at" | "notes" | "problems" | "todo_summary">;
export type Activity = { at: string; user_id: string; kind: "todo" | "laporan" | "acc" | "project"; title: string; meta: string };

export type DayPoint = { day: string; done: number; total: number; reports: number; onTime: number; expected: number };
export type MemberStat = {
  id: string; nickname: string; job: string; avatar: string | null; teamSlug: string | null; teamName: string;
  todayDone: number; todayTotal: number; todayReport: ReportRow | null;
  periodDone: number; periodTotal: number; outputs: number; approved: number; ideas: number;
  reported: number; onTime: number; expected: number; discipline: number; // % hari kerja berjalan dengan laporan tepat waktu
  days: Record<string, "tepat" | "telat" | "kosong" | "hari-ini" | "nanti">;
  spark: number[];
};

export async function loadDashboard(supabase: SupabaseClient, members: Profile[], teams: Team[]) {
  const today = todayWib();
  const { data: period, error: periodError } = await supabase.from("periods").select("*").eq("status", "berjalan").maybeSingle<Period>();
  if (periodError) throw new Error(`Gagal memuat periode: ${periodError.message}`);
  const start = period?.start_date ?? today;
  const end = period?.end_date ?? today;
  const workdays = workdaysBetween(start, end);
  const elapsed = workdays.filter((d) => d <= today);
  const closed = elapsed.filter((d) => d < today); // hari yang sudah lewat
  const ids = members.map((m) => m.id);

  const [dailyRes, reportsRes, activityRes, pendingRes] = await Promise.all([
    supabase.rpc("dash_daily", { p_start: start, p_end: end }),
    supabase.from("daily_reports").select("user_id, date, on_time, submitted_at, notes, problems, todo_summary")
      .in("user_id", ids).gte("date", start).lte("date", end).returns<ReportRow[]>(),
    supabase.rpc("dash_activity", { p_limit: 30 }),
    supabase.from("todos").select("id", { count: "exact", head: true }).eq("approval", "menunggu").eq("done", true),
  ]);
  for (const [r, k] of [[dailyRes, "statistik harian"], [reportsRes, "laporan"], [activityRes, "aktivitas"], [pendingRes, "to-do menunggu ACC"]] as const) {
    if (r.error) throw new Error(`Gagal memuat ${k}: ${r.error.message}`);
  }
  const daily = dailyRes.data, reports = reportsRes.data, activity = activityRes.data, pending = pendingRes.count;
  const rows = ((daily ?? []) as DailyRow[]).filter((r) => ids.includes(r.user_id));
  const reps = reports ?? [];

  const stats: MemberStat[] = members.map((m) => {
    const mine = rows.filter((r) => r.user_id === m.id);
    const myReps = reps.filter((r) => r.user_id === m.id);
    const t = mine.find((r) => r.day === today);
    const days: MemberStat["days"] = {};
    for (const d of workdays) {
      const r = myReps.find((x) => x.date === d);
      days[d] = r ? (r.on_time ? "tepat" : "telat") : d === today ? "hari-ini" : d > today ? "nanti" : "kosong";
    }
    const onTime = myReps.filter((r) => r.on_time && elapsed.includes(r.date)).length;
    const base = closed.length + (myReps.some((r) => r.date === today) ? 1 : 0);
    return {
      id: m.id, nickname: m.nickname, job: m.job_title, avatar: m.avatar_url,
      teamSlug: teams.find((x) => x.id === m.team_id)?.slug ?? null,
      teamName: teams.find((x) => x.id === m.team_id)?.name ?? "Semua",
      todayDone: t?.todos_done ?? 0, todayTotal: t?.todos_total ?? 0,
      todayReport: myReps.find((r) => r.date === today) ?? null,
      periodDone: mine.reduce((s, r) => s + r.todos_done, 0),
      periodTotal: mine.reduce((s, r) => s + r.todos_total, 0),
      outputs: mine.reduce((s, r) => s + r.outputs_done, 0),
      approved: mine.reduce((s, r) => s + r.outputs_approved, 0),
      ideas: mine.reduce((s, r) => s + r.ideas, 0),
      reported: myReps.filter((r) => elapsed.includes(r.date)).length,
      onTime,
      expected: base,
      discipline: base ? Math.round((onTime / base) * 100) : 100,
      days,
      spark: elapsed.slice(-10).map((d) => mine.find((r) => r.day === d)?.todos_done ?? 0),
    };
  });

  const trend: DayPoint[] = workdays.map((d) => {
    const dayRows = rows.filter((r) => r.day === d);
    const dayReps = reps.filter((r) => r.date === d);
    return {
      day: d,
      done: dayRows.reduce((s, r) => s + r.todos_done, 0),
      total: dayRows.reduce((s, r) => s + r.todos_total, 0),
      reports: dayReps.length,
      onTime: dayReps.filter((r) => r.on_time).length,
      expected: members.length,
    };
  });

  return { today, period: period ?? null, workdays, elapsed, stats, trend, activity: ((activity ?? []) as Activity[]).filter((a) => ids.includes(a.user_id)).slice(0, 8), pending: pending ?? 0 };
}

export function disciplineTone(p: number): "good" | "info" | "warn" | "bad" {
  if (p >= 100) return "good";
  if (p >= 80) return "info";
  if (p >= 60) return "warn";
  return "bad";
}
export function disciplineLabel(p: number) {
  if (p >= 100) return "Sempurna";
  if (p >= 80) return "Baik";
  if (p >= 60) return "Perlu dijaga";
  return "Kurang";
}
