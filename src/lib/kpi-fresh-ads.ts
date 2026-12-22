import type { KpiIndicator, Period, Profile } from "@/lib/types";
import { freshWinningAds, usesLinkedKpi } from "@/lib/linked-kpi-rules";
import type { Usulan } from "@/lib/kpi-otomatis";
export type FreshAdReview = {
  id:string; period_id:string; content_key:string; content_url:string; original_published_date:string;
  date_source:"social"|"manual"; creator_id:string|null;editor_id:string|null;
  leader_confirmed_fresh:boolean;leader_marked_winning:boolean;
};
export const isFreshAdKpi=(i:Pick<KpiIndicator,"name">)=>/winning content marketing|winning content \/ winning ads|winning content.*(?:iklan|ctr)|winning ads/i.test(i.name);
export function freshAdProposal(i:Pick<KpiIndicator,"name">,user:Pick<Profile,"id"|"role">,period:Period,rows:FreshAdReview[],previousStart=period.start_date,ctrByKey:ReadonlyMap<string,number>=new Map()):Usulan|null{
  if(!usesLinkedKpi(period.start_date)||period.status==="arsip"||!isFreshAdKpi(i))return null;
  let relevant=rows.filter(r=>r.period_id===period.id);
  if(!relevant.length)return null;
  const scope=user.role==="member"?relevant.filter(r=>r.creator_id===user.id||r.editor_id===user.id):relevant;
  if(user.role==="member"){
    relevant=relevant.filter(r=>r.creator_id===user.id||r.editor_id===user.id);
    const marked=relevant.filter(r=>r.leader_confirmed_fresh&&r.leader_marked_winning);
    if(marked.some(r=>!ctrByKey.has(r.content_key)))return null;
    relevant=relevant.filter(r=>(ctrByKey.get(r.content_key)??0)>1);
  }
  const n=freshWinningAds(relevant.map(r=>({contentId:r.content_key,originalPublishedDate:r.original_published_date,leaderConfirmedFresh:r.leader_confirmed_fresh,leaderMarkedWinning:r.leader_marked_winning,creatorId:r.creator_id,editorId:r.editor_id})),previousStart,period.end_date,user.role==="member"?user.id:undefined);
  const seen=new Set<string>();
  const bukti=scope.map(r=>{
    const ctr=ctrByKey.get(r.content_key);
    const lolos=r.leader_confirmed_fresh&&r.leader_marked_winning&&r.original_published_date>=previousStart&&r.original_published_date<=period.end_date&&!!(r.creator_id||r.editor_id)&&(user.role!=="member"||(ctr??0)>1);
    const dihitung=lolos&&!seen.has(r.content_key);if(dihitung)seen.add(r.content_key);
    return {judul:r.content_url,url:r.content_url,tanggal:r.original_published_date,ket:`${r.leader_marked_winning?"Winning":"Belum ditandai winning"} · ${r.leader_confirmed_fresh?"fresh":"belum dikonfirmasi fresh"}${ctr===undefined?"":` · CTR ${ctr.toFixed(2)}%`}`,dihitung};
  });
  return {nilai:n,bukti,info:user.role==="member"?"Creative fresh ditandai Leader dan CTR terukur >1% sesuai PIC; satu creative dihitung sekali.":"Winning creative fresh ditandai Leader · publikasi periode ini atau sebelumnya · satu creative dihitung sekali."};
}
