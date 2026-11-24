import { describe, expect, it } from "vitest";
import { hitungNilaiRevisi, jenisProject, labelNilaiRevisi, tallyDariItems, validUrlHttp } from "@/lib/qc";

describe("nilai revisi (rumus qc-dashboard)", () => {
  it("kosong = null", () => expect(hitungNilaiRevisi({ noRevisi: 0, minor: 0, major: 0 })).toBeNull());
  it("semua no revisi = 100", () => expect(hitungNilaiRevisi({ noRevisi: 4, minor: 0, major: 0 })).toBe(100));
  it("minor 0.5, major 0", () => expect(hitungNilaiRevisi({ noRevisi: 1, minor: 2, major: 1 })).toBe(50));
  it("semua major = 0", () => expect(hitungNilaiRevisi({ noRevisi: 0, minor: 0, major: 3 })).toBe(0));
  it("dibulatkan", () => expect(hitungNilaiRevisi({ noRevisi: 1, minor: 0, major: 2 })).toBe(33));
});

describe("label", () => {
  it("ambang 75 dan 50", () => {
    expect(labelNilaiRevisi(75)).toBe("Sangat Baik");
    expect(labelNilaiRevisi(74)).toBe("Cukup Baik");
    expect(labelNilaiRevisi(50)).toBe("Cukup Baik");
    expect(labelNilaiRevisi(49)).toBe("Perlu Ditingkatkan");
  });
});

describe("jenis project", () => {
  it("tanpa putaran revisi = no_revisi", () => expect(jenisProject([{ decision: "acc", jenis: null }])).toBe("no_revisi"));
  it("minor saja = minor", () =>
    expect(jenisProject([{ decision: "revisi", jenis: "minor" }, { decision: "acc", jenis: null }])).toBe("minor"));
  it("ada satu major = major", () =>
    expect(
      jenisProject([{ decision: "revisi", jenis: "minor" }, { decision: "revisi", jenis: "major" }, { decision: "acc", jenis: null }]),
    ).toBe("major"));
});

describe("tally", () => {
  it("hanya yang ACC leader dihitung, termasuk yang diteruskan ke SPV", () => {
    const acc = "2026-11-24T00:00:00Z";
    const t = tallyDariItems([
      { acc_at: acc, jenis: "no_revisi" },
      { acc_at: acc, jenis: "minor" },
      { acc_at: acc, jenis: "major" }, // sedang di lapis SPV, tetap dihitung dari lapis 1
      { acc_at: null, jenis: null }, // masih revisi / ditolak / menunggu
    ]);
    expect(t).toEqual({ noRevisi: 1, minor: 1, major: 1 });
  });
});

describe("validUrlHttp", () => {
  it("terima https drive", () => expect(validUrlHttp("https://drive.google.com/file/d/abc/view")).toBe(true));
  it("tolak javascript:", () => expect(validUrlHttp("javascript:alert(1)")).toBe(false));
  it("tolak bukan url", () => expect(validUrlHttp("abc")).toBe(false));
});
