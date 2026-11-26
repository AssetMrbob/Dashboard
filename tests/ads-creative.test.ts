import { describe, expect, it } from "vitest";
import {
  ADS_COLUMNS,
  adsByAdvertiser,
  adsByCreator,
  adsByEditor,
  adsByFormat,
  adsByProduct,
  adsInsights,
  adsSummary,
  getAdUploadDate,
  isNewContent,
  isWinningAd,
  parseAdsCreativeCsv,
  selectMarketingAds,
} from "@/lib/ads-creative";

const line = (changes: Record<string, string> = {}) => {
  const row: Record<string, string> = {
    ADVERTISER: "Wahib", "LINK KONTEN": "https://facebook.com/post/1",
    "NAMA IKLAN": "Iklan A", IMPRESSION: "100", SPEND: "20000", "LINK CLICKS": "5", LEADS: "2",
    "FORMAT KONTEN": "Video", PRODUK: "HOLIDAY", CREATOR: "Budi", EDITOR: "Andi",
    "HOOK RATE %": "32.5", "HOLD RATE %": "14.2", "AVERAGE PLAY TIME": "5.4",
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

  it("memilih semua Ryant dan hanya Holiday dari Khabib", () => {
    const csv = [ADS_COLUMNS.join(","), line({ ADVERTISER: "Khabib", PRODUK: "HOLIDAY" }), line({ ADVERTISER: "Khabib", PRODUK: "ROMBONGAN" }), line({ ADVERTISER: "Thoha", PRODUK: "3 BULAN" }), line({ ADVERTISER: "ryant", PRODUK: "JUNIORS" }), line({ ADVERTISER: "RYANT", PRODUK: "ROMBONGAN" })].join("\n");
    expect(selectMarketingAds(parseAdsCreativeCsv(csv).rows).map((r) => [r.ADVERTISER, r.PRODUK])).toEqual([["Khabib", "HOLIDAY"], ["ryant", "JUNIORS"], ["RYANT", "ROMBONGAN"]]);
  });

  it("mengelompokkan metrik per format, produk, creator, editor, dan menghasilkan insight", () => {
    const csv = [
      ADS_COLUMNS.join(","),
      line({ ADVERTISER: "Ryant", "NAMA IKLAN": "Iklan Win", KETERANGAN: "Winning", SPEND: "50000", LEADS: "5", "HOOK RATE %": "40" }),
      line({ ADVERTISER: "Ryant", "NAMA IKLAN": "Iklan 2", "FORMAT KONTEN": "Carousel", PRODUK: "REGULER", CREATOR: "Siti", EDITOR: "Doni", SPEND: "30000", LEADS: "1" }),
      line({ ADVERTISER: "Ryant", "NAMA IKLAN": "Iklan Boros", SPEND: "150000", LEADS: "0" }),
    ].join("\n");
    const rows = parseAdsCreativeCsv(csv).rows;

    const byFormat = adsByFormat(rows);
    expect(byFormat.map((f) => f.format)).toContain("Video");
    expect(byFormat.map((f) => f.format)).toContain("Carousel");

    const byProduct = adsByProduct(rows);
    expect(byProduct.map((p) => p.product)).toContain("HOLIDAY");
    expect(byProduct.map((p) => p.product)).toContain("REGULER");

    const byCreator = adsByCreator(rows);
    expect(byCreator.map((c) => c.creator)).toContain("Budi");
    expect(byCreator.map((c) => c.creator)).toContain("Siti");

    const byEditor = adsByEditor(rows);
    expect(byEditor.map((e) => e.editor)).toContain("Andi");
    expect(byEditor.map((e) => e.editor)).toContain("Doni");

    const summary = adsSummary(rows);
    expect(summary.winning).toBe(1);
    expect(summary.avgHookRate).toBeGreaterThan(0);

    const insights = adsInsights(rows);
    expect(insights.length).toBeGreaterThanOrEqual(2);
    expect(insights.some((i) => i.nada === "baik")).toBe(true);
    expect(insights.some((i) => i.nada === "perlu")).toBe(true);
  });

  it("menerapkan aturan winning content hanya untuk konten baru (periode ini / 1 periode sebelumnya)", () => {
    const csv = [
      ADS_COLUMNS.join(","),
      line({ "NAMA IKLAN": "Iklan Baru Win", "LINK KONTEN": "https://instagram.com/reel/new1", IMPRESSION: "100", "LINK CLICKS": "3" }), // CTR 3%
      line({ "NAMA IKLAN": "Iklan Lama High CTR", "LINK KONTEN": "https://instagram.com/reel/old1", IMPRESSION: "100", "LINK CLICKS": "4" }), // CTR 4%
      line({ "NAMA IKLAN": "Iklan Baru Low CTR", "LINK KONTEN": "https://instagram.com/reel/new2", IMPRESSION: "100", "LINK CLICKS": "0" }), // CTR 0%
    ].join("\n");
    const rows = parseAdsCreativeCsv(csv).rows;

    // olderLinkSet mencatat link yang sudah ada di snapshot 2 periode lalu atau lebih lama
    const olderLinkSet = new Set(["instagram.com/reel/old1"]);

    const summary = adsSummary(rows, { olderLinkSet });
    expect(summary.ads).toBe(3);
    expect(summary.newAdsCount).toBe(2);
    expect(summary.evergreenAdsCount).toBe(1);
    // Hanya Iklan Baru Win yang dihitung winning (karena Iklan Lama High CTR bukan konten baru)
    expect(summary.winningCtr).toBe(1);
    // Total semua iklan dengan CTR > 1% adalah 2
    expect(summary.winningCtrTotal).toBe(2);
  });

  it("mendeteksi tanggal upload dari nama campaign (seperti April) dan menetapkannya sebagai konten lama", () => {
    const csv = [
      ADS_COLUMNS.join(","),
      line({
        "NAMA IKLAN": "holiday 32 copy",
        CAMPAIGN: "2025/9/29, 2025/4/21 HOLIDAY - sales",
        "PERIODE MULAI": "2026-11-25",
        "PERIODE AKHIR": "2026-11-25",
        "CTR %": "1.50",
      }),
    ].join("\n");
    const row = parseAdsCreativeCsv(csv).rows[0];
    const upload = getAdUploadDate(row);
    expect(upload.monthYear).toBe("April 2025");
    expect(upload.formatted).toBe("21 Apr 2025");
    expect(isNewContent(row, { prevPeriodStart: "2026-11-19" })).toBe(false);
    expect(isWinningAd(row, { prevPeriodStart: "2026-11-19" })).toBe(false);
  });

  it("mengenali tanggal upload 12 Mei untuk iklan 2 bulan dan menetapkannya sebagai konten lama", () => {
    const csv = [
      ADS_COLUMNS.join(","),
      line({
        "NAMA IKLAN": "2 bulan",
        CAMPAIGN: "LKBI REGULER CAMPAIGN WINNING - 20/11/26 - jatim interest beda",
        "PERIODE MULAI": "2026-11-25",
        "PERIODE AKHIR": "2026-11-25",
        "CTR %": "1.09",
      }),
    ].join("\n");
    const row = parseAdsCreativeCsv(csv).rows[0];
    const upload = getAdUploadDate(row);
    expect(upload.monthYear).toBe("Mei 2025");
    expect(upload.formatted).toBe("12 Mei 2025");
    expect(isNewContent(row, { prevPeriodStart: "2026-11-19" })).toBe(false);
    expect(isWinningAd(row, { prevPeriodStart: "2026-11-19" })).toBe(false);
  });
});
