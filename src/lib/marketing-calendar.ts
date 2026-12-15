import { getAdCtr, selectMarketingAds, type AdsRow, type AdsSnapshot } from "@/lib/ads-creative";

export type Plan = { id: string; kind: "production" | "publishing"; title: string; quantity: number; asset_type: "video" | "desain" | "naskah" | null; planned_date: string; project_id: string | null; production_id: string | null; ads_campaign: string | null };
export type PlanProject = { id: string; title: string; progress: number; status: string; target_value: number | null; actual_value: number | null; target_unit: string | null };
export const planFields = "id,kind,title,quantity,asset_type,planned_date,project_id,production_id,ads_campaign";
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
export function calendarPerformance(snapshot: AdsSnapshot | null) {
  if (!snapshot) return null;
  const rows = selectMarketingAds(snapshot.rows);
  const served = rows.filter(r=>Number(r.IMPRESSION)>0);
  const campaigns = [...new Set(rows.map(r=>r.CAMPAIGN.trim()).filter(Boolean))].sort();
  return { start: snapshot.period_start, end: snapshot.period_end, snapshotId: snapshot.id, leads: leadsOf(rows), served: served.length,
    aboveCtr: served.filter(r=>getAdCtr(r)>1).length,
    campaigns: campaigns.map(name=>{const matched=rows.filter(r=>r.CAMPAIGN.trim()===name);return {name,leads:leadsOf(matched),served:matched.some(r=>Number(r.IMPRESSION)>0)};}),
    top: served.filter(r=>numeric(r.LEADS)!==null).sort((a,b)=>Number(b.LEADS)-Number(a.LEADS)).slice(0,3).map(r=>({name:r["NAMA IKLAN"],campaign:r.CAMPAIGN,leads:Number(r.LEADS),ctr:getAdCtr(r)}))
  };
}
export type CalendarPerformance = ReturnType<typeof calendarPerformance>;
