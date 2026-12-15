import { getAdCtr, selectMarketingAds, type AdsRow, type AdsSnapshot } from "@/lib/ads-creative";

import { lolosCtr, type ApiAdRow } from "@/lib/integrasi/ads-api";
export type CalendarPlatform = "meta" | "google" | "tiktok";
export const calendarPlatforms = ["meta","google","tiktok"] as const;
export const platformLabel = {meta:"Meta Ads",google:"Google Ads",tiktok:"TikTok Ads"};
export type Plan = { id: string; kind: "production" | "publishing"; title: string; quantity: number; asset_type: "video" | "desain" | "naskah" | null; planned_date: string; project_id: string | null; production_id: string | null; ads_campaign: string | null; ads_platform: CalendarPlatform | null };
export type PlanProject = { id: string; title: string; progress: number; status: string; target_value: number | null; actual_value: number | null; target_unit: string | null };
export const planFields = "id,kind,title,quantity,asset_type,planned_date,project_id,production_id,ads_campaign,ads_platform";
export function monthRange(input: string | undefined, today: string) {
  const month = input && /^20\d{2}-(0[1-9]|1[0-2])$/.test(input) ? input : today.slice(0,7);
  const start = month + "-01";
  const d = new Date(start + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth()+1);
  const next = d.toISOString().slice(0,10);
  d.setUTCDate(0);
  return { month, start, next, end: d.toISOString().slice(0,10) };
}
export function actualQuantity(plan: Plan, project: PlanProject | undefined): number | null {
  if (!project || plan.kind !== "production" || project.target_value !== plan.quantity) return null;
  const unit = (project.target_unit ?? "").trim().toLowerCase();
  if (unit !== plan.asset_type) return null;
  if (project.actual_value === null || !Number.isInteger(project.actual_value) || project.actual_value < 0) return null;
  return Math.min(plan.quantity, project.actual_value);
}
const numeric = (v: string) => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v)>=0 ? Number(v) : null;
const leadsOf = (rows: AdsRow[]) => { const nums = rows.map(r=>numeric(r.LEADS)); return nums.some(n=>n===null) ? null : nums.reduce<number>((a,b)=>a+(b??0),0); };
export type PlatformPerformance = { platform: CalendarPlatform; start: string; end: string; snapshotId: number | null; leads: number | null; conversions: number | null; served: number; aboveCtr: number; campaigns: {name:string; leads:number|null; served:boolean; conversions:number|null; clicks:number}[]; top: {name:string; campaign:string; leads:number|null; conversions:number|null; ctr:number|null; clicks:number}[] };
export function calendarPerformance(snapshot: AdsSnapshot | null): PlatformPerformance | null {
  if (!snapshot) return null;
  const rows = selectMarketingAds(snapshot.rows);
  const served = rows.filter(r=>Number(r.IMPRESSION)>0);
  const campaigns = [...new Set(rows.map(r=>r.CAMPAIGN.trim()).filter(Boolean))].sort();
  return { platform:"meta", start: snapshot.period_start, end: snapshot.period_end, snapshotId: snapshot.id, leads: leadsOf(rows), conversions:null, served: served.length,
    aboveCtr: served.filter(r=>getAdCtr(r)>1).length,
    campaigns: campaigns.map(name=>{const matched=rows.filter(r=>r.CAMPAIGN.trim()===name);return {name,leads:leadsOf(matched),served:matched.some(r=>Number(r.IMPRESSION)>0), conversions:null, clicks:matched.reduce((s,r)=>s+(Number(r["LINK CLICKS"])||0),0)};}),
    top: served.filter(r=>numeric(r.LEADS)!==null).sort((a,b)=>Number(b.LEADS)-Number(a.LEADS)).slice(0,3).map(r=>({name:r["NAMA IKLAN"],campaign:r.CAMPAIGN,leads:Number(r.LEADS),conversions:null,ctr:getAdCtr(r),clicks:Number(r["LINK CLICKS"])||0}))
  };
}
export type CalendarPerformance = ReturnType<typeof calendarPerformance>;

export function apiCalendarPerformance(platform: "google"|"tiktok", rows: ApiAdRow[], start:string, end:string): PlatformPerformance {
  const served=rows.filter(r=>r.impressions>0);
  const names=[...new Set(served.map(r=>r.campaign.trim()).filter(Boolean))].sort();
  return {platform,start,end,snapshotId:null,leads:null,conversions:served.reduce((s,r)=>s+r.conversions,0),served:served.length,aboveCtr:served.filter(r=>lolosCtr(r.ctr)).length,
    campaigns:names.map(name=>{const matched=served.filter(r=>r.campaign.trim()===name);return {name,served:true,leads:null,conversions:matched.reduce((s,r)=>s+r.conversions,0),clicks:matched.reduce((s,r)=>s+r.clicks,0)};}),
    top:[...served].sort((a,b)=>b.clicks-a.clicks).slice(0,3).map(r=>({name:r.adName,campaign:r.campaign,leads:null,conversions:r.conversions,ctr:r.ctr,clicks:r.clicks}))
  };
}
export type PlatformResults = Record<CalendarPlatform,{data:PlatformPerformance|null; status:"ready"|"missing"|"error"|"future"}>;
export function publishingDetected(plan:Plan, sources:PlatformResults) {
  return !!plan.ads_platform && !!plan.ads_campaign && !!sources[plan.ads_platform].data?.campaigns.some(c=>c.name===plan.ads_campaign&&c.served);
}
export function comparablePerformance(sources:PlatformResults, platform:CalendarPlatform|"all") {
  const values=(platform==="all"?calendarPlatforms:[platform]).map(p=>sources[p].data).filter((p):p is PlatformPerformance=>p!==null);
  // All-platform totals require the same period on each source. Do not sum mismatched snapshots.
  const comparable=values.length>0 && values.every(p=>p.start===values[0].start&&p.end===values[0].end);
  const served=comparable?values.reduce((s,p)=>s+p.served,0):null;
  const aboveCtr=comparable?values.reduce((s,p)=>s+p.aboveCtr,0):null;
  return {values,served,aboveCtr,comparable,partial:values.length<(platform==="all"?3:1)};
}

/** Cumulative month-to-date snapshots only; latest import wins for duplicate end dates. */
export function leadTrendFromSnapshots(snapshots:AdsSnapshot[],start:string,end:string) {
  const byDate=new Map<string,AdsSnapshot>();
  for(const row of snapshots) {
    if(row.period_start!==start||row.period_end<start||row.period_end>end) continue;
    const previous=byDate.get(row.period_end);
    if(!previous||row.imported_at>previous.imported_at||(row.imported_at===previous.imported_at&&row.id>previous.id)) byDate.set(row.period_end,row);
  }
  return [...byDate.values()].sort((a,b)=>a.period_end.localeCompare(b.period_end)).flatMap(row=>{
    const leads=calendarPerformance(row)?.leads;
    return leads==null?[]:[{date:row.period_end,value:leads}];
  });
}
