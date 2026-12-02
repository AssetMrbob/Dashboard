import { addDays } from "@/lib/date";
import type { KpiIndicator, Period } from "@/lib/types";

export const isFollowerTarget = (i: Pick<KpiIndicator,"name"|"unit"|"direction">) =>
  /pertumbuhan follower/i.test(i.name) && !/tiktok|youtube/i.test(i.name) && i.unit === "angka" && i.direction === "max";

export function previousYearDate(date: string) {
  const [y,m,d] = date.split("-").map(Number);
  const year = y - 1;
  const day = Math.min(d, new Date(Date.UTC(year,m,0)).getUTCDate());
  return [year,String(m).padStart(2,"0"),String(day).padStart(2,"0")].join("-");
}

export type FollowerHistory = { recorded_date:string; net_growth:number|null; sumber:string };
export type FollowerBaseline = { start:string; end:string; net:number; target:number };

/** Compare net new Instagram followers over the same calendar dates last year.
 * Only complete synchronized daily history qualifies. Nonpositive baselines
 * retain manual targets rather than creating a zero/negative KPI denominator.
 */
export function followerBaseline(period: Pick<Period,"start_date"|"end_date"|"status">, history: FollowerHistory[]): FollowerBaseline|null {
  if (period.status === "arsip") return null;
  const start=previousYearDate(period.start_date), end=previousYearDate(period.end_date);
  const map = new Map<string,number>();
  for(const row of history) {
    if(row.sumber!=="api" || row.recorded_date<start || row.recorded_date>end) continue;
    if(row.net_growth===null || !Number.isFinite(row.net_growth) || map.has(row.recorded_date)) return null;
    map.set(row.recorded_date,row.net_growth);
  }
  let net=0;
  for(let d=start;d<=end;d=addDays(d,1)) {
    const n=map.get(d);
    if(n===undefined)return null;
    net+=n;
  }
  return net>0 ? {start,end,net,target:Math.ceil(net*110/100)} : null;
}

export function effectiveFollowerTarget<T extends KpiIndicator>(indicator:T, baseline:FollowerBaseline|null):T {
  return baseline && isFollowerTarget(indicator) ? {...indicator,target:baseline.target} : indicator;
}
