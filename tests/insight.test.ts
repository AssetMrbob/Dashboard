import { describe, expect, it } from "vitest";
import {
  hasProblem, kpiTargetInsights, kpiTargetSummary, laporanInsights, projectInsights, projectSummary, projectTiles,
  todoInsights, todoSummary, todoTiles, toneByPct, type LaporanMember,
} from "@/lib/insight";
import { workdaysBetween } from "@/lib/date";

const TODAY = "2026-11-24";

describe("hasProblem", () => {
  it.each([["", false], ["  ", false], ["Tidak ada", false], ["tidak ada.", false], ["-", false], ["Nihil", false], ["aman", false],
    ["Server upload lambat", true], ["Tidak ada brief dari klien", true]])("%j → %s", (t, v) => expect(hasProblem(t)).toBe(v));
  it("null dan undefined bukan problem", () => { expect(hasProblem(null)).toBe(false); expect(hasProblem(undefined)).toBe(false); });
});

describe("toneByPct", () => {
  it.each([[100, "good"], [150, "good"], [85, "info"], [65, "warn"], [10, "bad"]])("%i%% → %s", (p, t) => expect(toneByPct(p)).toBe(t));
});

const todo = (o: Partial<Parameters<typeof todoSummary>[0][number]> = {}) =>
  ({ done: false, progress: 0, deadline: null, output_type: null, approval: "tidak_perlu" as const, carried_from: null, ...o });

describe("todoSummary & insight", () => {
  it("hari kosong: tidak membagi nol", () => {
    const s = todoSummary([], TODAY);
    expect(s).toMatchObject({ total: 0, done: 0, avgProgress: 0 });
    expect(todoTiles(s)[0].value).toBe("0/0");
    expect(todoInsights(s, { isOwn: true, name: "Bayu", isToday: true })[0].text).toMatch(/belum menulis to-do/);
  });
  it("menghitung selesai, lewat deadline, dan output", () => {
    const s = todoSummary([
      todo({ done: true, output_type: "Desain" }),
      todo({ deadline: "2026-11-20" }),
      todo({ deadline: TODAY, output_type: "Video", progress: 40 }),
    ], TODAY);
    expect(s).toMatchObject({ total: 3, done: 1, overdue: 1, dueSoon: 1, outputs: 2, outputsDone: 1 });
    expect(s.avgProgress).toBe(Math.round((100 + 0 + 40) / 3));
    const ins = todoInsights(s, { isOwn: false, name: "Cindy", isToday: true });
    expect(ins[0].tone).toBe("bad"); // yang paling mendesak di atas
  });
  it("semua selesai", () => {
    const s = todoSummary([todo({ done: true }), todo({ done: true })], TODAY);
    expect(todoInsights(s, { isOwn: true, name: "x", isToday: true })[0]).toMatchObject({ tone: "good" });
  });
  it("tile ACC hanya muncul bila diminta", () => {
    const s = todoSummary([], TODAY);
    expect(todoTiles(s)).toHaveLength(4);
    expect(todoTiles(s, 2)).toHaveLength(5);
  });
});

const proj = (o: Record<string, unknown> = {}) => ({
  title: "P", status: "berjalan" as const, deadline: null, archived: false, progress: 0, completed_at: null,
  target_value: null, actual_value: null, ...o,
}) as Parameters<typeof projectSummary>[0][number];

describe("projectSummary & insight", () => {
  it("tanpa project", () => {
    const s = projectSummary([], TODAY);
    expect(s.active).toBe(0);
    expect(projectInsights(s)[0].text).toMatch(/Belum ada target aktif/);
    expect(projectTiles(s)[3].value).toBe("-");
  });
  it("arsip tidak dihitung; telat dan mepet terdeteksi", () => {
    const s = projectSummary([
      proj({ title: "Telat", deadline: "2026-11-20" }),
      proj({ title: "Mepet", deadline: "2026-11-25" }),
      proj({ title: "Lama", archived: true, deadline: "2026-01-01" }),
      proj({ title: "Selesai", status: "selesai", progress: 100, deadline: "2026-11-10", completed_at: "2026-11-07T05:00:00Z" }),
    ], TODAY);
    expect(s.active).toBe(3);
    expect(s.telat.map((p) => p.title)).toEqual(["Telat"]);
    expect(s.mepet.map((p) => p.title)).toEqual(["Mepet"]);
    expect(s.kedisiplinan).toBe(100);
  });
  it("kedisiplinan memakai tanggal WIB, bukan UTC", () => {
    // 8 Nov 18.30 UTC = 9 Nov 01.30 WIB → H-1 (0,5 = 50%). Kalau salah memakai UTC akan H-2 (100%).
    const s = projectSummary([proj({ status: "selesai", deadline: "2026-11-10", completed_at: "2026-11-08T18:30:00Z" })], TODAY);
    expect(s.kedisiplinan).toBe(50);
  });
  it("capaian angka target", () => {
    const s = projectSummary([proj({ target_value: 10, actual_value: 5 }), proj({ target_value: 10, actual_value: null })], TODAY);
    expect(s.targetPct).toBe(25);
  });
});

