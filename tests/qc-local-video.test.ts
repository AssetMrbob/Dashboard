import { describe, expect, it } from "vitest";
import { nextChunk } from "@/lib/qc-local-video";

describe("urutan unduh video QC", () => {
  it("mendahului posisi putar, lalu kembali ke bagian awal", () => {
    expect(nextChunk(new Set([4, 5]), 8, 4)).toBe(6);
    expect(nextChunk(new Set([4, 5, 6, 7]), 8, 4)).toBe(0);
    expect(nextChunk(new Set([0, 1]), 2, 0)).toBeNull();
  });
  it("di HP hanya mengambil sedikit ke depan", () => {
    expect(nextChunk(new Set([2, 3]), 100, 2, 3)).toBe(4);
    expect(nextChunk(new Set([2, 3, 4]), 100, 2, 3)).toBeNull();
  });
  it("posisi di ujung video tetap valid", () => {
    expect(nextChunk(new Set(), 10, 10)).toBe(9);
  });
});
