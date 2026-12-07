import { describe, expect, it } from "vitest";
import { classicToV3 } from "@/lib/preview-navigation";

const q = (s = "") => new URLSearchParams(s);

describe("classicToV3: alamat klasik dialihkan ke V3", () => {
  it("beranda per peran", () => {
    expect(classicToV3("/", q(), "member")).toBe("/preview-dashboard/staff-v3?mode=live");
    expect(classicToV3("/", q(), "leader")).toBe("/preview-dashboard/leader-v3?mode=live");
    expect(classicToV3("/", q(), "super_admin")).toBe("/preview-dashboard/spv-live");
  });
  it("menu utama", () => {
    expect(classicToV3("/todo", q(), "member")).toBe("/preview-dashboard/todo-v3");
    expect(classicToV3("/laporan", q(), "member")).toBe("/preview-dashboard/reporting-v3");
    expect(classicToV3("/laporan", q(), "leader")).toBe("/preview-dashboard/laporan-v3");
    expect(classicToV3("/qc/", q(), "leader")).toBe("/preview-dashboard/qc-v3");
    expect(classicToV3("/performa/creative", q(), "leader")).toBe("/preview-dashboard/creative-v3");
    expect(classicToV3("/performa/youtube", q(), "super_admin")).toBe("/preview-dashboard/youtube-v3");
  });
  it("halaman detail", () => {
    expect(classicToV3("/naskah/abc-123", q(), "member")).toBe("/preview-dashboard/scripts-v3/abc-123");
    expect(classicToV3("/target-mingguan/xyz", q(), "member")).toBe("/preview-dashboard/weekly-target-v3/xyz");
    expect(classicToV3("/kalender/42", q(), "leader")).toBe("/preview-dashboard/calendar-v3");
  });
  it("performa sosmed lama ke social-v3", () => {
    expect(classicToV3("/performa/tiktok/komentar", q(), "leader")).toBe("/preview-dashboard/social-v3?platform=tiktok");
    expect(classicToV3("/performa-clean", q("platform=tiktok"), "leader")).toBe("/preview-dashboard/social-v3?platform=tiktok");
    expect(classicToV3("/performa", q(), "leader")).toBe("/preview-dashboard/social-v3?platform=instagram");
  });
  it("halaman yang dihapus ke beranda; tema gelap ikut", () => {
    expect(classicToV3("/scorecard/rapor", q(), "member")).toBe("/preview-dashboard/staff-v3?mode=live");
    expect(classicToV3("/uji-login", q("tema=gelap"), "leader")).toBe("/preview-dashboard/leader-v3?mode=live&tema=gelap");
    expect(classicToV3("/todo", q("tema=gelap"), "member")).toBe("/preview-dashboard/todo-v3?tema=gelap");
  });
  it("bukan alamat klasik", () => {
    for (const p of ["/preview-dashboard/todo-v3", "/login", "/api/qc", "/booking-publik", "/tracking-request", "/form-request", "/dev/design-system"]) {
      expect(classicToV3(p, q(), "member")).toBeNull();
    }
  });
});
