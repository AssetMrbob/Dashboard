"use server";

import { getMe } from "@/lib/auth";
import { requestDeepInsight } from "@/lib/deep-insight-local";
import type { DeepReply } from "@/lib/deep-insight-contract";

export async function runDeepInsight(input:unknown):Promise<DeepReply>{
  const {profile}=await getMe();
  if(profile.role!=="super_admin")return {ok:false,error:"Deep Insight hanya untuk SPV."};
  return requestDeepInsight(input,profile.id);
}
