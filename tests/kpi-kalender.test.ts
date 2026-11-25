import { describe, expect, it } from "vitest";
import { bolehHitungKonten } from "@/lib/kpi-kalender";

describe("syarat link Kalender Konten", () => {
  it("periode berjalan tetap menghitung konten lama tanpa link", () => {
    expect(bolehHitungKonten("2026-11-10", null)).toBe(true);
  });
  it("mulai 8 Desember hanya link terisi yang dihitung", () => {
    expect(bolehHitungKonten("2026-12-08", null)).toBe(false);
    expect(bolehHitungKonten("2026-12-08", "   ")).toBe(false);
    expect(bolehHitungKonten("2026-12-08", "https://www.tiktok.com/@contoh/video/1")).toBe(true);
  });
});
