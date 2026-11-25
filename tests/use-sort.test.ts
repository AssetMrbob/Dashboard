import { describe, expect, it } from "vitest";
import { sortRows } from "@/lib/use-sort";

const rows = [
  { n: "Cindy", v: 300 },
  { n: "ani", v: null },
  { n: "Budi", v: 1000 },
  { n: "Dewi", v: 20 },
];

describe("sortRows (urut tabel lewat judul kolom)", () => {
  it("angka: tertinggi dulu (desc), lalu terendah (asc); kosong selalu di bawah", () => {
    expect(sortRows(rows, (r) => r.v, "desc").map((r) => r.n)).toEqual(["Budi", "Cindy", "Dewi", "ani"]);
    expect(sortRows(rows, (r) => r.v, "asc").map((r) => r.n)).toEqual(["Dewi", "Cindy", "Budi", "ani"]);
  });
  it("teks: A–Z tanpa peduli huruf besar/kecil", () => {
    expect(sortRows(rows, (r) => r.n, "asc").map((r) => r.n)).toEqual(["ani", "Budi", "Cindy", "Dewi"]);
  });
  it("teks berangka diurutkan sebagai angka (Video 2 sebelum Video 10)", () => {
    const x = [{ t: "Video 10" }, { t: "Video 2" }];
    expect(sortRows(x, (r) => r.t, "asc").map((r) => r.t)).toEqual(["Video 2", "Video 10"]);
  });
  it("tanggal ISO: terbaru dulu saat desc", () => {
    const x = [{ d: "2026-11-10T05:00:00Z" }, { d: "2026-11-23T05:00:00Z" }];
    expect(sortRows(x, (r) => r.d, "desc")[0].d).toBe("2026-11-23T05:00:00Z");
  });
});
