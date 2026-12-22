import { describe, expect, it } from "vitest";
import { EMPTY_FILTER, NONE, countDone, filterHistory, groupByDate, historyPeriods, sortHistory, valueOptions, type HistoryTodo } from "@/lib/todo-history";

const t = (id: string, o: Partial<HistoryTodo> = {}): HistoryTodo => ({
  id, user_id: "a", team_id: "s", date: "2026-12-08", title: "Edit Reels", progress: 0, done: false, done_at: null,
  output_type: null, category: null, is_idea: false, carried_from: null, start_time: null, sort_order: 0, work_url: null, ...o,
});
const rows = [
  t("1", { date: "2026-12-10", done: true, carried_from: "2026-12-08", category: "Konten" }),
  t("2", { user_id: "b", team_id: "m", output_type: "Desain", title: "Desain poster promo" }),
  t("3", { done: true, output_type: "desain ", category: " " }),
];
const nama = (id: string) => ({ a: "Zakki", b: "Alin" })[id] ?? "";

describe("riwayat to-do", () => {
  it("urut dari hari pertama, lalu nama anggota, tiap tugas sekali", () => {
    const g = groupByDate(sortHistory(rows, nama));
    expect(g.map((x) => [x.date, x.rows.map((r) => r.id), x.done])).toEqual([["2026-12-08", ["2", "3"], 1], ["2026-12-10", ["1"], 1]]);
  });
  it("menggabungkan filter", () => {
    const ids = (f: object, skip?: ("status" | "member")[]) => filterHistory(rows, { ...EMPTY_FILTER, ...f }, skip).map((r) => r.id);
    expect(ids({})).toEqual(["1", "2", "3"]);
    expect(ids({ status: "selesai" })).toEqual(["1", "3"]);
    expect(ids({ status: "belum" })).toEqual(["2"]);
    expect(ids({ output: "Desain" })).toEqual(["2", "3"]);
    expect(ids({ output: NONE })).toEqual(["1"]);
    expect(ids({ category: NONE })).toEqual(["2", "3"]);
    expect(ids({ team: "s", member: "a", q: "reels edit" })).toEqual(["1", "3"]);
    expect(ids({ status: "selesai", member: "b" }, ["status"])).toEqual(["2"]);
    expect(countDone(rows)).toBe(2);
  });
  it("pilihan nilai tidak dobel karena huruf/spasi", () => {
    expect(valueOptions(rows, "output_type")).toEqual({ options: [{ value: "Desain", count: 2 }], none: 1 });
  });
  it("hanya periode yang sudah mulai dan punya data", () => {
    const p = (id: string, start_date: string, end_date: string) => ({ id, start_date, end_date, status: "arsip" as const });
    const all = [p("lama", "2026-11-10", "2026-12-07"), p("kini", "2026-12-08", "2027-01-04"), p("nanti", "2027-01-05", "2027-02-01")];
    expect(historyPeriods(all, "2026-12-22", "2026-12-08").map((x) => x.id)).toEqual(["kini"]);
    expect(historyPeriods(all, "2027-01-06", "2026-12-08").map((x) => x.id)).toEqual(["nanti", "kini"]);
    expect(historyPeriods(all, "2026-12-22", null).map((x) => x.id)).toEqual(["kini"]);
  });
});