describe("laporanInsights", () => {
  const m = (o: Partial<LaporanMember> = {}): LaporanMember => ({
    id: "1", nickname: "Cindy", todayReported: true, discipline: 100, periodDone: 10, periodTotal: 10, recent: [true, true], problemCount: 0, ...o,
  });
  const base = { today: TODAY, isWorkday: true, pastDone: false, trendNow: 0, trendBefore: 0 };

  it("tanpa anggota", () => expect(laporanInsights({ ...base, members: [] })[0].tone).toBe("info"));
  it("semua beres", () => {
    const r = laporanInsights({ ...base, members: [m(), m({ id: "2", nickname: "Dewi" })] });
    expect(r).toHaveLength(1);
    expect(r[0].tone).toBe("good");
  });
  it("belum lapor setelah 16.30 = bad, sebelum = info", () => {
    expect(laporanInsights({ ...base, pastDone: true, members: [m({ todayReported: false })] })[0].tone).toBe("bad");
    expect(laporanInsights({ ...base, pastDone: false, members: [m({ todayReported: false })] })[0].tone).toBe("info");
  });
  it("tidak lapor dua hari berturut-turut", () => {
    const r = laporanInsights({ ...base, members: [m({ recent: [false, false, true] })] });
    expect(r.some((i) => i.tone === "bad" && /berturut/.test(i.text))).toBe(true);
  });
  it("akhir pekan tidak menuntut laporan hari ini", () => {
    const r = laporanInsights({ ...base, isWorkday: false, members: [m({ todayReported: false })] });
    expect(r.some((i) => /belum lapor/.test(i.text))).toBe(false);
  });
  it("tren turun 20%+ ditandai, naik 20%+ dipuji", () => {
    expect(laporanInsights({ ...base, members: [m()], trendNow: 10, trendBefore: 20 }).some((i) => i.tone === "warn" && /turun 50%/.test(i.text))).toBe(true);
    expect(laporanInsights({ ...base, members: [m()], trendNow: 30, trendBefore: 20 }).some((i) => /naik 50%/.test(i.text))).toBe(true);
    // pembanding terlalu kecil: tidak dinilai
    expect(laporanInsights({ ...base, members: [m()], trendNow: 0, trendBefore: 3 })).toHaveLength(1);
  });
  it("paling banyak 5 insight, yang mendesak dulu", () => {
    const r = laporanInsights({
      ...base, pastDone: true, trendNow: 1, trendBefore: 20,
      members: [m({ todayReported: false, recent: [false, false], discipline: 40, problemCount: 3, periodDone: 1, periodTotal: 10 })],
    });
    expect(r.length).toBeLessThanOrEqual(5);
    expect(r[0].tone).toBe("bad");
  });
});

describe("kpiTarget", () => {
  const ind = (o: Record<string, unknown> = {}) => ({ name: "I", weight: 10, target: 1, direction: "max" as const, source: "otomatis" as const, ...o }) as Parameters<typeof kpiTargetSummary>[0][number];
  const period = { start_date: "2026-11-10", end_date: "2026-12-07" };
  it("bobot pas 100", () => {
    const s = kpiTargetSummary(Array.from({ length: 10 }, () => ind()), period, TODAY, workdaysBetween);
    expect(s.totalWeight).toBe(100);
    expect(kpiTargetInsights(s, "Cindy")[0].tone).toBe("good");
  });
  it("bobot tidak 100 ditandai", () => {
    const s = kpiTargetSummary([ind({ weight: 60 }), ind({ weight: 30 })], period, TODAY, workdaysBetween);
    expect(kpiTargetInsights(s, "Cindy")[0]).toMatchObject({ tone: "bad" });
  });
  it("tanpa indikator dan tanpa periode tidak error", () => {
    const s = kpiTargetSummary([], null, TODAY, workdaysBetween);
    expect(s).toMatchObject({ n: 0, total: 0, left: 0 });
    expect(kpiTargetInsights(s, "Cindy")).toHaveLength(1);
  });
  it("sisa hari kerja tidak negatif setelah periode berakhir", () => {
    const s = kpiTargetSummary([ind()], { start_date: "2026-10-01", end_date: "2026-10-30" }, TODAY, workdaysBetween);
    expect(s.left).toBe(0);
  });
  it("indikator manual dan tanpa target terdeteksi", () => {
    const s = kpiTargetSummary([ind({ source: "manual" }), ind({ target: 0, name: "Tanpa target" })], period, TODAY, workdaysBetween);
    expect(s.manual).toBe(1);
    expect(s.noTarget.map((r) => r.name)).toEqual(["Tanpa target"]);
  });
});

describe("kedisiplinan = rata-rata ketepatan waktu (Intime 1, Ontime 0,5, Overtime 0)", () => {
  it("H-2, H-1, H-0 → (1 + 0,5 + 0) / 3 = 50%", () => {
    const s = projectSummary([
      proj({ status: "selesai", deadline: "2026-11-10", completed_at: "2026-11-08T03:00:00Z" }),
      proj({ status: "selesai", deadline: "2026-11-10", completed_at: "2026-11-09T03:00:00Z" }),
      proj({ status: "selesai", deadline: "2026-11-10", completed_at: "2026-11-10T03:00:00Z" }),
    ], TODAY);
    expect(s.kedisiplinan).toBe(50);
  });
});
