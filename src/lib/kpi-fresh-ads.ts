import type { KpiIndicator, Period, Profile } from "@/lib/types";
import { freshWinningAds, usesLinkedKpi } from "@/lib/linked-kpi-rules";
import type { Usulan } from "@/lib/kpi-otomatis";
export type FreshAdReview = {
  id:string; period_id:string; content_key:string; content_url:string; original_published_date:string;
  date_source:"social"|"manual"; creator_id:string|null;editor_id:string|null;
  leader_confirmed_fresh:boolean;leader_marked_winning:boolean;
};
export const isFreshAdKpi=(i:Pick<KpiIndicator,"name">)=>/winning content marketing|winning content \/ winning ads|winning content.*(?:iklan|ctr)|winning ads/i.test(i.name);
export function freshAdProposal(i:Pick<KpiIndicator,"name">,user:Pick<Profile,"id"|"role">,period:Period,rows:FreshAdReview[]):Usulan|null{
  if(!usesLinkedKpi(period.start_date)||period.status==="arsip"||!isFreshAdKpi(i))return null;
  const relevant=rows.filter(r=>r.period_id===period.id);
  if(!relevant.length)return null;
  const n=freshWinningAds(relevant.map(r=>({contentId:r.content_key,originalPublishedDate:r.original_published_date,leaderConfirmedFresh:r.leader_confirmed_fresh,leaderMarkedWinning:r.leader_marked_winning,creatorId:r.creator_id,editorId:r.editor_id})),period.start_date,period.end_date,user.role==="member"?user.id:undefined);
  return {nilai:n,info:"Winning creative fresh yang ditandai Leader · tanggal publikasi asli, bukan tanggal mulai iklan · satu creative unik dihitung sekali."};
}
