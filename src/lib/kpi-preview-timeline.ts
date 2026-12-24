import { addDays, todayWib } from "@/lib/date";
import { rentangKonten } from "@/lib/periode-konten";
import { usulanOtomatis, type Data, type ContentItemMetric, type Usulan } from "@/lib/kpi-otomatis";
import { pakaiLikesAkun } from "@/lib/likes-tiktok";
import { skorKpi, skorIndikator } from "@/lib/skor";
import type { KpiIndicator } from "@/lib/types";

export type TimelineValue = { value: number; score: number };
export type TimelinePoint = { date: string; score: number; available: number; total: number; values: Record<string, TimelineValue> };
type Snapshot = ContentItemMetric & { observedAt: string | null };
const social = /konten viral|winning content|engagement rate rata-rata|konten grafis viral|er ≥4%|er >=4%|er ≥ 4%|er >= 4%|visual impact|save \+ share|hook retention|penambahan likes tiktok|avg views|rata-rata views/i;
export const isTimelineIndicator = (i: KpiIndicator) => i.source === "otomatis" || i.source === "semi_otomatis" || /penambahan likes tiktok/i.test(i.name);
const dated = (stamp: string | null | undefined) => stamp ? todayWib(new Date(stamp)) : null;
const finite = (u: Usulan | null | undefined): u is Usulan => !!u && Number.isFinite(u.nilai);

/**
 * Read-only reconstruction, NOT a historical score snapshot. Never backdate current
 * engagement/viral metrics to their publication date. Only use a social metric
 * if the available snapshot was fetched by the cutoff and every eligible post
 * in that interval has an observed snapshot. Unsupported sources remain absent.
 * All points use original full-period weights/targets (no normalization).
 */
export function buildKpiTimeline(indicators: KpiIndicator[], data: Data, snapshots: Snapshot[], today: string): TimelinePoint[] {
  const auto = indicators.filter(isTimelineIndicator);
  if (!auto.length) return [];
  const end = today < data.end ? today : data.end;
  const out: TimelinePoint[] = [];
  for (let day = data.start; day <= end; day = addDays(day, 1)) {
    const rk = rentangKonten(data.start, day);
    const posts = snapshots.filter(p => {
      const pub = dated(p.publish_at);
      return !p.kecualikan_kpi && pub !== null && pub >= rk.start && pub <= rk.end;
    });
    const fullSocial = posts.length > 0 && posts.every(p => {
      const observed = dated(p.observedAt);
      return observed !== null && observed <= day;
    });
    const slice: Data = {
      ...data, end: day,
      contentMetrics: fullSocial ? posts : [],
      followers: data.followers?.filter(f => f.recorded_date <= day),
      likesAkun: data.likesAkun?.filter(f => f.recorded_date <= day),
      qcItems: data.qcItems?.filter(q => { const d = dated(q.acc_at); return d !== null && d <= day; }),
      laporanTanggal: data.laporanTanggal.filter(d => d <= day),
    };
    const values: Record<string, TimelineValue> = {};
    const rows = auto.flatMap(i => {
      // These sources have dated events; approval history, inbox state, and mutable
      // project/to-do state are not historically reconstructible from current rows.
      const follower = /pertumbuhan follower/i.test(i.name) && !/tiktok/i.test(i.name);
      const qc = /akurasi revisi|penurunan major revision/i.test(i.name);
      const report = /daily report|report harian|laporan harian/i.test(i.name);
      const likesAkun = /penambahan likes tiktok/i.test(i.name) && pakaiLikesAkun(data.start);
      const isSocial = !likesAkun && social.test(i.name);
      if (follower && !slice.followers?.some(f => f.platform === "instagram" && f.recorded_date >= data.start && f.recorded_date <= day)) return [];
      if (isSocial && !fullSocial) return [];
      if (!follower && !qc && !report && !isSocial && !likesAkun) return [];
      const u = usulanOtomatis(i, slice);
      if (!finite(u)) return [];
      const row = {weight:Number(i.weight),target:Number(i.target),direction:i.direction,realisasi:u.nilai};
      const score = skorIndikator(row);
      if (score === null || !Number.isFinite(score)) return [];
      values[i.id] = { value: u.nilai, score };
      return [row];
    });
    if (rows.length) out.push({ date: day, score: skorKpi(rows), available: rows.length, total: auto.length, values });
  }
  return out;
}
