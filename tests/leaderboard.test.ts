import { describe, expect, it } from "vitest";
import { susunPeringkat } from "@/lib/leaderboard";

const ind = (realisasi: number | null, valid: boolean) => ({ weight: 100, target: 100, direction: "max" as const, realisasi, valid });

describe("susunPeringkat", () => {
  it("mengurutkan dari skor tertinggi", () => {
    const r = susunPeringkat([
      { id: "a", nama: "Ani", tim: "S", indikator: [ind(80, true)] },
      { id: "b", nama: "Budi", tim: "S", indikator: [ind(120, true)] },
    ]);
    expect(r.map((x) => x.nama)).toEqual(["Budi", "Ani"]);
    expect(r[0].skor).toBe(120);
  });
  it("realisasi belum valid dihitung 0", () => {
    const r = susunPeringkat([{ id: "a", nama: "Ani", tim: "S", indikator: [ind(150, false)] }]);
    expect(r[0].skor).toBe(0);
    expect(r[0].valid).toBe(0);
  });
  it("skor sama → peringkat sama, berikutnya melompat", () => {
    const r = susunPeringkat([
      { id: "a", nama: "Ani", tim: "S", indikator: [ind(90, true)] },
      { id: "b", nama: "Budi", tim: "S", indikator: [ind(90, true)] },
      { id: "c", nama: "Cici", tim: "S", indikator: [ind(50, true)] },
    ]);
    expect(r.map((x) => x.peringkat)).toEqual([1, 1, 3]);
  });
  it("skor sama berantai: semua yang sama ikut peringkat yang sama", () => {
    const r = susunPeringkat([
      { id: "a", nama: "Ani", tim: "S", indikator: [ind(90, true)] },
      { id: "b", nama: "Budi", tim: "S", indikator: [ind(0, true)] },
      { id: "c", nama: "Cici", tim: "S", indikator: [ind(0, true)] },
      { id: "d", nama: "Dedi", tim: "S", indikator: [ind(0, true)] },
    ]);
    expect(r.map((x) => x.peringkat)).toEqual([1, 2, 2, 2]);
  });
  it("orang tanpa indikator tidak ikut", () => {
    expect(susunPeringkat([{ id: "a", nama: "Ani", tim: "S", indikator: [] }])).toEqual([]);
  });
});
