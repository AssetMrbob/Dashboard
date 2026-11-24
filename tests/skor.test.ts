import { describe, expect, it } from "vitest";
import { grade, ketepatanWaktu, skorAkhir, skorIndikator, skorKpi } from "@/lib/skor";

const ind = (o: Partial<Parameters<typeof skorIndikator>[0]> = {}) => ({ weight: 10, target: 6, direction: "max" as const, realisasi: 6, ...o });

describe("skorIndikator", () => {
  it("Max: realisasi / target × 100", () => expect(skorIndikator(ind({ target: 90, realisasi: 100 }))).toBeCloseTo(111.11, 2));
  it("tidak dibatasi 100 (target 6, realisasi 12 → 200)", () => expect(skorIndikator(ind({ realisasi: 12 }))).toBe(200));
  it("realisasi kosong → null, kontribusi 0, bobot tetap", () => {
    expect(skorIndikator(ind({ realisasi: null }))).toBeNull();
    expect(skorAkhir(ind({ realisasi: null }))).toBe(0);
  });
  it("Min: target 0 dan realisasi 0 → 100", () => expect(skorIndikator(ind({ direction: "min", target: 0, realisasi: 0 }))).toBe(100));
  it("Min: target 0 tapi realisasi > 0 → 0", () => expect(skorIndikator(ind({ direction: "min", target: 0, realisasi: 2 }))).toBe(0));
  it("Min: target ≠ 0 dihitung seperti Max", () => expect(skorIndikator(ind({ direction: "min", target: 4, realisasi: 2 }))).toBe(50));
  it("Max dengan target 0 tidak error (skor 0)", () => expect(skorIndikator(ind({ target: 0, realisasi: 5 }))).toBe(0));
});

describe("skorKpi", () => {
  it("Σ skor × bobot / 100, dibulatkan 1 desimal", () => {
    // 100×50% + 200×30% + 0×20% = 110
    expect(skorKpi([ind({ weight: 50 }), ind({ weight: 30, realisasi: 12 }), ind({ weight: 20, realisasi: 0 })])).toBe(110);
  });
  it("kasus Reni: target 90%, realisasi 100% → skor 111 (bobot penuh 100)", () => {
    expect(skorKpi([{ weight: 100, target: 90, direction: "max", realisasi: 100 }])).toBe(111.1);
  });
  it("tanpa indikator = 0", () => expect(skorKpi([])).toBe(0));
});

describe("grade", () => {
  it.each([[114.1, "A"], [93, "A"], [92.9, "B"], [82, "B"], [81.9, "C"], [70, "C"], [69.9, null]])("%f → %s", (s, g) => expect(grade(s)).toBe(g));
});

describe("ketepatanWaktu (Reni: H-2 = 1, H-1 = 0,5, H-0 = 0)", () => {
  it.each([["2026-11-08", 1], ["2026-11-01", 1], ["2026-11-09", 0.5], ["2026-11-10", 0], ["2026-11-12", 0]])("selesai %s, deadline 10 Nov → %f", (selesai, v) => {
    expect(ketepatanWaktu("2026-11-10", selesai)).toBe(v);
  });
});
