import { describe, expect, it } from "vitest";
import { generateStaffInsights } from "@/lib/staff-insights";
import type { StaffPersonalSummary } from "@/lib/staff-types";
import type { Todo } from "@/lib/types";

const summary: StaffPersonalSummary = {
  todayDone: 0,
  todayTotal: 0,
  todayProgressPct: 0,
  periodDone: 0,
  periodTotal: 0,
  discipline: 0,
  onTimeReports: 0,
  expectedReports: 0,
  outputsTotal: 0,
  approvedOutputs: 0,
  pendingApprovals: 0,
  rejectedOutputs: 1,
  overallKpiScore: null,
};

describe("staff preview action destinations", () => {
  it("does not present a read-only report as a submission action", () => {
    const insights = generateStaffInsights({
      today: "2026-12-02",
      nowTime: "19:30 WIB",
      isPastDeadline: true,
      todayReport: null,
      summary,
      todayTodos: [],
      upcomingDeadlines: [],
      pendingOutputs: [],
      kpiProgress: [],
    });
    expect(insights.find((item) => item.id === "staff-report-late")).toMatchObject({
      actionHref: "/laporan",
      actionLabel: "Lihat Pratinjau Laporan",
    });
  });

  it("keeps the rejected-output action on a route supported by preview navigation", () => {
    const insights = generateStaffInsights({
      today: "2026-12-02",
      nowTime: "19:30 WIB",
      isPastDeadline: true,
      todayReport: null,
      summary,
      todayTodos: [],
      upcomingDeadlines: [],
      pendingOutputs: [{ approval: "ditolak" } as Todo],
      kpiProgress: [],
    });
    expect(insights.find((item) => item.id === "staff-rejected-output")).toMatchObject({
      actionHref: "/todo",
      actionLabel: "Lihat To-do",
    });
  });
});
