/** Linked KPI rules effective from the 8 Dec 2026 period; older periods retain their rules. */
export const LINKED_KPI_START = "2026-12-08";
export const usesLinkedKpi = (start: string) => start >= LINKED_KPI_START;

export type SocialKpiPost = {
  platform: string; format: string | null; pic_id: string | null;
  views: number; viewsAvailable?: boolean; engagement_rate: number; engagementAvailable?: boolean;
};

/** Equal-weight mean within each platform. No mixing Instagram and TikTok ER baselines. */
export function socialWinning<T extends SocialKpiPost>(all: T[], scope: T[]): T[] | null {
  const platforms = ["instagram", "tiktok"];
  const rows = all.filter(p => platforms.includes(p.platform));
  const eligible = scope.filter(p => platforms.includes(p.platform));
  if (!eligible.length) return null;
  const mean = new Map<string, number>();
  for (const platform of platforms) {
    const group = rows.filter(p => p.platform === platform);
    if (group.length && group.every(p => p.engagementAvailable !== false && Number.isFinite(p.engagement_rate) && p.engagement_rate >= 0)) {
      const avg = group.reduce((sum, p) => sum + p.engagement_rate, 0) / group.length;
      if (avg > 0) mean.set(platform, avg);
    }
  }
  const outcome = eligible.map(p => {
    const hasViews = p.viewsAvailable !== false && Number.isFinite(p.views) && p.views >= 0;
    const avg = mean.get(p.platform);
    const hasER = avg !== undefined && p.engagementAvailable !== false && Number.isFinite(p.engagement_rate) && p.engagement_rate >= 0;
    const win = (hasViews && p.views > (p.platform === "instagram" ? 30000 : 100000)) || (hasER && p.engagement_rate >= 2 * avg!);
    if (win) return true;
    // All-zero measured ER has no meaningful 2x threshold; views still decide.
    const erKnown = hasER || (p.engagementAvailable !== false && rows.filter(x => x.platform === p.platform).every(x => x.engagementAvailable !== false && x.engagement_rate === 0));
    return hasViews && erKnown ? false : null;
  });
  return outcome.some(v => v === null) ? null : eligible.filter((_, i) => outcome[i]);
}

export function engagementPassRate(posts: SocialKpiPost[]): number | null {
  if (!posts.length || posts.some(p => p.engagementAvailable === false || !Number.isFinite(p.engagement_rate) || p.engagement_rate < 0)) return null;
  return Math.round(posts.filter(p => p.engagement_rate >= 4).length / posts.length * 1000) / 10;
}

export function meanScore(values: (number | null)[]): number | null {
  if (!values.length || values.some(v => v === null || !Number.isFinite(v))) return null;
  return Math.round(values.reduce<number>((s, v) => s + v!, 0) / values.length * 10) / 10;
}

/** A verified publication date (not ad first delivery) and explicit leader approval are required.
 * The same creative must have a stable content identity across campaigns/ad IDs.
 */
export type FreshAd = { contentId: string; originalPublishedDate: string | null; leaderConfirmedFresh: boolean; leaderMarkedWinning: boolean; creatorId: string | null; editorId: string | null };
export function freshWinningAds(rows: FreshAd[], start: string, end: string, staffId?: string): number {
  return new Set(rows.filter(r => r.contentId && r.leaderConfirmedFresh && r.leaderMarkedWinning &&
    r.originalPublishedDate !== null && r.originalPublishedDate >= start && r.originalPublishedDate <= end &&
    (r.creatorId || r.editorId) && (!staffId || r.creatorId === staffId || r.editorId === staffId)).map(r => r.contentId)).size;
}
