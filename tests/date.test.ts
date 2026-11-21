import { describe, expect, it } from "vitest";
import { addDays, diffDays, isWeekend, nowWib, todayWib, workdaysBetween } from "@/lib/date";

describe("todayWib", () => {
  it("memakai tanggal WIB (UTC+7), bukan UTC", () => {
    expect(todayWib(new Date("2026-11-20T16:59:59Z"))).toBe("2026-11-20"); // 23.59.59 WIB
    expect(todayWib(new Date("2026-11-20T17:00:00Z"))).toBe("2026-11-21"); // 00.00 WIB
  });
  it("pergantian tahun mengikuti WIB", () => {
    expect(todayWib(new Date("2026-12-31T16:59:00Z"))).toBe("2026-12-31");
    expect(todayWib(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01-01");
  });
});

describe("nowWib", () => {
  it("tengah malam WIB = jam 0, bukan 24", () => {
    expect(nowWib(new Date("2026-11-20T17:00:00Z"))).toEqual({ h: 0, m: 0, minutes: 0 });
    expect(nowWib(new Date("2026-11-20T17:05:00Z"))).toEqual({ h: 0, m: 5, minutes: 5 });
  });
  it("jam sore WIB", () => {
    expect(nowWib(new Date("2026-11-21T09:30:00Z"))).toEqual({ h: 16, m: 30, minutes: 990 });
    expect(nowWib(new Date("2026-11-21T16:59:00Z"))).toEqual({ h: 23, m: 59, minutes: 1439 });
  });
});

describe("addDays", () => {
  it("maju, mundur, dan melewati akhir bulan/tahun", () => {
    expect(addDays("2026-11-21", 1)).toBe("2026-11-22");
    expect(addDays("2026-11-01", -1)).toBe("2026-10-31");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); // kabisat
    expect(addDays("2026-11-21", 0)).toBe("2026-11-21");
  });
});

describe("isWeekend", () => {
  it("Sabtu & Minggu akhir pekan, Senin–Jumat tidak", () => {
    expect(isWeekend("2026-11-21")).toBe(true); // Sabtu
    expect(isWeekend("2026-11-22")).toBe(true); // Minggu
    expect(isWeekend("2026-11-23")).toBe(false); // Senin
    expect(isWeekend("2026-11-20")).toBe(false); // Jumat
  });
});

describe("workdaysBetween", () => {
  it("hanya Senin–Jumat, inklusif", () => {
    expect(workdaysBetween("2026-11-16", "2026-11-22")).toEqual([
      "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20",
    ]);
  });
  it("melewati pergantian tahun", () => {
    expect(workdaysBetween("2026-12-30", "2027-01-04")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-04"]);
  });
  it("rentang akhir pekan saja / terbalik = kosong", () => {
    expect(workdaysBetween("2026-11-21", "2026-11-22")).toEqual([]);
    expect(workdaysBetween("2026-11-25", "2026-11-23")).toEqual([]);
  });
});

describe("diffDays", () => {
  it("selisih hari kalender (b - a)", () => {
    expect(diffDays("2026-11-21", "2026-11-21")).toBe(0);
    expect(diffDays("2026-11-21", "2026-11-28")).toBe(7);
    expect(diffDays("2026-11-28", "2026-11-21")).toBe(-7);
    expect(diffDays("2026-12-31", "2027-01-01")).toBe(1);
    expect(diffDays("2026-01-01", "2027-01-01")).toBe(365);
  });
});
