import type { DailyReport, Period, Team, Todo } from "@/lib/types";
import type {
  SpvActivityItem,
  SpvDayPoint,
  SpvMemberStat,
  SpvSummary,
} from "@/lib/spv-live-types";
import type { Insight } from "@/components/spv3/insights";
import type { Slice } from "@/components/spv3/charts";

export interface LeaderDashboardData {
  team: Team;
  period: Period | null;
  today: string;
  nowTime: string;
  isPastDeadline: boolean;
  workdays: string[];
  elapsed: string[];
  rawReports: DailyReport[];
  /** Catatan sakit/izin/cuti dalam periode (opsional). */
  absences?: import("@/lib/absences").Absence[];
  summary: SpvSummary;
  members: SpvMemberStat[];
  trend: SpvDayPoint[];
  outputSlices: Slice[];
  pending: Todo[];
  /** To-do periode berjalan anggota tim (untuk rincian To-do hari ini). */
  rawTodos?: Todo[];
  activity: SpvActivityItem[];
  insights: Insight[];
  isFixture: boolean;
  fixtureTeamSlug?: "sosmed" | "marketing";
}

export type LeaderDashboardResult =
  | { success: true; data: LeaderDashboardData }
  | { success: false; code: "NOT_AUTHORIZED" | "NO_TEAM" | "DB_ERROR"; error: string };
