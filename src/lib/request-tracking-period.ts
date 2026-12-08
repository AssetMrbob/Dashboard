import type { RequestTracking } from "@/lib/requests";

export type TrackingDateKind = "masuk" | "selesai";

/** Tanggal timestamptz harus dibandingkan menurut hari kerja WIB. */
export function trackingMonth(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" }).format(date);
}

export function trackingPeriodOptions(rows: RequestTracking[], today: string, kind?: TrackingDateKind) {
  const current = today.slice(0, 7);
  const previousDate = new Date(`${current}-01T00:00:00Z`);
  previousDate.setUTCMonth(previousDate.getUTCMonth() - 1);
  const previous = previousDate.toISOString().slice(0, 7);
  const months = new Set([current, previous]);
  for (const row of rows) {
    const entered = row.received_on?.slice(0, 7) ?? null;
    const completed = trackingMonth(row.completed_at);
    if (entered && kind !== "selesai") months.add(entered);
    if (completed && kind !== "masuk") months.add(completed);
  }
  return [{ value: "semua", label: "Semua waktu" }, ...[...months].sort().reverse().map((value) => {
    const label = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })
      .format(new Date(`${value}-01T00:00:00Z`));
    return { value, label: value === current ? `Bulan ini · ${label}` : value === previous ? `Bulan lalu · ${label}` : label };
  })];
}

export function matchesTrackingPeriod(row: RequestTracking, period: string, kind: TrackingDateKind): boolean {
  if (kind === "selesai" && row.status !== "selesai") return false;
  if (period === "semua") return true;
  return (kind === "masuk" ? row.received_on?.slice(0, 7) : trackingMonth(row.completed_at)) === period;
}
