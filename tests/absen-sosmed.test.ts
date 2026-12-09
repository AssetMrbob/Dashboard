import { describe, expect, it } from "vitest";
import { ringkasFollowers, ringkasLikes, selisihSebelumnya, type CatatanAkun } from "@/lib/absen-sosmed";

const r = (platform: string, d: string, f: number, net: number | null, likes: number | null = null, catatan = "Metricool"): CatatanAkun =>
  ({ platform, recorded_date: d, followers_count: f, net_growth: net, sumber: "api", catatan, likes_count: likes });

describe("absen sosmed", () => {
  it("menjumlah pertumbuhan followers sejak awal periode", () => {
    const rows = [r("instagram", "2026-12-07", 100, 5), r("instagram", "2026-12-08", 110, 10), r("instagram", "2026-12-09", 130, 20)];
    const s = ringkasFollowers(rows, "instagram", "2026-12-09", "2026-12-08");
    expect(s).toMatchObject({ total: 130, hariIni: 20, periode: 30, asOf: "2026-12-09" });
  });

  it("catatan Meta bernilai 0 juga dihitung dari selisih total", () => {
    const rows = [r("instagram", "2026-12-08", 100, 0, null, "Meta"), r("instagram", "2026-12-09", 104, 0, null, "Meta")];
    expect(ringkasFollowers(rows, "instagram", "2026-12-09", "2026-12-09").hariIni).toBe(4);
  });

  it("catatan Metricool bernilai 0 dihitung dari selisih total", () => {
    const rows = [r("instagram", "2026-12-08", 100, 0), r("instagram", "2026-12-09", 104, 0)];
    expect(ringkasFollowers(rows, "instagram", "2026-12-09", "2026-12-09").hariIni).toBe(4);
  });

  it("likes periode = total terakhir - catatan terakhir sebelum periode", () => {
    const rows = [r("tiktok", "2026-12-04", 1, 0, 1000), r("tiktok", "2026-12-08", 1, 0, 1300), r("tiktok", "2026-12-09", 1, 0, 1500)];
    const s = ringkasLikes(rows, "tiktok", "2026-12-09", "2026-12-08", 0);
    expect(s).toMatchObject({ total: 1500, hariIni: 200, periode: 500 });
  });

  it("tanpa catatan likes memakai likes video", () => {
    expect(ringkasLikes([], "tiktok", "2026-12-09", "2026-12-08", 177)).toMatchObject({ periode: 177, sumber: "video", total: null });
  });

  it("selisih terhadap catatan sebelumnya", () => {
    const rows = [r("instagram", "2026-12-06", 165078, 84)];
    expect(selisihSebelumnya(rows, "instagram", "2026-12-08", 165200, "followers_count")).toBe(122);
  });
});
