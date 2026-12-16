import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { KpiIndicator, KpiRealisasi, Period, Profile } from "@/lib/types";
import type { Usulan } from "@/lib/kpi-otomatis";
import type { Bukti } from "@/lib/kpi-bukti";
import { linkedRollup, linkedRollupKind } from "@/lib/kpi-linked-rollup";
import { visibleMembers } from "@/lib/members";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
import { effectiveFollowerTarget, isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { productionCount } from "@/lib/kpi-todo-production";
import { loadProductionTodos } from "@/lib/kpi-todo-production-server";
import { loadEffectiveWeights,applyEffectiveWeights } from "@/lib/kpi-effective-weights";
import { isCurrentValidation,isSystemKpi } from "@/lib/kpi-source-validation";

/** Use the same authenticated RLS scope as the scorecard. Linked values remain proposals
 * until validated; never promote another person's submission automatically.
 */
export async function loadLinkedRollups(db:SupabaseClient,user:Profile,period:Period,indicators:KpiIndicator[]):Promise<Record<string,Usulan>>{
  const out:Record<string,Usulan>={};
  if(!usesLinkedKpi(period.start_date)||period.status==="arsip"||user.role==="member")return out;
  const wanted=indicators.flatMap(i=>{const kind=linkedRollupKind(i.name,user.role);return kind?[{i,kind}]:[];});
  if(!wanted.length)return out;
  const people=(await visibleMembers(db,false)).filter(p=>p.role!=="super_admin"&&p.id!==user.id&&(user.role==="super_admin"||p.team_id===user.team_id));
  if(!people.length)return out;
  const query=await db.from("kpi_indicators").select("*").eq("period_id",period.id).in("user_id",people.map(p=>p.id)).returns<KpiIndicator[]>();
  if(query.error)throw new Error("Gagal membaca sumber Linked KPI: "+query.error.message);
  const raw=query.data??[];
  const baseline=raw.some(isFollowerTarget)?await loadFollowerBaseline(db,period):null;
  const source=applyEffectiveWeights(raw.map(i=>effectiveFollowerTarget(i,baseline)),await loadEffectiveWeights(db,period.id));
  const real:KpiRealisasi[]=[];
  const ids=source.map(i=>i.id);
  for(let offset=0;offset<ids.length;offset+=100){
    const r=await db.from("kpi_realisasi").select("*").in("indicator_id",ids.slice(offset,offset+100)).eq("status","valid").returns<KpiRealisasi[]>();
    if(r.error)throw new Error("Gagal membaca realisasi Linked KPI: "+r.error.message);
    real.push(...(r.data??[]));
  }
  // Recheck current system sources before using validated staff/leader values in an upstream rollup.
  // Recursion is bounded by hierarchy: SPV -> leader -> member.
  const stale=new Set<string>();
  for(const person of people){
    const own=source.filter(i=>i.user_id===person.id);
    const automatic=own.filter(i=>isSystemKpi(i,person.role)&&real.some(r=>r.indicator_id===i.id&&r.status==="valid"));
    if(!automatic.length)continue;
    try{
      const {loadKpiProposals}=await import("@/lib/kpi-proposals");
      const {usulan,staleIds}=await loadKpiProposals(db,person,period,own,false);
      for(const i of automatic)if(staleIds.has(i.id)||!isCurrentValidation(i,person.role,real.find(r=>r.indicator_id===i.id),usulan[i.id],true))stale.add(i.id);
    }catch{for(const i of automatic)stale.add(i.id);}
  }
  let readyCount:number|null=null;let readyBukti:Bukti[]=[];
  if(wanted.some(w=>w.kind==="ready")&&user.team_id){
    const staff=people.filter(p=>p.role==="member");
    const outputs=await Promise.all(staff.map(p=>loadProductionTodos(db,period.id,p.id)));
    const counts=outputs.map(rows=>productionCount(rows,"video_ads"));
    readyBukti=outputs.flatMap((rows,n)=>(rows??[]).filter(t=>t.bucket==="video_ads").map(t=>({judul:t.title,url:t.work_url,tanggal:t.completed_on,ket:`${staff[n].nickname} · ${t.output_type}`,dihitung:t.decision==="counted"||t.decision==="verified"})));
    if(counts.every(c=>c!==null))readyCount=counts.reduce((sum,c)=>sum+(c?.count??0),0);
  }
  for(const {i,kind} of wanted){const u=linkedRollup(kind,user,{people,indicators:source,realisasi:real.filter(r=>!stale.has(r.indicator_id)),readyCount,readyBukti});if(u)out[i.id]=u;}
  return out;
}
