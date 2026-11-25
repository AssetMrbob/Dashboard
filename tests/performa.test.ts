import { describe, expect, it } from "vitest";
import { buatInsight, judulDariCaption, perFormat, ringkasFollower, skala, susunHarian, type Konten, type SocialDaily } from "@/lib/performa";
import type { FollowerMetric } from "@/lib/types";

const hariAkun = (metric_date: string, over: Partial<SocialDaily> = {}): SocialDaily => ({
  platform: "instagram",
  metric_date,
  followers: null,
  following: null,
  gained: null,
  lost: null,
  views: null,
  reach: null,
  accounts_engaged: null,
  stories: null,
  fetched_at: "2026-11-25T00:13:00Z",
  ...over,
});

const konten = (over: Partial<Konten> = {}): Konten => ({
  id: "k",
  title: "Konten",
  format: "carousel",
  publishAt: "2026-11-11T05:00:00Z",
  views: 1000,
  reach: 500,
  likes: 10,
  comments: 2,
  shares: 3,
  saves: 5,
  er: 4,
  viral: false,
  watchSeconds: null,
  skipRate: null,
  dikecualikan: false,
  adaMetrik: true,
  ...over,
});

const susun = (daily: SocialDaily[], extra: { followers?: FollowerMetric[]; konten?: Konten[]; today?: string } = {}) =>
  susunHarian({
    platform: "instagram",
    daily,
    followers: extra.followers ?? [],
    konten: extra.konten ?? [],
    start: "2026-11-10",
    end: "2026-12-07",
    today: extra.today ?? "2026-11-25",
  });

describe("susunHarian (hanya data asli)", () => {
  it("hari tanpa data tetap kosong, bukan ditebak", () => {
    const h = susun([hariAkun("2026-11-10", { gained: 187, lost: 150 }), hariAkun("2026-11-12", { gained: 195, lost: 126 })]);
    expect(h).toHaveLength(3);
    expect(h[1]).toMatchObject({ date: "2026-11-11", followers: null, gained: null, lost: null, net: null, posts: 0 });
    expect(h[0].net).toBe(37);
  });
  it("tidak ada tanggal setelah data terakhir maupun setelah hari ini", () => {
    const h = susun([hariAkun("2026-11-23", { followers: 164153 }), hariAkun("2026-11-28", { followers: 999 })]);
    expect(h[h.length - 1].date).toBe("2026-11-23");
  });
  it("nol otomatis Metricool tanpa rincian masuk/keluar dianggap belum diketahui, nol isian manual tetap nol", () => {
    const f = (recorded_date: string, catatan: string) => ({ platform: "instagram", recorded_date, followers_count: 100, net_growth: 0, catatan }) as unknown as FollowerMetric;
    const h = susun([], { followers: [f("2026-11-10", "Metricool"), f("2026-11-11", "dicatat manual")] });
    expect(h.map((x) => x.net)).toEqual([null, 0]);
  });
  it("periode tanpa data sama sekali menghasilkan daftar kosong", () => {
    expect(susun([])).toEqual([]);
  });
  it("memakai catatan follower_metrics bila angka akun harian belum ada", () => {
    const f = { platform: "instagram", recorded_date: "2026-11-10", followers_count: 100, net_growth: 7, stories_count: 12 } as unknown as FollowerMetric;
    expect(susun([], { followers: [f] })[0]).toMatchObject({ followers: 100, net: 7, stories: 12, gained: null });
  });
  it("tanggal konten dihitung menurut WIB; konten dikecualikan tidak dijumlah", () => {
    const h = susun([], {
      konten: [
        konten({ publishAt: "2026-11-10T18:00:00Z" }), // 11 Nov 01.00 WIB
        konten({ id: "x", publishAt: "2026-11-11T05:00:00Z", dikecualikan: true, likes: 999 }),
      ],
    });
    expect(h[1]).toMatchObject({ date: "2026-11-11", posts: 1, likes: 10 });
  });
});

describe("ringkasFollower", () => {
  it("angka 10–23 Nov cocok dengan data Metricool", () => {
    const masuk = [187, 165, 195, 202, 194, 233, 221, 187, 205, 175, 184, 195, 198, 238];
    const keluar = [150, 134, 126, 140, 179, 166, 146, 159, 137, 122, 147, 139, 160, 158];
    const r = ringkasFollower(susun(masuk.map((g, i) => hariAkun(`2026-11-${10 + i}`, { gained: g, lost: keluar[i] }))));
    expect(r.totalMasuk).toBe(2779);
    expect(r.totalKeluar).toBe(2063);
    expect(r.totalBersih).toBe(716);
    expect(r.bersih7).toBe(360);
    expect(r.bersih7Lalu).toBe(356);
  });
  it("null bila belum ada data", () => {
    expect(ringkasFollower([])).toMatchObject({ totalMasuk: null, totalBersih: null, bersih7: null });
  });
});

describe("judulDariCaption", () => {
  it("baris pertama yang berisi, bukan baris hashtag", () => {
    expect(judulDariCaption("\n#a #b\n  ILMU PADI,   MAKIN BERISI! \nlanjut")).toBe("ILMU PADI, MAKIN BERISI!");
  });
  it("dipotong tanpa merusak emoji", () => {
    const j = judulDariCaption("🔥".repeat(100), 10)!;
    expect(Array.from(j)).toHaveLength(10);
    expect(j.endsWith("…")).toBe(true);
  });
  it("null bila kosong", () => {
    expect(judulDariCaption("")).toBeNull();
    expect(judulDariCaption(null)).toBeNull();
  });
});

describe("insight", () => {
  const dasar = { platform: "instagram" as const, hari: [], konten: [], followerBersihKpi: null, targetFollower: 990, periodeEnd: "2026-12-07", today: "2026-11-25" };
  it("tidak mengarang insight tanpa data", () => {
    expect(buatInsight(dasar)).toEqual([]);
  });
  it("menandai views tinggi yang hampir tanpa interaksi", () => {
    const out = buatInsight({ ...dasar, platform: "tiktok", konten: [konten({ views: 90000, likes: 5, comments: 0, shares: 0, saves: 0, er: 0 })] });
    expect(out.some((i) => i.judul.includes("hampir tanpa interaksi"))).toBe(true);
  });
  it("story hari ini belum dinilai", () => {
    const hari = susun([hariAkun("2026-11-24", { stories: 15 }), hariAkun("2026-11-25", { stories: 1 })]);
    expect(buatInsight({ ...dasar, hari })[0].judul).toBe("Story 15 per hari tercapai 1 dari 1 hari");
  });
  it("perbandingan format butuh minimal 2 konten per format", () => {
    const k = [konten({ reach: 100 }), konten({ id: "2", reach: 100 }), konten({ id: "3", format: "reels_video", reach: 900 })];
    expect(buatInsight({ ...dasar, konten: k }).some((i) => i.nada === "peluang")).toBe(false);
    expect(perFormat(k).map((f) => f.jumlah)).toEqual([2, 1]);
  });
});

describe("skala sumbu", () => {
  it("memakai langkah bulat yang mencakup data", () => {
    const s = skala(0, 238 * 1.08);
    expect(s.min).toBe(0);
    expect(s.max).toBeGreaterThanOrEqual(238);
    expect(new Set(s.tanda.slice(1).map((v, i) => v - s.tanda[i])).size).toBe(1);
  });
  it("tidak error bila min = max", () => {
    expect(skala(5, 5).tanda.length).toBeGreaterThan(1);
  });
});
