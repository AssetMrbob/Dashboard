import { describe, expect, it } from "vitest";
import { openItemKey } from "@/lib/creative-ai/pages";

const A = "98fae6b2-e4ca-4b13-9b3e-a53f69f8186b";
describe("item yang sedang dibuka untuk Creative AI", () => {
  it("naskah konten, naskah iklan, kalender, dan QC", () => {
    expect(openItemKey(`/preview-dashboard/scripts-v3/${A}?mode=operasional`)).toBe(`naskah:${A}`);
    expect(openItemKey(`/preview-dashboard/scripts-v3/ads/${A}`)).toBe(`naskah:${A}`);
    expect(openItemKey(`/preview-dashboard/calendar-v3?peek=${A}`)).toBe(`naskah:${A}`);
    expect(openItemKey(`/preview-dashboard/qc-v3?item=${A}`)).toBe(`qc:${A}`);
  });
  it("halaman daftar tidak mengganti percakapan", () => {
    expect(openItemKey("/preview-dashboard/scripts-v3")).toBeNull();
    expect(openItemKey("/preview-dashboard/qc-v3?item=salah")).toBeNull();
  });
});
