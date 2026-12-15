import "server-only";
import { createHash } from "node:crypto";
import type { getMe } from "@/lib/auth";
import { getOpenAiActualUsage, getOpenAiCostSince } from "./admin-usage";
import { retainSuccessful, usageRefreshDue, USAGE_REFRESH_MS } from "./usage-snapshot";

type Client = Awaited<ReturnType<typeof getMe>>["supabase"];
type Monthly = Awaited<ReturnType<typeof getOpenAiActualUsage>>;
type Historical = Awaited<ReturnType<typeof getOpenAiCostSince>>;
type Failure = {ok:false;reason:"not_configured"|"unauthorized"|"rate_limit"|"unavailable"};
type MonthlySnapshot = Monthly & { issues: string[] };
type HistoricalSnapshot = {result:Historical;issues:string[]};
type Stored<T> = {payload:T|null;attempted_at:string};

export function openAiCreditScope() {
  const key=process.env.OPENAI_ADMIN_KEY?.trim();
  return key?createHash("sha256").update(key).digest("hex"):null;
}

function emptyMonthly(start:number,reason:Failure["reason"]):MonthlySnapshot {
  const failure:Failure={ok:false,reason};
  return {start,end:Math.floor(Date.now()/1000),costs:failure,text:failure,audio:failure,issues:["costs:"+reason,"text:"+reason,"audio:"+reason]};
}
function mergeMonthly(fresh:Monthly,previous:MonthlySnapshot|null):MonthlySnapshot {
  return {
    ...fresh,
    costs:retainSuccessful(fresh.costs,previous?.costs),
    text:retainSuccessful(fresh.text,previous?.text),
    audio:retainSuccessful(fresh.audio,previous?.audio),
    issues:[...(fresh.costs.ok?[]:["costs:"+fresh.costs.reason]),...(fresh.text.ok?[]:["text:"+fresh.text.reason]),...(fresh.audio.ok?[]:["audio:"+fresh.audio.reason])],
  };
}

/** DB-backed cooldown shared by SPVs and deployments. Claim a refresh before contacting OpenAI.
 * Existing successful data is not deleted by a failed request or the Refresh button.
 * No provider request on storage failure, preventing a request storm.
 */
async function snapshot<T>(db:Client,scope:string,start:number,kind:"monthly"|"historical",empty:T,load:(previous:T|null)=>Promise<T>):Promise<T> {
  const table=()=>db.from("ai_admin_usage_snapshot");
  const read=()=>table().select("payload,attempted_at").eq("scope",scope).eq("period_start",start).eq("kind",kind).maybeSingle<Stored<T>>();
  const initial=await read();
  if(initial.error)return empty;
  let row=initial.data;
  if(!row){
    const inserted=await table().upsert({scope,period_start:start,kind},{onConflict:"scope,period_start,kind",ignoreDuplicates:true});
    if(inserted.error)return empty;
    const again=await read();
    if(again.error||!again.data)return empty;
    row=again.data;
  }
  if(!usageRefreshDue(row.attempted_at))return row.payload??empty;
  const now=new Date();
  const cutoff=new Date(now.getTime()-USAGE_REFRESH_MS).toISOString();
  const claimed=await table().update({attempted_at:now.toISOString()}).eq("scope",scope).eq("period_start",start).eq("kind",kind).lte("attempted_at",cutoff).select("attempted_at").maybeSingle();
  if(claimed.error||!claimed.data)return row.payload??empty;
  let result:T;
  try {result=await load(row.payload);} catch {return row.payload??empty;}
  const saved=await table().update({payload:result}).eq("scope",scope).eq("period_start",start).eq("kind",kind).eq("attempted_at",now.toISOString());
  // Even when storage temporarily fails, report valid data just received for this request.
  if(saved.error)return result;
  return result;
}

export async function getCachedOpenAiUsage(db:Client):Promise<MonthlySnapshot> {
  const now=new Date();
  const start=Math.floor(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)/1000);
  const scope=openAiCreditScope();
  if(!scope)return emptyMonthly(start,"not_configured");
  return snapshot(db,scope,start,"monthly",emptyMonthly(start,"unavailable"),async previous=>mergeMonthly(await getOpenAiActualUsage(now),previous));
}
export async function getCachedOpenAiCostSince(db:Client,start:number):Promise<HistoricalSnapshot> {
  const scope=openAiCreditScope();
  const empty:HistoricalSnapshot={result:{ok:false,reason:scope?"unavailable":"not_configured"},issues:[scope?"unavailable":"not_configured"]};
  if(!scope)return empty;
  return snapshot(db,scope,start,"historical",empty,async previous=>{
    const fresh=await getOpenAiCostSince(start);
    return {result:retainSuccessful(fresh,previous?.result),issues:fresh.ok?[]:[fresh.reason]};
  });
}
