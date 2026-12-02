import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Period } from "@/lib/types";
import { followerBaseline, previousYearDate, type FollowerHistory, type FollowerBaseline } from "./follower-target-yoy";

/** Use the existing authenticated client and RLS. Missing/unreadable history is not zero. */
export async function loadFollowerBaseline(supabase:SupabaseClient, period:Period|null|undefined):Promise<FollowerBaseline|null> {
  if(!period || period.status==="arsip") return null;
  const {data,error}=await supabase.from("follower_metrics")
    .select("recorded_date,net_growth,sumber").eq("platform","instagram").eq("sumber","api")
    .gte("recorded_date",previousYearDate(period.start_date)).lte("recorded_date",previousYearDate(period.end_date))
    .returns<FollowerHistory[]>();
  if(error)return null;
  return followerBaseline(period,data??[]);
}
