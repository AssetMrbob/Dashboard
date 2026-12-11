import { graphGet, graphPaged, MetaApiError, type Fetch, type MetaConfig } from "./graph";

/** Menarik data Instagram dari Graph API (read only) dan memetakannya ke payload shadow `ingest_meta_instagram` (tabel meta_*; tidak menyentuh data Metricool). Nilai yang tidak tersedia dikirim sebagai null/dihilangkan, bukan 0. */

export type IgMedia = {
  id: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  permalink?: string;
  timestamp?: string;
  thumbnail_url?: string;
  media_url?: string;
  like_count?: number;
  comments_count?: number;
};
type Breakdown = { dimension_keys?: string[]; results?: { dimension_values: string[]; value: number }[] };
type InsightRow = { name: string; values?: { value?: number }[]; total_value?: { value?: number; breakdowns?: Breakdown[] } };
export type InsightsResponse = { data?: InsightRow[] };

export type PostRow = {
  platform: "instagram"; media_id?: string; kind: "feed" | "reel"; url: string; published_at: string; caption: string;
  views?: number; reach?: number; likes?: number; comments?: number; shares?: number; saves?: number; reposts?: number;
  thumbnail?: string; watch_seconds?: number; total_watch_seconds?: number; skip_rate_raw?: number;
};
export type AccountRow = { platform: "instagram"; date: string; followers?: number; following?: number; views?: number; reach?: number; engaged?: number; stories?: number; follows?: Record<string, number> };
export type AudienceRow = { platform: "instagram"; dimension: "age_gender" | "country" | "hashtag"; label: string; sub_label?: string; value: number; likes?: number; views?: number };
export type IngestPayload = { posts: PostRow[]; accounts: AccountRow[]; audience: AudienceRow[] };

const WIB_MS = 7 * 3600 * 1000;
export const jakartaDate = (d: Date) => new Date(d.getTime() + WIB_MS).toISOString().slice(0, 10);
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export function dayRangeUnix(date: string) {
  const since = Date.parse(`${date}T00:00:00+07:00`) / 1000;
  return { since, until: since + 86_400 };
}

export function parseInsights(res: InsightsResponse): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of res.data ?? []) {
    const v = r.total_value?.value ?? r.values?.[0]?.value;
    if (typeof v === "number" && Number.isFinite(v)) out[r.name] = v;
  }
  return out;
}

const isReel = (m: IgMedia) => m.media_product_type === "REELS";
// Hanya angka nyata yang dikirim; metrik yang tidak dikembalikan Meta tetap undefined (jadi NULL di database), tidak pernah dianggap 0.
const num = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined);

export function buildPost(m: IgMedia, ins: Record<string, number>): PostRow | null {
  if (!m.permalink || !m.timestamp) return null;
  const t = new Date(m.timestamp);
  if (Number.isNaN(t.getTime())) return null;
  const row: PostRow = {
    platform: "instagram",
    media_id: m.id,
    kind: isReel(m) ? "reel" : "feed",
    url: m.permalink,
    published_at: t.toISOString(),
    caption: m.caption ?? "",
    views: num(ins.views),
    reach: num(ins.reach),
    likes: num(ins.likes ?? m.like_count),
    comments: num(ins.comments ?? m.comments_count),
    shares: num(ins.shares),
    saves: num(ins.saved),
    reposts: num(ins.reposts),
  };
  const thumb = m.thumbnail_url ?? m.media_url;
  if (thumb) row.thumbnail = thumb;
  if (isReel(m) && typeof ins.ig_reels_avg_watch_time === "number") row.watch_seconds = Math.round(ins.ig_reels_avg_watch_time) / 1000;
  if (isReel(m) && typeof ins.ig_reels_video_view_total_time === "number") row.total_watch_seconds = Math.round(ins.ig_reels_video_view_total_time) / 1000;
  // reels_skip_rate = persen (0-100); sudah dicocokkan dengan nilai Metricool pada 4 reel yang sama. Disimpan juga mentah di metrics.
  if (isReel(m) && typeof ins.reels_skip_rate === "number") row.skip_rate_raw = ins.reels_skip_rate;
  return row;
}

