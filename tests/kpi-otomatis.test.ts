import { describe, expect, it } from "vitest";
import { usulanOtomatis } from "@/lib/kpi-otomatis";

const base = { start: "2026-11-10", end: "2026-12-07", todos: [], projects: [], laporanTanggal: [], outputTypes: ["Naskah Iklan", "Desain"] };
const ind = (name: string, source = "otomatis") => ({ id: "x", name, source });
const todo = (o: Partial<{ done: boolean; done_at: string | null; deadline: string | null; date: string; output_type: string | null; category: string | null; is_idea: boolean; approval: string }>) =>
  ({ done: true, done_at: "2026-11-20T03:00:00Z", deadline: null, date: "2026-11-20", output_type: null, category: null, is_idea: false, approval: "tidak_perlu", ...o });

describe("usulanOtomatis", () => {
  it("indikator manual tidak dihitung", () => {
    expect(usulanOtomatis(ind("Daily report", "manual"), base)).toBeNull();
  });
  it("daily report: hari unik di periode saja", () => {
    const r = usulanOtomatis(ind("Daily report terisi"), { ...base, laporanTanggal: ["2026-11-10", "2026-11-11", "2026-11-11", "2026-12-08", "2026-11-09"] });
    expect(r?.nilai).toBe(2);
  });
  it("project: Reni H-2=1, H-1=0,5, H-0=0 → 50%", () => {
    const p = (deadline: string, completed_at: string) => ({ status: "selesai", archived: false, deadline, completed_at });
    const r = usulanOtomatis(ind("Penyelesaian project intime"), { ...base, projects: [
      p("2026-11-22", "2026-11-20T03:00:00Z"), p("2026-11-22", "2026-11-21T03:00:00Z"), p("2026-11-22", "2026-11-22T03:00:00Z"),
    ] });
    expect(r?.nilai).toBe(50);
  });
  it("project tanpa data → tidak ada usulan", () => {
    expect(usulanOtomatis(ind("Kedisiplinan project"), base)).toBeNull();
  });
  it("request ontime: selesai ≤ deadline dibanding semua request jatuh tempo", () => {
    const r = usulanOtomatis(ind("Request selesai ontime"), { ...base, todos: [
      todo({ category: "Request", deadline: "2026-11-21", done_at: "2026-11-21T05:00:00Z" }),
      todo({ category: "request", deadline: "2026-11-21", done_at: "2026-11-22T05:00:00Z" }),
      todo({ category: "Request", deadline: "2026-11-25", done: false, done_at: null }),
      todo({ category: "Lain", deadline: "2026-11-21" }),
    ] });
    expect(r?.nilai).toBe(33.3);
  });
  it("ide/trend: hitung to-do bertanda ide di periode", () => {
    const r = usulanOtomatis(ind("Ide editing/trend baru"), { ...base, todos: [todo({ is_idea: true }), todo({ is_idea: true, date: "2026-10-01" }), todo({})] });
    expect(r?.nilai).toBe(1);
  });
  it("dealdone: jenis output di nama indikator, harus disetujui leader", () => {
    const r = usulanOtomatis(ind("Naskah iklan dealdone"), { ...base, todos: [
      todo({ output_type: "Naskah Iklan", approval: "disetujui" }),
      todo({ output_type: "Naskah Iklan", approval: "menunggu" }),
      todo({ output_type: "Desain", approval: "disetujui" }),
    ] });
    expect(r?.nilai).toBe(1);
  });
  it("dealdone: batas periode memakai tanggal WIB", () => {
    const r = usulanOtomatis(ind("Desain request dealdone"), { ...base, todos: [todo({ output_type: "Desain", approval: "disetujui", done_at: "2026-12-07T18:00:00Z" })] });
    expect(r?.nilai).toBe(0); // 8 Des 01.00 WIB = di luar periode
  });
});
