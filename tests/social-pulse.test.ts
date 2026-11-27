import { describe, expect, it } from "vitest";
import { socialPulse } from "@/lib/social-pulse";
import type { ContentItem } from "@/lib/content";
import type { ContentMetrics } from "@/lib/types";
import type { PostInfo } from "@/lib/social-posts";
import type { SocialDaily } from "@/lib/performa";

const post = (id: string, date: string, platform: "instagram" | "tiktok" = "instagram") => ({
  id, title: `Konten ${id}`, platform, publish_at: `${date}T05:00:00Z`,
}) as ContentItem;
const metric = (id: string, views: number) => ({ content_item_id: id, views }) as ContentMetrics;
const params = (items: ContentItem[], metrics: ContentMetrics[], postInfo: Record<string, PostInfo> = {}) => ({
  platform: "instagram" as const, items, metrics, postInfo,
  start: "2026-11-20", end: "2026-11-27", today: "2026-11-23",
});

describe("insight utama sosmed", () => {
  it("memakai views akun harian saat dua rentang punya data yang cukup", () => {
    const days = ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-20", "2026-11-21", "2026-11-22"];
    const daily = days.map((metric_date, index) => ({ platform: "instagram", metric_date, views: index < 3 ? 100 : 200 })) as SocialDaily[];
    const result = socialPulse({ ...params([], []), daily, accountStart: "2026-11-20", accountEnd: "2026-11-27" });
    expect(result.headline).toContain("views akun per hari naik 100%");
    expect(result.evidence).toContain("3 hari data");
  });

  it("membandingkan empat hari berjalan dengan empat hari sebelumnya", () => {
    const result = socialPulse(params(
      [post("old", "2026-11-16"), post("now", "2026-11-21"), post("future", "2026-11-25")],
      [metric("old", 100), metric("now", 200), metric("future", 999)],
    ));
    expect(result.headline).toContain("naik 100%");
    expect(result.evidence).toContain("200 views / 1 konten · sebelumnya 100 views / 1 konten");
  });

  it("tidak menganggap data pembanding kosong sebagai kenaikan 100%", () => {
    const result = socialPulse(params([post("now", "2026-11-21")], [metric("now", 200)]));
    expect(result.tone).toBe("unknown");
    expect(result.reason).toContain("Belum ada data views");
  });

  it("mengecualikan konten KPI dan platform lain", () => {
    const excluded = { kecualikan: true } as PostInfo;
    const result = socialPulse(params(
      [post("old", "2026-11-17"), post("now", "2026-11-21"), post("ads", "2026-11-21"), post("tiktok", "2026-11-21", "tiktok")],
      [metric("old", 200), metric("now", 100), metric("ads", 1000), metric("tiktok", 1000)],
      { ads: excluded },
    ));
    expect(result.tone).toBe("down");
    expect(result.headline).toContain("turun 50%");
    expect(result.evidence).toContain("100 views / 1 konten");
  });
});
