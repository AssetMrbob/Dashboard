import { describe, expect, it } from "vitest";
import { boundedRange, QC_STREAM_CHUNK as C } from "@/lib/qc-stream-range";

describe("boundedRange", () => {
  it("membatasi range terbuka dari Chrome", () => {
    expect(boundedRange("bytes=0-")).toBe(`bytes=0-${C - 1}`);
    expect(boundedRange("bytes=236000000-")).toBe(`bytes=236000000-${236000000 + C - 1}`);
  });
  it("tanpa Range memakai potongan pertama", () => {
    expect(boundedRange(null)).toBe(`bytes=0-${C - 1}`);
  });
  it("range kecil dari Safari tidak diubah", () => {
    expect(boundedRange("bytes=0-1")).toBe("bytes=0-1");
    expect(boundedRange("bytes=100-200")).toBe("bytes=100-200");
  });
  it("range besar dipotong", () => {
    expect(boundedRange("bytes=0-999999999")).toBe(`bytes=0-${C - 1}`);
  });
  it("suffix range dan range tidak valid", () => {
    expect(boundedRange("bytes=-500")).toBe("bytes=-500");
    expect(boundedRange("bytes=-")).toBeNull();
    expect(boundedRange("bytes=10-5")).toBeNull();
    expect(boundedRange("items=0-1")).toBeNull();
  });
});
