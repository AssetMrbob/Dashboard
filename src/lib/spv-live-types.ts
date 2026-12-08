import type { DailyReport, Period, Profile, Team, Todo } from "@/lib/types";
import type { Insight } from "@/components/spv3/insights";
import type { Absence, AbsenceKind } from "@/lib/absences";

/** sakit/izin/cuti = tercatat tidak masuk (tidak dihitung wajib lapor). */
export type DayStatus = "tepat" | "telat" | "kosong" | "hari-ini" | "nanti" | AbsenceKind;

export interface SpvMemberStat {
  id: string;
  profile: Profile;
  nickname: string;
  job: string;
  avatar: string | null;
  teamId: string | null;
  teamSlug: string | null;
  teamName: string;
  todayDone: number;
  todayTotal: number;
  todayReport: DailyReport | null;
  /** Tercatat tidak masuk hari ini (dan belum lapor). */
  absentToday?: AbsenceKind | null;
  periodDone: number;
  periodTotal: number;
  outputs: number;
  approved: number;
  ideas: number;
  reported: number;
  onTime: number;
  expected: number;
  discipline: number; // persentase 0-100
  days: Record<string, DayStatus>;
  spark: number[];
}

export interface SpvSummary {
  members: number;
  sent: number;
  onTimeToday: number;
  lateToday: number;
  missingToday: number;
  todayDone: number;
  todayTotal: number;
  periodDone: number;
  periodTotal: number;
  outputs: number;
  approved: number;
  ideas: number;
  discipline: number; // rata-rata disiplin tim (0-100)
}

export interface SpvTeamSummary {
  team: Team;
  stats: SpvMemberStat[];
  summary: SpvSummary;
}

export interface SpvDayPoint {
  day: string;
  done: number;
  total: number;
  reports: number;
  onTime: number;
  expected: number;
}

export interface SpvOutputSlice {
  key: string;
  label: string;
  value: number;
  color: string;
}

export interface SpvActivityItem {
  at: string;
  user_id: string;
  kind: "todo" | "laporan" | "acc" | "project";
  title: string;
  meta: string;
}

export interface SpvDashboardData {
  isLive: true;
  today: string;
  nowTimeText: string;
  isPastDeadline: boolean;
  period: Period | null;
  workdays: string[];
  elapsed: string[];
  closed: string[];
  teams: Team[];
  members: Profile[];
  stats: SpvMemberStat[];
  summary: SpvSummary;
  teamSummaries: SpvTeamSummary[];
  trend: SpvDayPoint[];
  outputSlices: SpvOutputSlice[];
  pendingTodos: Todo[];
  rawTodos: Todo[];
  rawReports: DailyReport[];
  absences?: Absence[];
  activity: SpvActivityItem[];
  insights: Insight[];
}

export type SpvDashboardResult =
  | { success: true; data: SpvDashboardData }
  | {
      success: false;
      error: string;
      code: "NO_CREDENTIALS" | "AUTH_FAILED" | "DB_ERROR" | "NOT_AUTHORIZED";
      details?: string;
    };
