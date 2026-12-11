import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Period,Profile,KpiIndicator } from "@/lib/types";
import { freshAdProposal,isFreshAdKpi,type FreshAdReview } from "@/lib/kpi-fresh-ads";
import type { Usulan } from "@/lib/kpi-otomatis";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
import { selectMarketingAds,type AdsRow } from "@/lib/ads-creative";
import { workLinkKey } from "@/lib/work-link";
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
  const previous=await db.from("periods").select("start_date").lt("end_date",period.start_date).order("end_date",{ascending:false}).limit(1).maybeSingle<{start_date:string}>();
  if(previous.error)return out;
  const ctr=new Map<string,number>();
  if(user.role==="member"){
    // Only a current-period Meta Creative snapshot with actual click/impression counts can establish CTR.
    // Never substitute organic engagement, old snapshots or ad name guesses.
    const snap=await db.from("ads_creative_snapshots").select("rows").eq("period_start",period.start_date).lte("period_end",period.end_date).order("period_end",{ascending:false}).order("imported_at",{ascending:false}).limit(1).maybeSingle<{rows:AdsRow[]}>();
    if(!snap.error&&Array.isArray(snap.data?.rows)){
      const totals=new Map<string,{clicks:number;impressions:number}>();
      const seen=new Set<string>();
      for(const row of selectMarketingAds(snap.data.rows)){
        const key=workLinkKey(row["LINK KONTEN"]);if(!key)continue;
        const fingerprint=JSON.stringify(row);if(seen.has(fingerprint))continue;seen.add(fingerprint);
        if(row["LINK CLICKS"]===""||row.IMPRESSION==="")continue;
        const clicks=Number(row["LINK CLICKS"]),impressions=Number(row.IMPRESSION);
        if(!Number.isFinite(clicks)||!Number.isFinite(impressions)||clicks<0||impressions<=0)continue;
        const t=totals.get(key)??{clicks:0,impressions:0};t.clicks+=clicks;t.impressions+=impressions;totals.set(key,t);
      }
      for(const [key,t] of totals)ctr.set(key,t.clicks/t.impressions*100);
    }
  }
  for(const i of indicators){const u=freshAdProposal(i,user,period,result.rows,previous.data?.start_date??period.start_date,ctr);if(u)out[i.id]=u;}
  return out;
}
