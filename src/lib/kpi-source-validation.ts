import type { KpiIndicator,KpiRealisasi,Profile,Period } from "@/lib/types";
import { linkedRollupKind } from "@/lib/kpi-linked-rollup";
import { isFreshAdKpi } from "@/lib/kpi-fresh-ads";
import { isCampaignKpi } from "@/lib/kpi-campaign";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
import type { Usulan } from "@/lib/kpi-otomatis";
export function isSystemKpi(i:Pick<KpiIndicator,"name"|"source">,role:Profile["role"]){
 return i.source==="otomatis"||!!linkedRollupKind(i.name,role)||isFreshAdKpi(i)||isCampaignKpi(i.name)||/winning content.*youtube|pertumbuhan follower|avg views|rata-rata views|engagement rate rata-rata|er\s*(?:≥|>=)\s*4%|konten viral|konten grafis viral|winning content (?:sosmed|seluruh tim)|konten takedown|penambahan likes tiktok/i.test(i.name);
}
export const activeSourceRules=(p:Period|null|undefined)=>!!p&&p.status!=="arsip"&&usesLinkedKpi(p.start_date);
export function isCurrentValidation(i:Pick<KpiIndicator,"name"|"source">,role:Profile["role"],r:Pick<KpiRealisasi,"nilai"|"status"|"source_stale">|undefined,proposal:Usulan|undefined,active:boolean){
 if(r?.status!=="valid"||r.source_stale)return false;
 if(!active||!isSystemKpi(i,role))return true;
 return !!proposal&&Number.isFinite(proposal.nilai)&&Math.abs(Number(r.nilai)-proposal.nilai)<0.005;
}
