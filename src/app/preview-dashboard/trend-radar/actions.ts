"use server";
import { getMe } from "@/lib/auth";
import { loadRadar } from "@/lib/trend-radar-local";
import type { RadarResult } from "@/lib/trend-radar-contract";
export async function runTrendRadar():Promise<RadarResult>{
  const {profile}=await getMe();
  if(profile.role!=="super_admin")return {ok:false,error:"Trend Radar hanya untuk SPV."};
  return loadRadar();
}
