import { describe, expect, it } from "vitest";
import { ADS_COLUMNS, adsByAdvertiser, adsSummary, parseAdsCreativeCsv, selectMarketingAds } from "@/lib/ads-creative";

const line = (changes: Record<string, string> = {}) => {
  const row: Record<string, string> = {
    ADVERTISER: "Wahib", "LINK KONTEN": "https://facebook.com/post/1",
    "NAMA IKLAN": "Iklan A", IMPRESSION: "100", SPEND: "20000", "LINK CLICKS": "5", LEADS: "2",
    "PERIODE MULAI": "2026-11-19", "PERIODE AKHIR": "2026-11-25", ...changes,
  };
  return ADS_COLUMNS.map((name) => `"${(row[name] ?? "").replaceAll('"', '""')}"`).join(",");
};

describe("CSV Creative", () => {
  it("membaca sel berkoma dan multiline tanpa menggabungkan iklan yang memakai post sama", () => {
    const csv = [ADS_COLUMNS.join(","), line({ "NAMA IKLAN": "Iklan, satu\nlanjutan", KETERANGAN: "Winning" }), line({ "NAMA IKLAN": "Iklan B" })].join("\r\n");
    const data = parseAdsCreativeCsv(csv);
    expect(data.rows).toHaveLength(2);
    expect(data.rows[0]["NAMA IKLAN"]).toBe("Iklan, satu\nlanjutan");
    expect(adsSummary(data.rows)).toMatchObject({ ads: 2, links: 1, spend: 40000, impressions: 200, leads: 4, cpl: 10000 });
    expect(adsByAdvertiser(data.rows)[0].winning).toBe(1);
  });

  it("menolak campuran periode", () => {
    const csv = [ADS_COLUMNS.join(","), line(), line({ "PERIODE AKHIR": "2026-11-26" })].join("\n");
    expect(() => parseAdsCreativeCsv(csv)).toThrow("Periode CSV");
  });

  it("memilih produk Marketing, ROMBONGAN, dan semua iklan advertiser Ryant", () => {
    const csv = [ADS_COLUMNS.join(","), line({ PRODUK: "HOLIDAY" }), line({ PRODUK: "3 BULAN" }), line({ PRODUK: "ROMBONGAN" }), line({ ADVERTISER: "ryant", PRODUK: "JUNIORS" }), line({ PRODUK: "JUNIORS" }), line({ PRODUK: "HOLIDAY KO" }), line({ PRODUK: "" })].join("\n");
    expect(selectMarketingAds(parseAdsCreativeCsv(csv).rows).map((r) => r.PRODUK)).toEqual(["HOLIDAY", "3 BULAN", "ROMBONGAN", "JUNIORS"]);
  });
});
