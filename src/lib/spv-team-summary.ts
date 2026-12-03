import type { SpvTeamSummary } from "@/lib/spv-live-types";

/** Shape consumed by the shared SPV detail panels. */
export function flattenSpvTeamSummaries(items: SpvTeamSummary[]) {
  return items.map(({ team, stats, summary }) => ({
    team,
    stats: stats.map((member) => ({ ...member, teamSlug: member.teamSlug ?? team.slug })),
    ...summary,
  }));
}

export function teamDetailMeta(id: string, data: {
  teamSummaries: { team: { id: string; name: string }; members: number }[];
  teams: { id: string; name: string }[];
  members: { team_id: string | null }[];
}) {
  const summary = data.teamSummaries.find((item) => item.team.id === id);
  const name = summary?.team.name ?? data.teams.find((team) => team.id === id)?.name ?? "";
  const count = summary?.members ?? data.members.filter((member) => member.team_id === id).length;
  return { title: `Tim ${name}`, description: `${count} anggota · periode berjalan` };
}
