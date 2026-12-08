/**
 * Ringkasan cepat performa sosmed (Instagram + TikTok) dan iklan (Google + TikTok Ads) untuk
 * dashboard SPV dan Leader (permintaan 8 Des: pengganti benchmark & timeline kedisiplinan).
 * Hanya hitungan sederhana dari data yang sudah ada; angka yang tidak ada ditulis null ("–"), bukan 0.
 */
import type { SocialDaily } from "@/lib/performa";
import type { ApiAdRow } from "@/lib/integrasi/ads-api";
import { TARGET_CTR_IKLAN } from "@/lib/integrasi/ads-api";

export type Platform = "instagram" | "tiktok";
export type PostRingkas = {
  platform: Platform; post_url: string; published_at: string; views: number;
  engagement_rate: number; caption?: string | null; kecualikan_kpi?: boolean;
};

export type RingkasSosmed = {
  platform: Platform;
  /** Tanggal data akun terakhir. */
  lastDate: string | null;
  followers: number | null;
  /** Selisih followers dibanding ±7 hari sebelumnya. */
  followersDelta: number | null;
  /** Total tayangan akun 7 hari (data harian); null bila platform tidak mengirimnya. */
  views7: number | null;
  posts7: number;
  postViews7: number;
  /** Rata-rata engagement rate postingan 7 hari (%). */
  avgEr: number | null;
  best: { url: string; views: number; caption: string } | null;
};

export type RingkasanPerforma = { sosmed: RingkasSosmed[] | null; iklan: RingkasIklan | null };

export type RingkasIklan =
  | { ok: true; start: string; end: string; spend: number; impressions: number; clicks: number; ctr: number | null;
      ads: number; lolosCtr: number; best: { name: string; platform: string; ctr: number; spend: number } | null; sumber: string[] }
  | { ok: false; alasan: string };

const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

export function ringkasSosmed(platform: Platform, daily: SocialDaily[], posts: PostRingkas[], today: string): RingkasSosmed {
  const rows = daily.filter((d) => d.platform === platform).sort((a, b) => (a.metric_date < b.metric_date ? 1 : -1));
  const withFollowers = rows.filter((d) => d.followers !== null && d.followers !== undefined);
  const latest = withFollowers[0] ?? null;
  let followersDelta: number | null = null;
  if (latest) {
    const cutoff = addDays(latest.metric_date, -7);
    const before = withFollowers.find((d) => d.metric_date <= cutoff);
    if (before) followersDelta = (latest.followers as number) - (before.followers as number);
  }
  const lastDate = rows[0]?.metric_date ?? null;
  const window = lastDate ? rows.filter((d) => d.metric_date > addDays(lastDate, -7)) : [];
  const viewVals = window.map((d) => d.views).filter((v): v is number => v !== null && v !== undefined);
  const from = addDays(today, -7);
  const recent = posts.filter((p) => p.platform === platform && p.published_at.slice(0, 10) > from && !p.kecualikan_kpi);
  const ers = recent.map((p) => p.engagement_rate).filter((v) => Number.isFinite(v) && v > 0);
  const top = [...recent].sort((a, b) => b.views - a.views)[0];
  return {
    platform,
    lastDate,
    followers: latest ? (latest.followers as number) : null,
    followersDelta,
    views7: viewVals.length ? viewVals.reduce((a, b) => a + b, 0) : null,
    posts7: recent.length,
    postViews7: recent.reduce((a, p) => a + (p.views || 0), 0),
    avgEr: ers.length ? Math.round((ers.reduce((a, b) => a + b, 0) / ers.length) * 100) / 100 : null,
    best: top && top.views > 0 ? { url: top.post_url, views: top.views, caption: (top.caption ?? "").slice(0, 120) } : null,
  };
}

/** Gabungan iklan Marketing dari beberapa platform; iklan terbaik = CTR tertinggi dengan minimal 1.000 tayangan. */
export function ringkasIklanCepat(rows: ApiAdRow[], start: string, end: string, sumber: string[]): RingkasIklan {
  const t = rows.reduce((s, r) => ({ spend: s.spend + r.spend, impressions: s.impressions + r.impressions, clicks: s.clicks + r.clicks }),
    { spend: 0, impressions: 0, clicks: 0 });
  const eligible = rows.filter((r) => r.impressions >= 1000 && r.ctr !== null);
  const best = [...eligible].sort((a, b) => (b.ctr as number) - (a.ctr as number))[0];
  return {
    ok: true, start, end, sumber,
    spend: Math.round(t.spend), impressions: t.impressions, clicks: t.clicks,
    ctr: t.impressions > 0 ? Math.round((t.clicks / t.impressions) * 10000) / 100 : null,
    ads: rows.length,
    lolosCtr: rows.filter((r) => r.ctr !== null && r.ctr > TARGET_CTR_IKLAN).length,
    best: best ? { name: best.adName, platform: best.platform, ctr: best.ctr as number, spend: Math.round(best.spend) } : null,
  };
}
