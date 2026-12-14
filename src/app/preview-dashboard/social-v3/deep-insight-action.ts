"use server";

import { getMe } from "@/lib/auth";
import { requestDeepInsight } from "@/lib/ai/deep-insight";
import type { DeepReply } from "@/lib/deep-insight-contract";

/**
 * Otorisasi dan scope ditentukan server dari role/tim aktual di database
 * (RPC ai_allowed_scope): SPV → divisi, Leader Sosmed → tim sendiri, lainnya ditolak.
 */
export async function runDeepInsight(input:unknown, meta:unknown):Promise<DeepReply>{
  const {supabase}=await getMe();
  return requestDeepInsight(supabase,input,meta);
}
