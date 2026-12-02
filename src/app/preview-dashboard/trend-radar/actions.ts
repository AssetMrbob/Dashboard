"use server";
import { getMe } from "@/lib/auth";
import { scanRadar } from "@/lib/trend-radar-local";
import type { RadarResult } from "@/lib/trend-radar-contract";

export async function runTrendRadar(withAi:unknown):Promise<RadarResult>{
  const {profile}=await getMe();
  if(profile.role!=="super_admin")return {ok:false,error:"Scan Trend Radar hanya untuk SPV."};
  return scanRadar(withAi===true);
}
