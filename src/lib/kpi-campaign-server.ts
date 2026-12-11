import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Period,Profile,KpiIndicator } from "@/lib/types";
import { campaignProposal,isCampaignKpi,type KpiCampaign } from "@/lib/kpi-campaign";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
import type { Usulan } from "@/lib/kpi-otomatis";
export async function loadCampaigns(db:SupabaseClient,periodId:string){
 const rows:KpiCampaign[]=[];
 for(let offset=0;;offset+=200){
  const r=await db.from("kpi_campaigns").select("id,period_id,title,creator_id,approved,executed,cross_division").eq("period_id",periodId).order("id").range(offset,offset+199).returns<KpiCampaign[]>();
  if(r.error)return null;rows.push(...(r.data??[]));if(!r.data||r.data.length<200)return rows;
 }
}
export async function loadCampaignProposals(db:SupabaseClient,user:Profile,period:Period,indicators:KpiIndicator[]){
 const out:Record<string,Usulan>={};if(!usesLinkedKpi(period.start_date)||period.status==="arsip"||!indicators.some(i=>isCampaignKpi(i.name)))return out;
 const rows=await loadCampaigns(db,period.id);
 for(const i of indicators){const u=campaignProposal(i,user,period,rows);if(u)out[i.id]=u;}
 return out;
}
