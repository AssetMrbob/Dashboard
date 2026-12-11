import type { SupabaseClient } from "@supabase/supabase-js";
export async function loadEffectiveWeights(db:SupabaseClient,periodId:string|null|undefined){
 const result=new Map<string,number>();if(!periodId)return result;
 const r=await db.rpc("kpi_effective_weights",{p_period:periodId});
 if(r.error)return result; // pre-migration deployment keeps base weights; readiness is tested before release.
 for(const x of (r.data??[]) as {indicator_id:string;weight:number}[]){const w=Number(x.weight);if(Number.isFinite(w)&&w>=0)result.set(x.indicator_id,w);}
 return result;
}
export function applyEffectiveWeights<T extends {id:string;weight:number}>(rows:T[],weights:ReadonlyMap<string,number>):T[]{
 return rows.map(i=>weights.has(i.id)?{...i,weight:weights.get(i.id)!}:i);
}
