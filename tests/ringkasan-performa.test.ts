import { describe, expect, it } from "vitest";
import { ringkasIklanCepat, ringkasSosmed, type PostRingkas } from "@/lib/ringkasan-performa";
import type { SocialDaily } from "@/lib/performa";
import type { ApiAdRow } from "@/lib/integrasi/ads-api";

const day = (platform: "instagram" | "tiktok", metric_date: string, followers: number | null, views: number | null = null): SocialDaily => ({
  platform, metric_date, followers, views, following: null, gained: null, lost: null, reach: null, accounts_engaged: null, stories: null, fetched_at: "",
});

describe("ringkasSosmed", () => {
  const daily = [
    day("instagram", "2026-12-08", null, 100), day("instagram", "2026-12-07", 1100, 200), day("instagram", "2026-12-03", 1050, 300),
    day("instagram", "2026-11-30", 1000, 400), day("tiktok", "2026-12-07", 500),
  ];
  const posts: PostRingkas[] = [
    { platform: "instagram", post_url: "https://ig/a", published_at: "2026-12-06T10:00:00+07:00", views: 900, engagement_rate: 2, caption: "A" },
    { platform: "instagram", post_url: "https://ig/b", published_at: "2026-12-05T10:00:00+07:00", views: 400, engagement_rate: 4 },
    { platform: "instagram", post_url: "https://ig/old", published_at: "2026-11-20T10:00:00+07:00", views: 99999, engagement_rate: 9 },
    { platform: "instagram", post_url: "https://ig/x", published_at: "2026-12-06T10:00:00+07:00", views: 5000, engagement_rate: 1, kecualikan_kpi: true },
  ];
  it("followers terbaru yang terisi, selisih ±7 hari, tayangan 7 hari", () => {
    const r = ringkasSosmed("instagram", daily, posts, "2026-12-08");
    expect(r.followers).toBe(1100);
    expect(r.followersDelta).toBe(100);
    expect(r.views7).toBe(600);
    expect(r.posts7).toBe(2);
    expect(r.avgEr).toBe(3);
    expect(r.best?.url).toBe("https://ig/a");
  });
  it("angka yang tidak ada tetap kosong, bukan 0", () => {
    const r = ringkasSosmed("tiktok", daily, posts, "2026-12-08");
    expect(r.followers).toBe(500);
    expect(r.followersDelta).toBeNull();
    expect(r.views7).toBeNull();
    expect(r.avgEr).toBeNull();
    expect(r.best).toBeNull();
  });
});

describe("ringkasIklanCepat", () => {
  const ad = (adName: string, impressions: number, clicks: number, spend: number): ApiAdRow => ({
    platform: "google", adId: adName, adName, campaign: "", advertiser: "", produk: null, produkDariLabel: false, firstDate: "", lastDate: "", days: 1,
    impressions, clicks, spend, conversions: 0, videoPlays: null, watched2s: null, watched6s: null,
    ctr: impressions ? (clicks / impressions) * 100 : null, cpm: null,
  } as ApiAdRow);
  it("total, CTR gabungan, lolos target, iklan terbaik minimal 1.000 tayangan", () => {
    const r = ringkasIklanCepat([ad("A", 2000, 40, 100000), ad("B", 500, 50, 1000), ad("C", 4000, 20, 50000)], "2026-12-01", "2026-12-07", ["Google Ads"]);
    if (!r.ok) throw new Error("harus ok");
    expect(r.impressions).toBe(6500);
    expect(r.clicks).toBe(110);
    expect(r.ctr).toBe(1.69);
    expect(r.lolosCtr).toBe(2);
    expect(r.best?.name).toBe("A");
  });
});
