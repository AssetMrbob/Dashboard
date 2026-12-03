import type { SpvTeamSummary } from "@/lib/spv-live-types";

/** Shape consumed by the shared SPV detail panels. */
export function flattenSpvTeamSummaries(items: SpvTeamSummary[]) {
  return items.map(({ team, stats, summary }) => ({
    team,
    stats: stats.map((member) => ({ ...member, teamSlug: member.teamSlug ?? team.slug })),
    ...summary,
  }));
}
