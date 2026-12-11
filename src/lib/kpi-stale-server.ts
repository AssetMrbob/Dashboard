import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { KpiIndicator,KpiRealisasi,Period,Profile } from "@/lib/types";
import type { Usulan } from "@/lib/kpi-otomatis";
import { activeSourceRules,isSystemKpi,isCurrentValidation } from "@/lib/kpi-source-validation";

export async function loadStaleIds(db:SupabaseClient,periodId:string|undefined):Promise<Set<string>>{
 if(!periodId)return new Set();
 const r=await db.rpc("kpi_stale_ids",{p_period:periodId});
 if(r.error)return new Set(); // legacy deployment; migration is verified before release
 return new Set(((r.data??[]) as {indicator_id:string}[]).map(r=>r.indicator_id));
}
export async function persistStaleChecks(db:SupabaseClient,user:Profile,period:Period|null|undefined,indicators:KpiIndicator[],proposals:Record<string,Usulan>){
 if(!period||!activeSourceRules(period)||period.status!=="berjalan")return loadStaleIds(db,period?.id);
 const system=indicators.filter(i=>isSystemKpi(i,user.role));if(!system.length)return loadStaleIds(db,period.id);
 const r=await db.from("kpi_realisasi").select("id,indicator_id,nilai,status,updated_at").in("indicator_id",system.map(i=>i.id)).eq("status","valid");
 if(r.error)return loadStaleIds(db,period.id);
 const checks=((r.data??[]) as (Pick<KpiRealisasi,"id"|"indicator_id"|"nilai"|"status">&{updated_at:string})[]).filter(x=>!isCurrentValidation(system.find(i=>i.id===x.indicator_id)!,user.role,x,proposals[x.indicator_id],true));
 if(checks.length)await db.rpc("kpi_mark_stale",{p_checks:checks.map(x=>({id:x.id,version:x.updated_at}))});
 const persisted=await loadStaleIds(db,period.id);
 for(const x of checks)persisted.add(x.indicator_id);
 return persisted;
}

/** Refresh only records the authenticated viewer may access; no cross-team raw data bypass. */
export async function refreshVisibleValidations(db:SupabaseClient,period:Period,people:Profile[],indicatorIds:ReadonlySet<string>){
 if(!activeSourceRules(period)||period.status!=="berjalan"||!indicatorIds.size)return;
 const res=await db.from("kpi_indicators").select("*").eq("period_id",period.id).in("user_id",people.map(p=>p.id)).returns<KpiIndicator[]>();
 if(res.error)return;
 for(const person of people){
  const own=(res.data??[]).filter(i=>i.user_id===person.id);
  if(!own.some(i=>indicatorIds.has(i.id)&&isSystemKpi(i,person.role)))continue;
  try{const {loadKpiProposals}=await import("@/lib/kpi-proposals");await loadKpiProposals(db,person,period,own,false);}catch{/* Source lookup failure does not mutate original validation. */}
 }
}