export function hashtagRows(posts: PostRow[], limit = 30): AudienceRow[] {
  const acc = new Map<string, { n: number; likes: number; views: number }>();
  for (const p of posts) {
    const tags = new Set([...p.caption.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((x) => `#${x[1].toLowerCase()}`));
    for (const tag of tags) {
      const cur = acc.get(tag) ?? { n: 0, likes: 0, views: 0 };
      cur.n += 1; cur.likes += p.likes ?? 0; cur.views += p.views ?? 0;
      acc.set(tag, cur);
    }
  }
  return [...acc.entries()]
    .sort((a, b) => b[1].views - a[1].views || b[1].n - a[1].n)
    .slice(0, limit)
    .map(([label, v]) => ({ platform: "instagram", dimension: "hashtag", label, value: v.n, likes: v.likes, views: v.views }));
}

export function followBreakdown(res: InsightsResponse): Record<string, number> {
  const out: Record<string, number> = {};
  const total = res.data?.[0]?.total_value?.value;
  if (typeof total === "number") out.total = total;
  for (const r of res.data?.[0]?.total_value?.breakdowns?.[0]?.results ?? []) {
    const k = (r.dimension_values?.[0] ?? "").toUpperCase();
    if (k && typeof r.value === "number") out[k] = r.value;
  }
  return out;
}

function results(res: InsightsResponse): { keys: string[]; rows: { dimension_values: string[]; value: number }[] } {
  const b = res.data?.[0]?.total_value?.breakdowns?.[0];
  return { keys: b?.dimension_keys ?? [], rows: b?.results ?? [] };
}

export function ageGenderRows(res: InsightsResponse): AudienceRow[] {
  const { keys, rows } = results(res);
  const ai = keys.indexOf("age") >= 0 ? keys.indexOf("age") : 0;
  const gi = keys.indexOf("gender") >= 0 ? keys.indexOf("gender") : 1;
  return rows
    .filter((r) => r.dimension_values?.[ai] && r.value > 0)
    .map((r) => {
      const g = (r.dimension_values[gi] ?? "U").toUpperCase();
      return { platform: "instagram", dimension: "age_gender", label: r.dimension_values[ai], sub_label: g === "F" || g === "M" ? g : "U", value: Math.round(r.value) };
    });
}

/** Negara: bagian (0-1) dari total pengikut, sama seperti data Metricool sebelumnya. */
export function countryRows(res: InsightsResponse, limit = 20): AudienceRow[] {
  const { rows } = results(res);
  const total = rows.reduce((s, r) => s + (r.value > 0 ? r.value : 0), 0);
  if (total <= 0) return [];
  return rows
    .filter((r) => r.dimension_values?.[0] && r.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, limit)
    .map((r) => ({ platform: "instagram", dimension: "country", label: r.dimension_values[0].toUpperCase(), value: Number((r.value / total).toFixed(6)) }));
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx]); }
  }));
  return out;
}

const ignorable = (e: unknown) => e instanceof MetaApiError && e.code === 100;

async function mediaInsights(cfg: MetaConfig, m: IgMedia, f: Fetch): Promise<Record<string, number>> {
  const metrics = ["views", "reach", "likes", "comments", "shares", "saved", "reposts", ...(isReel(m) ? ["ig_reels_avg_watch_time", "ig_reels_video_view_total_time", "reels_skip_rate"] : [])];
  try {
    return parseInsights(await graphGet<InsightsResponse>(cfg, `${m.id}/insights`, { metric: metrics.join(",") }, f));
  } catch (e) {
    if (!ignorable(e)) throw e;
    // Ada metrik yang tidak didukung untuk jenis media ini: coba satu per satu, ambil yang tersedia.
    const out: Record<string, number> = {};
    for (const metric of metrics) {
      try { Object.assign(out, parseInsights(await graphGet<InsightsResponse>(cfg, `${m.id}/insights`, { metric }, f))); }
      catch (e2) { if (!ignorable(e2)) throw e2; }
    }
    return out;
  }
}

