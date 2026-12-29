import { describe, expect, it } from "vitest";
import { bandingkanKata, tanpaCoretan } from "@/lib/text-diff";
import { blocksToText } from "@/lib/block-text";

describe("bandingkanKata", () => {
  it("menandai hanya kata yang berubah", () => {
    expect(bandingkanKata("aku suka makan nasi", "aku suka makan mie")).toEqual([{ t: "aku suka makan ", k: "sama" }, { t: "nasi", k: "hapus" }, { t: "mie", k: "tambah" }]);
  });
  it("menampilkan utuh bila hampir semua berubah, dan aman untuk teks kosong", () => {
    expect(bandingkanKata("satu dua tiga", "empat lima enam")).toEqual([{ t: "satu dua tiga", k: "hapus" }, { t: "empat lima enam", k: "tambah" }]);
    expect(bandingkanKata("", "baru")).toEqual([{ t: "baru", k: "tambah" }]);
    expect(bandingkanKata("lama", "")).toEqual([{ t: "lama", k: "hapus" }]);
    expect(bandingkanKata("", "")).toEqual([]);
  });
  it("sisi lama dan baru bisa disusun ulang persis", () => {
    const a = "satu dua  tiga\n\nempat lima", b = "satu tiga\n\nempat enam lima";
    const d = bandingkanKata(a, b);
    expect(d.filter((x) => x.k !== "tambah").map((x) => x.t).join("")).toBe(a);
    expect(d.filter((x) => x.k !== "hapus").map((x) => x.t).join("")).toBe(b);
  });
});
it("tanpaCoretan membuang teks dicoret tanpa mengubah aslinya", () => {
  const blok = [{ id: "a", type: "paragraph", props: {}, content: [{ type: "text", text: "lama ", styles: { strike: true } }, { type: "text", text: "baru", styles: { bold: true } }], children: [] }];
  expect(blocksToText(tanpaCoretan(blok) as unknown[])).toBe("baru");
  expect(blocksToText(blok)).toBe("lama baru");
});
