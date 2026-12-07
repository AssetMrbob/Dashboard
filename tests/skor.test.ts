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
  it("Min: target > 0, realisasi di bawah atau sama dengan target → 100", () => {
    expect(skorIndikator(ind({ direction: "min", target: 5, realisasi: 0 }))).toBe(100);
    expect(skorIndikator(ind({ direction: "min", target: 5, realisasi: 5 }))).toBe(100);
  });
  it("Min: target > 0, makin banyak melewati target makin kecil skornya", () => {
    expect(skorIndikator(ind({ direction: "min", target: 5, realisasi: 10 }))).toBe(50);
    expect(skorIndikator(ind({ direction: "min", target: 5, realisasi: 20 }))).toBe(25);
    expect(skorIndikator(ind({ direction: "min", target: 5, realisasi: 10 }))!).toBeLessThan(skorIndikator(ind({ direction: "min", target: 5, realisasi: 6 }))!);
  });
  it("Max tidak berubah (tidak dibatasi 100)", () => expect(skorIndikator(ind({ direction: "max", target: 6, realisasi: 12 }))).toBe(200));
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

describe("regresi rapor Cindy 15 Sep–12 Okt 2026 (sheet: Skor KPI 114,1)", () => {
  // [bobot, target, realisasi, skor akhir di sheet]
  const baris: [number, number, number, number][] = [
    [15, 34, 36, 15.88], [15, 18, 22, 18.33], [10, 4, 5, 12.5], [5, 1, 1, 5], [10, 100, 90, 9],
    [10, 31, 31, 10], [10, 6, 12, 20], [5, 90, 88, 4.89], [10, 100, 100, 10], [10, 20, 17, 8.5],
  ];
  const rows = baris.map(([weight, target, realisasi]) => ({ weight, target, realisasi, direction: "max" as const }));
  it("bobot total 100", () => expect(rows.reduce((s, r) => s + r.weight, 0)).toBe(100));
  it.each(baris.map((b, i) => [i + 1, ...b]))("indikator %i: skor akhir sama dengan sheet", (_n, weight, target, realisasi, sheet) => {
    expect(Math.round(skorAkhir({ weight, target, realisasi, direction: "max" }) * 100) / 100).toBe(sheet);
  });
  it("total = 114,1 dan grade A", () => {
    expect(skorKpi(rows)).toBe(114.1);
    expect(grade(skorKpi(rows))).toBe("A");
  });
});
