"use server";

import { getMe } from "@/lib/auth";
import { requestDeepInsight } from "@/lib/deep-insight-local";
import { createLimiter } from "@/lib/rate-limit";
import type { DeepReply } from "@/lib/deep-insight-contract";
const limiter=createLimiter({max:5,windowMs:15*60_000});

export async function runDeepInsight(input:unknown):Promise<DeepReply>{
  const {profile}=await getMe();
  if(profile.role!=="super_admin")return {ok:false,error:"Deep Insight hanya untuk SPV."};
  if(limiter.blocked(profile.id))return {ok:false,error:"Batas Deep Insight tercapai. Coba lagi nanti."};
  limiter.fail(profile.id);
  return requestDeepInsight(input,profile.id);
}
