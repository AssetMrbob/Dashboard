import { describe, expect, it } from "vitest";
import { hitungRevisiNaskah, naskahFromUrl, naskahPath } from "@/lib/naskah-qc";

const ID = "3f2b8c1e-1111-4222-8333-444455556666";
const url = (p: string) => "https://creative.lkbimrbob.com" + p;

describe("naskah QC", () => {
  it("membaca naskah dari link QC dan menolak link lain", () => {
    expect(naskahFromUrl(url(naskahPath("konten", ID)))).toEqual({ kind: "konten", id: ID });
    expect(naskahFromUrl(url(naskahPath("iklan", ID)) + "?mode=operasional")).toEqual({ kind: "iklan", id: ID });
    expect(naskahFromUrl("https://drive.google.com/file/d/abc")).toBeNull();
    expect(naskahFromUrl(null)).toBeNull();
  });
  it("menghitung setiap keputusan revisi, lapis leader maupun SPV", () => {
    const r = (item: string, no: number, layer: number, decision: string | null, at: string) => ({ item_id: item, round_no: no, layer, decision, file_url: url(naskahPath("konten", ID)), submitted_at: at });
    const rounds = [r("a", 1, 1, "revisi", "2026-12-01"), r("a", 2, 1, "revisi", "2026-12-02"), r("a", 3, 1, "acc", "2026-12-03"), r("a", 1, 2, "revisi", "2026-12-04"), r("a", 2, 2, null, "2026-12-05")];
    expect(hitungRevisiNaskah(rounds, { a: "menunggu" }, ID)).toEqual({ revisi: 3, status: "menunggu", itemId: "a" });
    expect(hitungRevisiNaskah([], {}, ID)).toEqual({ revisi: 0, status: null, itemId: null });
  });
});
