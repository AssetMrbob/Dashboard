import { describe, expect, it } from "vitest";
import { usulanOtomatis, type ContentItemMetric, type Data } from "@/lib/kpi-otomatis";
import { skorIndikator } from "@/lib/skor";
import { buildKpiTimeline } from "@/lib/kpi-preview-timeline";
import type { KpiIndicator } from "@/lib/types";

const base: Data = { start: "2026-11-10", end: "2026-12-07", todos: [], projects: [], laporanTanggal: [], outputTypes: [] };
const post = (platform: string, views: number, extra: Partial<ContentItemMetric> = {}): ContentItemMetric => ({
  platform, views, format: "reels_video", pic_id: null, publish_at: "2026-11-15T10:00:00Z",
  reach: 0, likes: 0, comments: 0, shares: 0, saves: 0, watch_time_seconds: 0, retention_rate_3s: 0, engagement_rate: 0, is_viral: false, ...extra,
});
const ind = (name: string, unit = "%"): KpiIndicator => ({
  id: "test", user_id: "test-user", period_id: "test-period", sort_order: 1, name, unit, source: "otomatis", target: 100, weight: 15, direction: "max", rule: "",
});
const ig = ind("Avg views Instagram ≥17k");
const tt = ind("Avg views TikTok ≥17k");
const both = ind("Konten berkualitas avg views ≥17k (IG 60%, TikTok 40%)");

describe("Avg views benchmark and unit contract", () => {
  it("normalizes audit values to percentages without capping or changing stored targets", () => {
    const data = { ...base, contentMetrics: [post("instagram", 23922), post("tiktok", 3829)] };
    const a = usulanOtomatis(ig, data), b = usulanOtomatis(tt, data);
    expect(a?.nilai).toBe(140.7);
    expect(a?.info).toContain("23922 views");
    expect(b?.nilai).toBe(22.5);
    expect(skorIndikator({weight: 15, target: 100, direction: "max", realisasi: a!.nilai})).toBeCloseTo(140.7);
  });
  it("weights platform averages rather than pooling all posts or selecting IG only", () => {
    const data = { ...base, contentMetrics: [post("instagram", 34000), post("instagram", 34000), post("tiktok", 8500)] };
    expect(usulanOtomatis(both, data)?.nilai).toBe(140);
    expect(usulanOtomatis(both, { ...base, contentMetrics: [post("instagram", 34000)] })).toBeNull();
  });
  it("preserves raw-count indicators and does not invent unknown percentage benchmarks", () => {
    const data = { ...base, contentMetrics: [post("instagram", 23922)] };
    expect(usulanOtomatis(ind("Avg views Instagram ≥17k", "angka"), data)?.nilai).toBe(23922);
    expect(usulanOtomatis(ind("Avg views Instagram"), data)).toBeNull();
  });
  it("distinguishes measured zero from missing, invalid and excluded data", () => {
    expect(usulanOtomatis(ig, { ...base, contentMetrics: [post("instagram", 0)] })?.nilai).toBe(0);
    expect(usulanOtomatis(ig, { ...base, contentMetrics: [post("instagram", 0, { viewsAvailable: false })] })).toBeNull();
    expect(usulanOtomatis(ig, { ...base, contentMetrics: [post("instagram", 34000), post("instagram", 0, { viewsAvailable: false })] })).toBeNull();
    expect(usulanOtomatis(both, { ...base, contentMetrics: [post("instagram", 34000), post("tiktok", 0, { viewsAvailable: false })] })).toBeNull();
    expect(usulanOtomatis(ig, { ...base, contentMetrics: [post("instagram", NaN)] })).toBeNull();
    expect(usulanOtomatis(ig, { ...base, contentMetrics: [post("instagram", 50000, { kecualikan_kpi: true })] })).toBeNull();
  });
  it("uses the same normalized unit in historical reconstruction", () => {
    const item = post("instagram", 34000);
    const timeline = buildKpiTimeline([ig], { ...base, contentMetrics: [item] }, [{ ...item, observedAt: "2026-11-20T10:00:00Z" }], "2026-11-24");
    expect(timeline.at(-1)?.values[ig.id]).toEqual({ value: 200, score: 200 });
  });
});
