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

describe("periode board Request internal berdasarkan tanggal masuk", () => {
  it("semua status memakai bulan masuk, bukan bulan selesai", () => {
    const statuses: RequestTracking["status"][] = ["antrian", "dijadwalkan", "dikerjakan", "revisi", "selesai"];
    for (const status of statuses) {
      const item = row(status, "2026-08-26", "2026-12-08T00:00:00Z");
      expect(matchesTrackingPeriod(item, "2026-08", "masuk")).toBe(true);
      expect(matchesTrackingPeriod(item, "2026-12", "masuk")).toBe(false);
      expect(matchesTrackingPeriod(item, "semua", "masuk")).toBe(true);
    }
    const canceled = {...row("antrian", "2026-08-26", null), review_status: "ditolak" as const};
    expect(matchesTrackingPeriod(canceled, "2026-08", "masuk")).toBe(true);
    expect(matchesTrackingPeriod(canceled, "2026-12", "masuk")).toBe(false);
  });
  it("opsi bulan internal tidak memasukkan bulan selesai tanpa tanggal masuk", () => {
    const items = [row("selesai", "2026-08-26", "2026-10-01T00:00:00Z"), row("antrian", null, null)];
    expect(trackingPeriodOptions(items, "2026-12-08", "masuk").map(o=>o.value)).toEqual(["semua","2026-12","2026-11","2026-08"]);
    expect(trackingPeriodOptions(items, "2026-12-08").map(o=>o.value)).toContain("2026-10");
  });
});
