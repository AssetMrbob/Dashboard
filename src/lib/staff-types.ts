import type { DailyReport, Period, Profile, Team, Todo } from "@/lib/types";
import type { DayStatus } from "./spv-live-types";

export interface StaffKpiProgress {
  indicatorId: string;
  name: string;
  weight: number;
  target: number;
  unit: string;
  direction: "max" | "min";
  realisasi: number | null;
  score: number | null; // Skor indikator (realisasi / target * 100)
  weightedScore: number; // Skor akhir berbobot
  progressPct: number; // Persentase progres untuk bar visual (0-100)
  remaining: number; // Sisa capaian untuk memenuhi target
  status: "tercapai" | "berjalan" | "kurang" | "kosong";
}

export interface StaffPersonalSummary {
  todayDone: number;
  todayTotal: number;
  todayProgressPct: number;
  periodDone: number;
  periodTotal: number;
  discipline: number;
  onTimeReports: number;
  expectedReports: number;
  outputsTotal: number;
  approvedOutputs: number;
  pendingApprovals: number;
  rejectedOutputs: number;
  overallKpiScore: number | null; // Akumulasi skor KPI resmi
}

export interface StaffInsight {
  id: string;
  title: string;
  desc: string;
  severity: "bad" | "warn" | "info";
  metric?: string;
  tag: string;
  actionHref?: string;
  actionLabel?: string;
}

export interface StaffDashboardData {
  profile: Profile;
  team: Team | null;
  period: Period | null;
  today: string;
  nowTime: string;
  isPastDeadline: boolean;
  todayReport: DailyReport | null;
  summary: StaffPersonalSummary;
  todayTodos: Todo[];
  upcomingDeadlines: Todo[];
  pendingOutputs: Todo[];
  kpiProgress: StaffKpiProgress[];
  days: Record<string, DayStatus>;
  workdays: string[];
  elapsed: string[];
  insights: StaffInsight[];
  isFixture: boolean;
  fixtureMemberId?: string;
}

export type StaffDashboardResult =
  | { success: true; data: StaffDashboardData }
  | { success: false; code: "NOT_AUTHENTICATED" | "NOT_AUTHORIZED" | "DB_ERROR"; error: string };
