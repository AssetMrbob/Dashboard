/**
 * Hitungan untuk prototipe. Rumusnya SAMA dengan src/lib/dashboard.ts (loadDashboard, disciplineTone,
 * disciplineLabel); di sini disalin karena file itu khusus server. Tidak ada rumus KPI baru.
 */
import type { DailyReport, Profile } from "@/lib/types";
import { ELAPSED, MEMBERS, REPORTS, TEAMS, TODAY, TODOS, WORKDAYS, type FxTodo } from "./fixtures";

/** sakit/izin/cuti = tercatat tidak masuk (tidak dihitung wajib lapor). */
export type DayStatus = "tepat" | "telat" | "kosong" | "hari-ini" | "nanti" | "sakit" | "izin" | "cuti";
export type MemberStat = {
  profile: Profile; teamName: string; teamSlug: string;
  todayDone: number; todayTotal: number; todayReport: DailyReport | null; absentToday?: "sakit" | "izin" | "cuti" | null;
  periodDone: number; periodTotal: number; outputs: number; approved: number; ideas: number;
  onTime: number; expected: number; discipline: number; days: Record<string, DayStatus>;
};

const closed = ELAPSED.filter((d) => d < TODAY);
const isOutputDone = (t: FxTodo) => t.done && !!t.output_type;

export function memberStat(m: Profile): MemberStat {
  const mine = TODOS.filter((t) => t.user_id === m.id);
  const reps = REPORTS.filter((r) => r.user_id === m.id);
  const today = mine.filter((t) => t.date === TODAY);
  const days: Record<string, DayStatus> = {};
  for (const d of WORKDAYS) {
    const r = reps.find((x) => x.date === d);
    days[d] = r ? (r.on_time ? "tepat" : "telat") : d === TODAY ? "hari-ini" : d > TODAY ? "nanti" : "kosong";
  }
  const onTime = reps.filter((r) => r.on_time && ELAPSED.includes(r.date)).length;
  const expected = closed.length + (reps.some((r) => r.date === TODAY) ? 1 : 0);
  const team = TEAMS.find((t) => t.id === m.team_id)!;
  return {
    profile: m, teamName: team.name, teamSlug: team.slug,
    todayDone: today.filter((t) => t.done).length, todayTotal: today.length,
    todayReport: reps.find((r) => r.date === TODAY) ?? null,
    periodDone: mine.filter((t) => t.done).length, periodTotal: mine.length,
    outputs: mine.filter(isOutputDone).length, approved: mine.filter((t) => isOutputDone(t) && t.approval === "disetujui").length,
    ideas: mine.filter((t) => t.is_idea).length,
    onTime, expected, discipline: expected ? Math.round((onTime / expected) * 100) : 100, days,
  };
}

export const STATS = MEMBERS.map(memberStat);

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

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function summarize(stats: MemberStat[]) {
  return {
    members: stats.length,
    sent: stats.filter((s) => s.todayReport).length,
    onTimeToday: stats.filter((s) => s.todayReport?.on_time).length,
    lateToday: stats.filter((s) => s.todayReport && !s.todayReport.on_time).length,
    missingToday: stats.filter((s) => !s.todayReport && !s.absentToday).length,
    todayDone: sum(stats.map((s) => s.todayDone)), todayTotal: sum(stats.map((s) => s.todayTotal)),
    periodDone: sum(stats.map((s) => s.periodDone)), periodTotal: sum(stats.map((s) => s.periodTotal)),
    outputs: sum(stats.map((s) => s.outputs)), approved: sum(stats.map((s) => s.approved)), ideas: sum(stats.map((s) => s.ideas)),
    discipline: avg(stats.map((s) => s.discipline)),
  };
}
export const ALL = summarize(STATS);
export const TEAM_SUMMARY = TEAMS.map((t) => ({ team: t, stats: STATS.filter((s) => s.profile.team_id === t.id), ...summarize(STATS.filter((s) => s.profile.team_id === t.id)) }));

/** Ritme harian (sama dengan trend di loadDashboard). */
export function trend(userIds: string[] = MEMBERS.map((m) => m.id)) {
  return ELAPSED.map((day) => {
    const ts = TODOS.filter((t) => t.date === day && userIds.includes(t.user_id));
    const rs = REPORTS.filter((r) => r.date === day && userIds.includes(r.user_id));
    return { day, done: ts.filter((t) => t.done).length, total: ts.length, reports: rs.length, onTime: rs.filter((r) => r.on_time).length, expected: userIds.length };
  });
}

export const PENDING = TODOS.filter((t) => t.done && t.approval === "menunggu");
export const OUTPUTS = TODOS.filter(isOutputDone);
export const IDEAS = TODOS.filter((t) => t.is_idea);
export const memberById = (id: string) => STATS.find((s) => s.profile.id === id)!;

export type ActivityItem = { at: string; user_id: string; kind: "todo" | "laporan" | "acc"; title: string; meta: string };
export const ACTIVITY: ActivityItem[] = [
  ...REPORTS.map((r) => ({ at: r.submitted_at, user_id: r.user_id, kind: "laporan" as const, title: "Laporan harian", meta: r.on_time ? "Tepat waktu" : "Terlambat" })),
  ...TODOS.filter((t) => t.done && t.done_at).map((t) => ({ at: t.done_at!, user_id: t.user_id, kind: "todo" as const, title: t.title, meta: t.output_type ?? "" })),
  ...OUTPUTS.filter((t) => t.approval === "disetujui" || t.approval === "ditolak").map((t) => ({ at: t.done_at!.replace(/T(\d\d)/, (_, h) => `T${String(Math.min(19, Number(h) + 2)).padStart(2, "0")}`), user_id: t.user_id, kind: "acc" as const, title: t.title, meta: t.approval === "disetujui" ? "disetujui" : "ditolak" })),
].filter((a) => a.at <= "2026-11-30T16:45:00+07:00").sort((a, b) => (a.at < b.at ? 1 : -1));

/** Format WIB 24 jam "16:41" dari timestamp. */
export function hhmm(isoStr: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(isoStr));
}
export function minutesLate(isoStr: string) {
  const [h, m] = hhmm(isoStr).split(":").map(Number);
  return Math.max(0, h * 60 + m - (16 * 60 + 30));
}
export function dayLabel(d: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat("id-ID", { ...opts, timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));
}
