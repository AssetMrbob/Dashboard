/** Monthly internal activity, not official provider billing/request totals. */
export type ActivitySource = {feature:string;user_id:string;nickname:string|null;paid_requests:number;cache_hits:number};
export type ActivityBar = {id:string;label:string;requests:number;cache:number;total:number};
export const ACTIVITY_FEATURE_LABEL:Record<string,string>={deep_insight:"Deep Insight",meeting_ai:"Meeting AI",creative_ai:"Creative AI"};
const count=(value:number)=>{const n=Number(value);return Number.isFinite(n)&&n>=0?n:0;};
function add(map:Map<string,ActivityBar>,id:string,label:string,requests:number,cache:number) {
  const item=map.get(id)??{id,label,requests:0,cache:0,total:0};
  item.requests+=requests;
  item.cache+=cache;
  item.total+=requests+cache;
  map.set(id,item);
}
function sorted(map:Map<string,ActivityBar>) {
  return [...map.values()].sort((a,b)=>b.total-a.total||a.label.localeCompare(b.label,"id")||a.id.localeCompare(b.id));
}
export function summarizeAiActivity(rows:ActivitySource[]) {
  const features=new Map<string,ActivityBar>(),users=new Map<string,ActivityBar>();
  for(const r of rows) {
    const requests=count(r.paid_requests),cache=count(r.cache_hits);
    if(requests+cache===0) continue;
    add(features,r.feature,ACTIVITY_FEATURE_LABEL[r.feature]??r.feature,requests,cache);
    add(users,r.user_id,r.nickname?.trim()||"Pengguna tanpa nama",requests,cache);
  }
  const featureRows=sorted(features),userRows=sorted(users);
  // Same display name does not mean same account. Disambiguate without exposing UUIDs.
  const nameCounts=new Map<string,number>(),seen=new Map<string,number>();
  for(const u of userRows) nameCounts.set(u.label,(nameCounts.get(u.label)??0)+1);
  for(const u of userRows) {
    if((nameCounts.get(u.label)??0)>1) {
      const label=u.label,n=(seen.get(label)??0)+1;
      seen.set(label,n);
      u.label=label+" ("+n+")";
    }
  }
  return {features:featureRows,users:userRows,total:featureRows.reduce((sum,r)=>sum+r.total,0)};
}
export type ActivitySummary=ReturnType<typeof summarizeAiActivity>;
