import { describe, expect, it } from "vitest";
import {
  iklanMarketing, parseGoogleAds, parseTikTokAds, parseYtReport, pisahMarketing, rentangHari,
  ringkasIklan, tebakProduk, totalIklan, ytHarian, ytRingkas,
} from "@/lib/integrasi/ads-api";

const googleResp = {
  results: [
    { segments: { date: "2026-12-01" }, campaign: { name: "LKBI Holiday Leads" }, adGroup: { name: "AG1" },
      adGroupAd: { ad: { id: "111", name: "" } }, metrics: { impressions: "1000", clicks: "20", costMicros: "50000000000", conversions: 4 } },
    { segments: { date: "2026-12-02" }, campaign: { name: "LKBI Holiday Leads" }, adGroup: { name: "AG1" },
      adGroupAd: { ad: { id: "111", name: "Video A" } }, metrics: { impressions: "500", clicks: "5", costMicros: "25000000000", conversions: 1 } },
    { segments: { date: "bukan-tanggal" }, adGroupAd: { ad: { id: "222" } }, metrics: {} },
  ],
};

describe("parseGoogleAds", () => {
  it("membaca baris harian dan mengubah costMicros ke rupiah", () => {
    const rows = parseGoogleAds(googleResp, "Khabib");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ adId: "111", adName: "AG1", spend: 50000, impressions: 1000, advertiser: "Khabib" });
  });
  it("respons tanpa results berarti kosong", () => {
    expect(parseGoogleAds({}, "Ryant")).toEqual([]);
  });
  it("menolak bentuk yang salah", () => {
    expect(() => parseGoogleAds({ results: "x" }, "Ryant")).toThrow();
  });
});

describe("parseTikTokAds", () => {
  const resp = { code: 0, data: { page_info: { total_page: 2 }, list: [
    { dimensions: { ad_id: "900", stat_time_day: "2026-12-01 00:00:00" },
      metrics: { ad_name: "Hook guru", campaign_name: "Leads Des", spend: "120000.5", impressions: "8000", clicks: "80",
        conversion: "3", video_play_actions: "7000", video_watched_2s: "2400", video_watched_6s: "960" } },
  ] } };
  it("membaca metrik termasuk tonton 2/6 detik", () => {
    const { rows, totalPage } = parseTikTokAds(resp);
    expect(totalPage).toBe(2);
    expect(rows[0]).toMatchObject({ adId: "900", date: "2026-12-01", spend: 120000.5, watched2s: 2400 });
  });
  it("kode selain 0 jadi error tanpa membocorkan isi", () => {
    expect(() => parseTikTokAds({ code: 40001, message: "secret detail" })).toThrow("kode 40001");
  });
});

describe("aturan Marketing (aturan lama CSV)", () => {
  it("Ryant semua, Khabib hanya HOLIDAY, Wahib tidak", () => {
    expect(iklanMarketing("google", "Ryant", null)).toBe(true);
    expect(iklanMarketing("google", "Khabib", "HOLIDAY")).toBe(true);
    expect(iklanMarketing("google", "Khabib", "REGULER")).toBe(false);
    expect(iklanMarketing("google", "Khabib", null)).toBe(false);
    expect(iklanMarketing("google", "Wahib", "HOLIDAY")).toBe(false);
    expect(iklanMarketing("tiktok", "TikTok", null)).toBe(true);
  });
  it("tebak produk dari nama campaign", () => {
    expect(tebakProduk("LKBI Holiday Leads")).toBe("HOLIDAY");
    expect(tebakProduk("Program 3bulan")).toBe("3 BULAN");
    expect(tebakProduk("Brand awareness")).toBeNull();
  });
});

describe("ringkasIklan", () => {
  it("menjumlah per iklan, menghitung CTR/CPA, dan label produk mengalahkan tebakan", () => {
    const daily = parseGoogleAds(googleResp, "Khabib");
    const [row] = ringkasIklan(daily);
    expect(row).toMatchObject({ impressions: 1500, clicks: 25, spend: 75000, conversions: 5, days: 2, produk: "HOLIDAY", adName: "Video A" });
    expect(row.ctr).toBeCloseTo(1.6667, 3);
    expect(row.cpa).toBe(15000);
    const [dilabel] = ringkasIklan(daily, [{ platform: "google", ad_id: "111", produk: "reguler", creator_id: null, editor_id: null, catatan: null }]);
    expect(dilabel.produk).toBe("REGULER");
    expect(dilabel.produkDariLabel).toBe(true);
    expect(pisahMarketing([dilabel]).tersembunyi).toHaveLength(1);
  });
  it("hook 2 dtk dan hold 6 dtk TikTok", () => {
    const { rows } = parseTikTokAds({ code: 0, data: { list: [
      { dimensions: { ad_id: "1", stat_time_day: "2026-12-01" }, metrics: { impressions: "1000", video_watched_2s: "300", video_watched_6s: "150" } },
    ] } });
    const [r] = ringkasIklan(rows);
    expect(r.hook2).toBe(30);
    expect(r.hold6).toBe(50);
    expect(totalIklan([r]).ads).toBe(1);
  });
});

describe("rentangHari", () => {
  it("berakhir kemarin WIB dan hanya menerima 7/14/28", () => {
    expect(rentangHari(7, "2026-12-07")).toEqual({ start: "2026-11-30", end: "2026-12-06", hari: 7 });
    expect(rentangHari(99, "2026-12-07").hari).toBe(7);
  });
});

describe("YouTube Analytics", () => {
  const resp = {
    columnHeaders: [{ name: "day" }, { name: "views" }, { name: "estimatedMinutesWatched" }, { name: "averageViewPercentage" },
      { name: "subscribersGained" }, { name: "subscribersLost" }],
    rows: [["2026-12-02", 100, 300, 40, 5, 1], ["2026-12-01", 300, 600, 20, 3, 0]],
  };
  it("parse dan ringkas dengan rata-rata tertimbang views", () => {
    const hari = ytHarian(parseYtReport(resp));
    expect(hari[0].day).toBe("2026-12-01");
    const s = ytRingkas(hari);
    expect(s).toMatchObject({ views: 400, minutes: 900, gained: 8, lost: 1, netSubs: 7 });
    expect(s.avgViewPct).toBe(25);
  });
  it("menolak respons tanpa header", () => {
    expect(() => parseYtReport({ rows: [] })).toThrow();
  });
});

import { namaRapi, lolosCtr } from "@/lib/integrasi/ads-api";
describe("namaRapi & lolosCtr", () => {
  it("merapikan nama berkas video TikTok", () => {
    expect(namaRapi("10.1 [Ads] Holiday 4 - No HP (1)_NDpZorMV.mp4_holiday 10")).toBe("10.1 [Ads] Holiday 4 - No HP (1) holiday 10");
    expect(namaRapi("SnapSave_App_451012387408566_1080p_SalojTVy.mp4_holiday win 3 benefit suasana kelas")).toBe("holiday win 3 benefit suasana kelas");
    expect(namaRapi("Ad group 1")).toBe("Ad group 1");
  });
  it("target CTR lebih dari 1%", () => {
    expect(lolosCtr(1.2)).toBe(true);
    expect(lolosCtr(1)).toBe(false);
    expect(lolosCtr(null)).toBe(false);
  });
});

import { angkaId } from "@/lib/integrasi/ads-api";
describe("angkaId", () => {
  it("format Indonesia", () => {
    expect(angkaId(145000)).toBe("145.000");
    expect(angkaId(12.345, 1)).toBe("12,3");
  });
});
