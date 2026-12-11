import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Period,Profile,KpiIndicator } from "@/lib/types";
import { freshAdProposal,isFreshAdKpi,type FreshAdReview } from "@/lib/kpi-fresh-ads";
import type { Usulan } from "@/lib/kpi-otomatis";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
export async function loadFreshReviews(db:SupabaseClient,period:Period){
  const rows:FreshAdReview[]=[];
  for(let offset=0;;offset+=200){
    const result=await db.from("kpi_fresh_ads").select("id,period_id,content_key,content_url,original_published_date,date_source,creator_id,editor_id,leader_confirmed_fresh,leader_marked_winning").eq("period_id",period.id).order("id").range(offset,offset+199).returns<FreshAdReview[]>();
    if(result.error)return {rows:[],ready:false};
    rows.push(...(result.data??[]));
    if(!result.data||result.data.length<200)break;
  }
  return {rows,ready:true};
}
export async function loadFreshAdProposals(db:SupabaseClient,user:Profile,period:Period,indicators:KpiIndicator[]){
  const out:Record<string,Usulan>={};
  if(!usesLinkedKpi(period.start_date)||period.status==="arsip"||!indicators.some(isFreshAdKpi))return out;
  const result=await loadFreshReviews(db,period);
  if(!result.ready)return out;
  for(const i of indicators){const u=freshAdProposal(i,user,period,result.rows);if(u)out[i.id]=u;}
  return out;
}
