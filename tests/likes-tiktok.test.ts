import { describe, expect, it } from "vitest";
import { likesTerkumpul, penambahanLikes } from "@/lib/likes-tiktok";
import { usulanOtomatis, type Data } from "@/lib/kpi-otomatis";
import { buildKpiTimeline } from "@/lib/kpi-preview-timeline";
import type { KpiIndicator } from "@/lib/types";

const c = (recorded_date: string, likes_count: number | null, platform = "tiktok") => ({ platform, recorded_date, likes_count });
// Angka asli Metricool.
const rows = [c("2026-12-20", 4067878), c("2026-12-04", 4056733), c("2026-12-07", 4058964), c("2026-12-10", 4060741), c("2026-12-13", 4063199), c("2026-12-16", 4065663)];
const P = ["2026-12-08", "2027-01-04"] as const;

describe("penambahan likes akun TikTok", () => {
  it("total terakhir dikurangi catatan terakhir sebelum periode", () => {
    expect(penambahanLikes(rows, ...P)).toMatchObject({ nilai: 8914, dasar: { tanggal: "2026-12-07" }, terakhir: { tanggal: "2026-12-20" } });
  });
  it("tanpa catatan sebelum periode memakai catatan pertama di periode", () => {
    expect(penambahanLikes(rows.filter((r) => r.recorded_date >= P[0]), ...P)?.nilai).toBe(7137);
  });
  it("0, kosong, platform lain, dan luar periode diabaikan; data kurang = null", () => {
    expect(penambahanLikes([...rows, c("2026-12-22", 0), c("2026-12-23", null), c("2026-12-23", 9e6, "instagram"), c("2027-01-05", 9e6)], ...P)?.nilai).toBe(8914);
    expect(penambahanLikes([rows[0]], ...P)).toBeNull();
    expect(penambahanLikes([c("2026-12-07", 5)], ...P)).toBeNull();
  });
  it("terkumpul per tanggal: diteruskan di sela catatan, kosong sesudah catatan terakhir", () => {
    const t = likesTerkumpul(penambahanLikes(rows, ...P), "2026-12-08", "2026-12-21");
    expect([t[0], t[2], t[3], t[12], t[13]]).toEqual([null, 1777, 1777, 8914, null]);
  });
});

describe("KPI Penambahan likes TikTok mulai 8 Des 2026", () => {
  const ind = { id: "l", name: "Penambahan likes TikTok", source: "otomatis", unit: "angka", weight: 10, target: 100000, direction: "max" } as unknown as KpiIndicator;
  const video = { platform: "tiktok", format: "reels_video", pic_id: null, publish_at: "2026-12-11T10:00:00Z", views: 9475, reach: 0, likes: 520, comments: 0, shares: 0, saves: 0, watch_time_seconds: 0, retention_rate_3s: null, engagement_rate: 0, is_viral: false, judul: "Janji manis" };
  const data: Data = { start: P[0], end: P[1], todos: [], projects: [], laporanTanggal: [], outputTypes: [], contentMetrics: [video], likesAkun: rows };
  it("memakai total akun; likes per video tetap jadi rincian yang tidak dijumlahkan", () => {
    const u = usulanOtomatis(ind, data)!;
    expect(u.nilai).toBe(8914);
    expect(u.bukti?.filter((b) => b.dihitung)).toHaveLength(4);
    expect(u.bukti?.find((b) => b.judul === "Janji manis")).toMatchObject({ dihitung: false, ket: expect.stringContaining("520 likes") });
  });
  it("tanpa data total akun tidak kembali ke jumlah likes video", () => {
    expect(usulanOtomatis(ind, { ...data, likesAkun: [] })).toBeNull();
  });
  it("kurva KPI mengikuti tanggal catatan", () => {
    const t = buildKpiTimeline([ind], data, [], "2026-12-14");
    expect(t[0].date).toBe("2026-12-10");
    expect(t.at(-1)?.values.l.value).toBe(4235);
  });
});
