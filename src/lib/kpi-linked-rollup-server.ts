import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { KpiIndicator, KpiRealisasi, Period, Profile } from "@/lib/types";
import type { Usulan } from "@/lib/kpi-otomatis";
import { linkedRollup, linkedRollupKind } from "@/lib/kpi-linked-rollup";
import { visibleMembers } from "@/lib/members";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
import { effectiveFollowerTarget, isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { workLinkKey } from "@/lib/work-link";
import { loadEffectiveWeights,applyEffectiveWeights } from "@/lib/kpi-effective-weights";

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
  let readyCount:number|null=null;
  if(wanted.some(w=>w.kind==="ready")&&user.team_id){
    // Existing approved video-output to-dos represent final output, not scripts.
    const staffIds=new Set(people.filter(p=>p.role==="member").map(p=>p.id));
    const keys=new Set<string>();let complete=true;
    for(let offset=0;;offset+=200){
      const r=await db.from("todos").select("id,work_url,output_type,user_id").eq("team_id",user.team_id).eq("done",true).eq("approval","disetujui").gte("done_at",period.start_date+"T00:00:00+07:00").lte("done_at",period.end_date+"T23:59:59+07:00").order("id").range(offset,offset+199);
      if(r.error){complete=false;break;}
      for(const x of r.data??[]){if(staffIds.has(x.user_id)&&/^video iklan$/i.test(x.output_type??"")){const key=workLinkKey(x.work_url);if(key)keys.add(key);}}
      if(!r.data||r.data.length<200)break;
    }
    if(complete)readyCount=keys.size;
  }
  for(const {i,kind} of wanted){const u=linkedRollup(kind,user,{people,indicators:source,realisasi:real,readyCount});if(u)out[i.id]=u;}
  return out;
}
