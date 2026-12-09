/** Pembantu murni untuk validasi pemetaan akun dan perbandingan Meta vs Metricool (tanpa akses jaringan/database). */
export const postKeyFromPermalink = (url: string | undefined): string | null => {
  const m = /instagram\.com\/(?:p|reels?|tv)\/([A-Za-z0-9_-]+)/i.exec(url ?? "");
  return m ? `ig:${m[1]}` : null;
};

export type MappingCheck = { ok: boolean; reasons: string[]; overlap: number; followers: { meta: number | null; metricool: number | null; diffPct: number | null } };

/** Akun Meta dianggap sama dengan Instagram Metricool jika ada postingan yang sama (kode shortcode) dan jumlah pengikut berdekatan. */
export function checkAccountMapping(metaKeys: string[], metricoolKeys: Set<string>, metaFollowers: number | null, metricoolFollowers: number | null): MappingCheck {
  const overlap = metaKeys.filter((k) => metricoolKeys.has(k)).length;
  const diffPct = metaFollowers != null && metricoolFollowers ? Math.abs(metaFollowers - metricoolFollowers) / metricoolFollowers * 100 : null;
  const reasons: string[] = [];
  if (overlap < 1) reasons.push("Tidak ada postingan Meta yang sama dengan postingan Instagram di Metricool.");
  if (diffPct != null && diffPct > 10) reasons.push(`Jumlah pengikut berbeda ${diffPct.toFixed(1)}% (batas 10%).`);
  return { ok: reasons.length === 0, reasons, overlap, followers: { meta: metaFollowers, metricool: metricoolFollowers, diffPct } };
}

export type PostCompareRow = Record<string, number | string | boolean | null>;
const METRICS = ["views", "reach", "likes", "comments", "shares", "saves", "avg_watch_seconds", "skip_rate", "duration_seconds"] as const;

/** Ringkas perbandingan per metrik: berapa postingan terbandingkan, berapa sama persis, selisih rata-rata, dan berapa tidak tersedia di salah satu sumber. */
export function summarizeComparison(rows: PostCompareRow[]) {
  const matched = rows.filter((r) => !r.hanya_di_meta);
  const perMetric = METRICS.map((m) => {
    let both = 0, same = 0, sumAbs = 0, onlyMeta = 0, onlyMetricool = 0, neither = 0;
    for (const r of matched) {
      const a = r[`metricool_${m}`], b = r[`meta_${m}`];
      const hasA = typeof a === "number", hasB = typeof b === "number";
      if (hasA && hasB) { both++; if (a === b) same++; sumAbs += Math.abs((a as number) - (b as number)); }
      else if (hasB) onlyMeta++; else if (hasA) onlyMetricool++; else neither++;
    }
    return { metric: m, dibandingkan: both, samaPersis: same, selisihRataRata: both ? Number((sumAbs / both).toFixed(2)) : null, hanyaMeta: onlyMeta, hanyaMetricool: onlyMetricool, kosongDiKeduanya: neither };
  });
  return { totalMeta: rows.length, cocokDenganMetricool: matched.length, hanyaDiMeta: rows.length - matched.length, perMetric };
}