export type SyncOptions = { now?: Date; windowDays?: number; /** Lewati postingan yang lebih baru dari N hari (untuk menyegarkan arsip lama secara bergilir). */ skipRecentDays?: number; dailyDays?: number; fetchImpl?: Fetch };
export type SyncResult = {
  payload: IngestPayload;
  warnings: string[];
  summary: { posts: number; feed: number; reel: number; accounts: number; audience: number; from: string; to: string };
};

export async function buildInstagramPayload(cfg: MetaConfig, opts: SyncOptions = {}): Promise<SyncResult> {
  const f = opts.fetchImpl ?? fetch;
  const now = opts.now ?? new Date();
  const today = jakartaDate(now);
  const windowDays = opts.windowDays ?? 21;
  const dailyDays = opts.dailyDays ?? 7;
  const from = addDays(today, -windowDays);
  const cutoff = Date.parse(`${from}T00:00:00+07:00`);
  const skipRecent = Math.max(0, opts.skipRecentDays ?? 0);
  const upper = skipRecent > 0 ? Date.parse(`${addDays(today, -skipRecent)}T00:00:00+07:00`) : Infinity;
  const warnings: string[] = [];

  // 1) Postingan feed & Reels dalam jendela waktu (daftar media gagal = seluruh sinkron gagal).
  const media = await graphPaged<IgMedia>(
    cfg, `${cfg.igId}/media`,
    { fields: "id,caption,media_type,media_product_type,permalink,timestamp,thumbnail_url,media_url,like_count,comments_count", limit: 50 },
    { maxPages: 30, stop: (page) => page.length > 0 && Date.parse(page[page.length - 1].timestamp ?? "") < cutoff }, f,
  );
  const inWindow = media.filter((m) => m.media_product_type !== "STORY" && Date.parse(m.timestamp ?? "") >= cutoff && Date.parse(m.timestamp ?? "") < upper).slice(0, 400);
  const built = await mapLimit(inWindow, 6, async (m) => {
    try {
      const ins = await mediaInsights(cfg, m, f);
      // Tanpa insight sama sekali: lewati, jangan menimpa angka lama di database dengan nol.
      if (Object.keys(ins).length === 0) { warnings.push(`media ${m.id}: insight tidak tersedia, dilewati`); return null; }
      return buildPost(m, ins);
    } catch (e) { warnings.push(`media ${m.id}: ${(e as Error).message}`); return null; }
  });
  const posts = built.filter((p): p is PostRow => p !== null);
  if (inWindow.length > 0 && posts.length === 0) throw new Error(`Semua insight media gagal. ${warnings[0] ?? ""}`);

  // 2) Metrik akun per hari (views, reach, akun berinteraksi) + jumlah pengikut hari ini.
  const accounts: AccountRow[] = [];
  for (let i = 0; i < dailyDays; i++) {
    const date = addDays(today, -i);
    const { since, until } = dayRangeUnix(date);
    try {
      const ins = parseInsights(await graphGet<InsightsResponse>(cfg, `${cfg.igId}/insights`, {
        metric: "reach,views,accounts_engaged", period: "day", metric_type: "total_value",
        since, until: date === today ? Math.floor(now.getTime() / 1000) : until,
      }, f));
      const row: AccountRow = { platform: "instagram", date, views: num(ins.views), reach: num(ins.reach), engaged: num(ins.accounts_engaged) };
      accounts.push(row);
      // Follow/unfollow per hari (mentah per follow_type; arti nilainya diverifikasi dulu sebelum dipetakan ke gained/lost).
      try {
        row.follows = followBreakdown(await graphGet<InsightsResponse>(cfg, `${cfg.igId}/insights`, {
          metric: "follows_and_unfollows", period: "day", metric_type: "total_value", breakdown: "follow_type",
          since, until: date === today ? Math.floor(now.getTime() / 1000) : until,
        }, f));
      } catch (e2) { warnings.push(`follow ${date}: ${(e2 as Error).message}`); }
    } catch (e) { warnings.push(`akun ${date}: ${(e as Error).message}`); }
  }
  try {
    const me = await graphGet<{ followers_count?: number; follows_count?: number }>(cfg, cfg.igId, { fields: "followers_count,follows_count" }, f);
    if (typeof me.followers_count === "number") {
      const row = accounts.find((a) => a.date === today) ?? (accounts[accounts.push({ platform: "instagram", date: today }) - 1]);
      row.followers = me.followers_count;
      if (typeof me.follows_count === "number") row.following = me.follows_count;
    }
  } catch (e) { warnings.push(`jumlah pengikut: ${(e as Error).message}`); }

  // 2b) Jumlah story hari ini: story aktif 24 jam, jadi semua story hari ini masih terbaca saat sinkron akhir hari. Hari sebelumnya tidak ditimpa (sebagian sudah kedaluwarsa).
  try {
    const stories = await graphPaged<{ id: string; timestamp?: string }>(cfg, `${cfg.igId}/stories`, { fields: "id,timestamp", limit: 100 }, { maxPages: 3 }, f);
    const hariIni = stories.filter((x) => x.timestamp && jakartaDate(new Date(x.timestamp)) === today).length;
    const row = accounts.find((a) => a.date === today) ?? (accounts[accounts.push({ platform: "instagram", date: today }) - 1]);
    row.stories = hariIni;
  } catch (e) { warnings.push(`stories: ${(e as Error).message}`); }

  // 3) Audiens: umur+gender dan negara dari Meta; hashtag dihitung dari caption postingan di atas.
  const audience: AudienceRow[] = [];
  for (const [breakdown, map] of [["age,gender", ageGenderRows], ["country", countryRows]] as const) {
    try {
      audience.push(...map(await graphGet<InsightsResponse>(cfg, `${cfg.igId}/insights`, {
        metric: "follower_demographics", period: "lifetime", metric_type: "total_value", breakdown,
      }, f)));
    } catch (e) { warnings.push(`audiens ${breakdown}: ${(e as Error).message}`); }
  }
  audience.push(...hashtagRows(posts));

  return {
    payload: { posts, accounts, audience },
    warnings,
    summary: {
      posts: posts.length, feed: posts.filter((p) => p.kind === "feed").length, reel: posts.filter((p) => p.kind === "reel").length,
      accounts: accounts.length, audience: audience.length, from, to: today,
    },
  };
}

