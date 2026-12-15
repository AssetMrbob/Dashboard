"use server";
import {getMe} from "@/lib/auth";
import {revalidatePath} from "next/cache";
import type {LeaderboardConfig} from "@/lib/leaderboard-access-config";
export async function saveLeaderboardRules(rules:Record<string,boolean>,revision:number):Promise<{ok:true;config:LeaderboardConfig}|{ok:false;message:string}>{
 const {supabase,profile,teams}=await getMe();
 if(profile.role!=="super_admin"||profile.qa_only)return {ok:false,message:"Akses ditolak."};
 if(!Number.isSafeInteger(revision)||revision<0||!rules||typeof rules!=="object"||Array.isArray(rules))return {ok:false,message:"Konfigurasi tidak valid."};
 const {data:members,error:memberError}=await supabase.from("profiles").select("id,role");
 if(memberError)return {ok:false,message:"Anggota tidak dapat diverifikasi."};
 const allowed=new Set(["role:member","role:leader",...teams.map(t=>"division:"+t.id),...(members??[]).filter(p=>p.role!=="super_admin").map(p=>"member:"+p.id)]);
 if(Object.entries(rules).some(([key,v])=>!allowed.has(key)||typeof v!=="boolean"))return {ok:false,message:"Aturan akses tidak valid."};
 const result=await supabase.from("dashboard_leaderboard_access").update({rules}).eq("id",1).eq("revision",revision).select("rules,revision").maybeSingle();
 if(result.error||!result.data)return {ok:false,message:"Gagal menyimpan atau konfigurasi berubah. Muat ulang halaman."};
 revalidatePath("/preview-dashboard/leaderboard-v3");
 revalidatePath("/preview-dashboard/access-management-v3");
 return {ok:true,config:result.data as LeaderboardConfig};
}
