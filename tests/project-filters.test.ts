import { describe, expect, it } from "vitest";
import { matchesDeadline, sortProjects } from "../src/lib/project-filters";

const today = "2026-12-03";
const p = (deadline: string | null, status: "belum_mulai" | "berjalan" | "selesai" = "berjalan", sort_order = 0) => ({ deadline, status, sort_order });

describe("filter deadline project (REV-006)", () => {
  it("hari ini, 7 hari, 30 hari", () => {
    expect(matchesDeadline(p("2026-12-03"), "hari_ini", today)).toBe(true);
    expect(matchesDeadline(p("2026-12-04"), "hari_ini", today)).toBe(false);
    expect(matchesDeadline(p("2026-12-10"), "7_hari", today)).toBe(true);
    expect(matchesDeadline(p("2026-12-11"), "7_hari", today)).toBe(false);
    expect(matchesDeadline(p("2026-12-02"), "7_hari", today)).toBe(false);
    expect(matchesDeadline(p("2027-01-02"), "30_hari", today)).toBe(true);
    expect(matchesDeadline(p("2027-01-03"), "30_hari", today)).toBe(false);
  });
  it("lewat deadline hanya untuk yang belum selesai", () => {
    expect(matchesDeadline(p("2026-12-02"), "lewat", today)).toBe(true);
    expect(matchesDeadline(p("2026-12-02", "selesai"), "lewat", today)).toBe(false);
    expect(matchesDeadline(p(null), "lewat", today)).toBe(false);
  });
  it("tanpa deadline dan rentang", () => {
    expect(matchesDeadline(p(null), "tanpa", today)).toBe(true);
    expect(matchesDeadline(p("2026-12-05"), "tanpa", today)).toBe(false);
    expect(matchesDeadline(p("2026-12-05"), "rentang", today, { from: "2026-12-05", to: "2026-12-05" })).toBe(true);
    expect(matchesDeadline(p("2026-12-06"), "rentang", today, { from: "2026-12-05", to: "2026-12-05" })).toBe(false);
    expect(matchesDeadline(p(null), "rentang", today, { from: "2026-12-01", to: "" })).toBe(false);
    expect(matchesDeadline(p("2026-12-20"), "rentang", today, { from: "2026-12-01", to: "" })).toBe(true);
  });
  it("urut deadline terdekat, tanpa deadline terakhir; manual memakai sort_order", () => {
    const list = [p(null, "berjalan", 0), p("2026-12-09", "berjalan", 1), p("2026-12-04", "berjalan", 2)];
    expect(sortProjects(list, "deadline").map((x) => x.deadline)).toEqual(["2026-12-04", "2026-12-09", null]);
    expect(sortProjects(list, "manual").map((x) => x.sort_order)).toEqual([0, 1, 2]);
  });
});
