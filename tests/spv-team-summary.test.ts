import { describe, expect, it } from "vitest";
import { flattenSpvTeamSummaries, teamDetailMeta } from "@/lib/spv-team-summary";
import type { SpvTeamSummary } from "@/lib/spv-live-types";

describe("SPV live team summary adapter", () => {
  it("exposes live counters directly to shared detail panels", () => {
    const items = [{
      team: { id: "team-live", slug: "sosmed", name: "Sosmed", leader_id: null },
      stats: [],
      summary: {
        members: 5, sent: 2, onTimeToday: 2, lateToday: 0, missingToday: 3,
        todayDone: 4, todayTotal: 6, periodDone: 20, periodTotal: 24,
        outputs: 8, approved: 7, ideas: 1, discipline: 80,
      },
    }] as SpvTeamSummary[];

    const [result] = flattenSpvTeamSummaries(items);
    expect(result.team.name).toBe("Sosmed");
    expect(result.members).toBe(5);
    expect(result.discipline).toBe(80);
    expect(result.todayDone).toBe(4);
    expect(result.stats).toEqual([]);
    expect("summary" in result).toBe(false);
  });

  it("resolves modal title and count for a live team ID absent from fixtures", () => {
    const team = { id: "database-team-id", name: "Sosmed" };
    expect(teamDetailMeta(team.id, {
      teamSummaries: [{ team, members: 5 }],
      teams: [team],
      members: [],
    })).toEqual({ title: "Tim Sosmed", description: "5 anggota · periode berjalan" });
  });
});
