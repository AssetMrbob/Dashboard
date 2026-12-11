import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { QcVideoOutput } from "@/lib/kpi-qc-outputs";

/** RLS scopes the QC query; pagination avoids a hidden row-count cap. */
export async function loadFinalQcVideos(db:SupabaseClient,owners:string[],start:string,end:string):Promise<QcVideoOutput[]|undefined>{
 if(!owners.length)return [];
 const rows:QcVideoOutput[]=[];
 for(let offset=0;;offset+=200){
  const r=await db.from("qc_items").select("id,creator_id,format,type,status,layer,acc_at,spv_acc_at,qa_only,qc_rounds(layer,round_no,decision,file_url)").in("creator_id",owners).eq("type","video").eq("status","acc").eq("qa_only",false).in("format",["Iklan","YouTube"]).or("and(acc_at.gte."+start+"T00:00:00+07:00,acc_at.lte."+end+"T23:59:59+07:00),and(spv_acc_at.gte."+start+"T00:00:00+07:00,spv_acc_at.lte."+end+"T23:59:59+07:00)").order("id").range(offset,offset+199).returns<QcVideoOutput[]>();
  if(r.error)return undefined;
  rows.push(...(r.data??[]));if(!r.data||r.data.length<200)return rows;
 }
}
