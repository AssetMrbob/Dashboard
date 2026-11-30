import { describe, expect, it } from "vitest";
import { ALL, OUTPUTS, PENDING, STATS, TEAM_SUMMARY, trend } from "@/components/spv3/stats";
import { REPORTS, TODAY } from "@/components/spv3/fixtures";

describe("data contoh SPV v3 konsisten", () => {
  it("laporan hari ini: terkirim = tepat + terlambat", () => {
    expect(ALL.sent).toBe(ALL.onTimeToday + ALL.lateToday);
    expect(ALL.sent + ALL.missingToday).toBe(ALL.members);
  });
  it("komposisi output menjumlah ke total, ide terpisah", () => {
    const by = (a: string) => OUTPUTS.filter((o) => o.approval === a).length;
    expect(by("disetujui") + by("menunggu") + by("ditolak") + by("tidak_perlu")).toBe(ALL.outputs);
    expect(by("disetujui")).toBe(ALL.approved);
    expect(OUTPUTS.some((o) => o.is_idea)).toBe(false);
  });
  it("antrean ACC = to-do selesai berstatus menunggu", () => {
    expect(PENDING.every((p) => p.done && p.approval === "menunggu")).toBe(true);
  });
  it("tren harian menjumlah ke to-do periode", () => {
    expect(trend().reduce((a, b) => a + b.done, 0)).toBe(ALL.periodDone);
  });
  it("disiplin memakai rumus loadDashboard (tepat ÷ hari wajib)", () => {
    for (const s of STATS) expect(s.discipline).toBe(s.expected ? Math.round((s.onTime / s.expected) * 100) : 100);
  });
  it("tim menjumlah ke total", () => {
    expect(TEAM_SUMMARY.reduce((a, t) => a + t.todayDone, 0)).toBe(ALL.todayDone);
  });
  it("laporan yang tersimpan tidak punya jam kirim di masa depan", () => {
    expect(REPORTS.every((r) => r.date <= TODAY)).toBe(true);
  });
});
