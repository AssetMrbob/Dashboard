// Semua tanggal kerja memakai zona WIB (Asia/Jakarta).
const TZ = "Asia/Jakarta";

/** YYYY-MM-DD hari ini menurut WIB. */
export function todayWib(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
}

/** Jam & menit sekarang di WIB. */
export function nowWib(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value);
  const m = Number(parts.find((p) => p.type === "minute")?.value);
  return { h, m, minutes: h * 60 + m };
}

export function addDays(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isWeekend(date: string): boolean {
  const day = new Date(date + "T00:00:00Z").getUTCDay();
  return day === 0 || day === 6;
}

/** Senin–Jumat antara dua tanggal (inklusif). */
export function workdaysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) if (!isWeekend(d)) out.push(d);
  return out;
}

export function formatDate(date: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  // Tanggal + jam (timestamptz, mis. publish_at) dibaca sebagai waktu WIB; tanggal saja tetap seperti biasa.
  if (date.length > 10 && date.includes("T")) {
    const d = new Date(date);
    if (!Number.isNaN(d.getTime())) return new Intl.DateTimeFormat("id-ID", { ...opts, timeZone: TZ }).format(d);
  }
  return new Intl.DateTimeFormat("id-ID", { ...opts, timeZone: "UTC" }).format(new Date(date.slice(0, 10) + "T00:00:00Z"));
}

export function formatLongDate(date: string) {
  return formatDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function formatTime(iso: string) {
  return new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** Selisih hari kalender (b - a). */
export function diffDays(a: string, b: string) {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
}

export const REPORT_DEADLINE_MIN = 16 * 60 + 30; // 16.30
export const REPORT_REMINDER_MIN = 16 * 60; // 16.00
