"use client";
import type { Absence } from "@/lib/absences";

import * as React from "react";
import type { DailyReport, Period, Profile, Team, Todo } from "@/lib/types";
import type { Insight } from "./insights";
import type { MemberStat } from "./stats";
import type { Slice } from "./charts";
import {
  ELAPSED,
  MEMBERS,
  REPORTS,
  TEAMS,
  TODAY,
  TODOS,
  WORKDAYS,
  type FxTodo,
} from "./fixtures";
import {
  ALL,
  OUTPUTS,
  PENDING,
  STATS,
  TEAM_SUMMARY,
  trend as fixtureTrend,
} from "./stats";
import { INSIGHTS } from "./insights";
import { outputSlices as fixtureOutputSlices } from "./output-slices";

export type SpvDayPoint = ReturnType<typeof fixtureTrend>[number];
export type SpvTeamSummaryItem = (typeof TEAM_SUMMARY)[number];
export type SpvActivityItem = {
  at: string;
  user_id: string;
  kind: "todo" | "laporan" | "acc" | "project";
  title: string;
  meta: string;
};

export interface SpvDataContextValue {
  isLive: boolean;
  today: string;
  nowTimeText: string;
  isPastDeadline: boolean;
  period: Period | null;
  workdays: string[];
  elapsed: string[];
  closed: string[];
  teams: Team[];
  members: Profile[];
  stats: MemberStat[];
  summary: typeof ALL;
  teamSummaries: SpvTeamSummaryItem[];
  trend: SpvDayPoint[];
  outputSlices: Slice[];
  pendingTodos: Todo[];
  rawTodos: Todo[];
  rawReports: DailyReport[];
  absences?: Absence[];
  activity: SpvActivityItem[];
  insights: Insight[];
}

const defaultFixtureContext: SpvDataContextValue = {
  isLive: false,
  today: TODAY,
  nowTimeText: "16:45 WIB",
  isPastDeadline: true,
  period: { id: "p-fixture", start_date: "2026-11-10", end_date: "2026-12-07", status: "berjalan" },
  workdays: WORKDAYS,
  elapsed: ELAPSED,
  closed: ELAPSED.filter((d: string) => d < TODAY),
  teams: TEAMS,
  members: MEMBERS,
  stats: STATS,
  summary: ALL,
  teamSummaries: TEAM_SUMMARY,
  trend: fixtureTrend(),
  outputSlices: fixtureOutputSlices(),
  pendingTodos: PENDING as unknown as Todo[],
  rawTodos: TODOS as unknown as Todo[],
  rawReports: REPORTS,
  activity: [
    ...REPORTS.map((r: DailyReport) => ({
      at: r.submitted_at,
      user_id: r.user_id,
      kind: "laporan" as const,
      title: "Laporan harian",
      meta: r.on_time ? "Tepat waktu" : "Terlambat",
    })),
  ],
  insights: INSIGHTS,
};

const SpvDataContext = React.createContext<SpvDataContextValue>(defaultFixtureContext);

export function SpvDataProvider({
  value,
  children,
}: {
  value?: Partial<SpvDataContextValue>;
  children: React.ReactNode;
}) {
  return (
    <SpvDataContext.Provider value={value ? { ...defaultFixtureContext, ...value } : defaultFixtureContext}>
      {children}
    </SpvDataContext.Provider>
  );
}

export function useSpvData() {
  return React.useContext(SpvDataContext);
}
