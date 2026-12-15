import { addDays, diffDays, formatDate } from "@/lib/date";
import type { Period } from "@/lib/types";
import type { Periode } from "./types";

export type Range = { start: string; end: string; label: string; prev: { start: string; end: string } };
const monday = (d: string) => addDays(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
const monthStart = (d: string) => d.slice(0, 8) + "01";
const fmt = (d: string) => formatDate(d, { day: "numeric", month: "short", year: "numeric" });
export const rangeLabel = (start: string, end: string) => (start === end ? fmt(start) : `${fmt(start)} – ${fmt(end)}`);

/** Rentang tanggal WIB + rentang pembanding dengan panjang setara. `kpi` = periode KPI pada halaman/berjalan. */
export function resolveRange(p: Periode, today: string, kpi: Period | null, kpiPrev: Period | null): Range {
  const make = (start: string, end: string, prev?: { start: string; end: string }): Range => {
    const len = diffDays(start, end) + 1;
    return { start, end, label: rangeLabel(start, end), prev: prev ?? { start: addDays(start, -len), end: addDays(start, -1) } };
  };
  const clamp = (x: Period): Range => make(x.start_date, x.end_date < today ? x.end_date : today < x.start_date ? x.end_date : today);
  switch (p) {
    case "hari_ini": return make(today, today);
    case "kemarin": return make(addDays(today, -1), addDays(today, -1));
    case "minggu_ini": { const m = monday(today); return make(m, today, { start: addDays(m, -7), end: addDays(today, -7) }); }
    case "minggu_lalu": { const m = addDays(monday(today), -7); return make(m, addDays(m, 6)); }
    case "bulan_ini": {
      const s = monthStart(today), lastEnd = addDays(s, -1), ps = monthStart(lastEnd), same = addDays(ps, diffDays(s, today));
      return make(s, today, { start: ps, end: same < lastEnd ? same : lastEnd });
    }
    case "bulan_lalu": { const e = addDays(monthStart(today), -1), s = monthStart(e), pe = addDays(s, -1); return make(s, e, { start: monthStart(pe), end: pe }); }
    case "7_hari": return make(addDays(today, -6), today);
    case "28_hari": return make(addDays(today, -27), today);
    case "periode_kpi_lalu": return kpiPrev ? clamp(kpiPrev) : resolveRange("bulan_lalu", today, null, null);
    case "periode_kpi": return kpi ? clamp(kpi) : resolveRange("bulan_ini", today, null, null);
  }
}

/** Periode dari kalimat user; null bila tidak disebut. */
export function detectPeriode(q: string): Periode | null {
  const s = q.toLowerCase();
  if (/periode (kpi )?(lalu|kemarin|sebelumnya)/.test(s)) return "periode_kpi_lalu";
  if (/periode (ini|kpi|berjalan)/.test(s)) return "periode_kpi";
  if (/bulan (lalu|kemarin|sebelumnya)|last month/.test(s)) return "bulan_lalu";
  if (/bulan ini|this month/.test(s)) return "bulan_ini";
  if (/(minggu|pekan) (lalu|kemarin|sebelumnya)|last week/.test(s)) return "minggu_lalu";
  if (/(minggu|pekan) ini|this week/.test(s)) return "minggu_ini";
  if (/7 hari|seminggu terakhir/.test(s)) return "7_hari";
  if (/(28|30) hari|sebulan terakhir/.test(s)) return "28_hari";
  if (/\bkemarin\b|yesterday/.test(s)) return "kemarin";
  if (/hari ini|today/.test(s)) return "hari_ini";
  return null;
}