/** Payload untuk fungsi database `ingest_meta_instagram` (shadow meta_*) dan `meta_promote_instagram` (tabel dashboard). Tidak memuat gained/lost/durasi/completion (tidak ada di API); null dihilangkan. */
export function toShadowPayload(igId: string, apiVersion: string, r: SyncResult) {
  return {
    ig_id: igId,
    api_version: apiVersion,
    warnings: r.warnings.slice(0, 50),
    posts: r.payload.posts.filter((p) => p.media_id).map((p) => ({
      media_id: p.media_id, kind: p.kind, url: p.url, published_at: p.published_at, caption: p.caption,
      views: p.views, reach: p.reach, likes: p.likes, comments: p.comments, shares: p.shares, saves: p.saves, reposts: p.reposts,
      avg_watch_seconds: p.watch_seconds, total_watch_seconds: p.total_watch_seconds,
      skip_rate: typeof p.skip_rate_raw === "number" && p.skip_rate_raw >= 0 && p.skip_rate_raw <= 100 ? p.skip_rate_raw : undefined,
      thumbnail: p.thumbnail,
      metrics: typeof p.skip_rate_raw === "number" ? { reels_skip_rate_raw: p.skip_rate_raw } : {},
    })),
    accounts: r.payload.accounts.map((a) => ({ date: a.date, views: a.views, reach: a.reach, engaged: a.engaged, followers: a.followers, following: a.following, follows: a.follows, stories: a.stories })),
    audience: r.payload.audience.map((a) => ({ dimension: a.dimension, label: a.label, sub_label: a.sub_label, value: a.value, likes: a.likes, views: a.views })),
  };
}
