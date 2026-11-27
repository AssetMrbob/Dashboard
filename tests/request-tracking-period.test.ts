import { describe, expect, it } from "vitest";
import { matchesTrackingPeriod, trackingMonth, trackingPeriodOptions } from "@/lib/request-tracking-period";
import type { RequestTracking } from "@/lib/requests";

const row = (status: RequestTracking["status"], received_on: string | null, completed_at: string | null): RequestTracking => ({
  id: "1", division: "HRGA", title: "Contoh", requested_deadline: null, scheduled_date: null,
  status, review_status: "menunggu", pic_name: null, created_at: "2026-11-27T00:00:00Z",
  updated_at: "2026-11-27T00:00:00Z", completed_at, received_on,
});

describe("periode tracking request", () => {
  it("menggunakan bulan WIB pada batas pergantian tanggal", () => {
    expect(trackingMonth("2026-10-31T18:00:00Z")).toBe("2026-11");
  });

  it("memisahkan tanggal masuk dari tanggal selesai yang sebenarnya", () => {
    const done = row("selesai", "2026-10-25", "2026-11-03T12:00:00Z");
    expect(matchesTrackingPeriod(done, "2026-11", "masuk")).toBe(false);
    expect(matchesTrackingPeriod(done, "2026-11", "selesai")).toBe(true);
    const legacy = row("selesai", null, null);
    expect(matchesTrackingPeriod(legacy, "2026-11", "selesai")).toBe(false);
    expect(matchesTrackingPeriod(legacy, "2026-11", "masuk")).toBe(false);
    expect(matchesTrackingPeriod(legacy, "semua", "selesai")).toBe(true);
  });

  it("menawarkan bulan saat ini, bulan lalu, dan arsip", () => {
    const values = trackingPeriodOptions([row("selesai", "2026-01-25", null)], "2026-11-27")
      .map((option) => option.value);
    expect(values).toEqual(["semua", "2026-11", "2026-10", "2026-01"]);
  });
});
