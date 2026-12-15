"use server";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const plan = z.object({id:z.string().uuid().nullable(), kind:z.enum(["production","publishing"]),title:z.string().trim().min(1).max(160),quantity:z.number().int().min(1).max(10000),asset_type:z.enum(["video","desain","naskah"]).nullable(),planned_date:z.string().regex(/^20\d{2}-\d{2}-\d{2}$/),project_id:z.string().uuid().nullable(),production_id:z.string().uuid().nullable(),ads_campaign:z.string().trim().min(1).max(500).nullable(),ads_platform:z.enum(["meta","google","tiktok"]).nullable()});
async function writer(mode:string|null) {
  const me=await getMe();
  if (me.profile.qa_only || !(me.profile.role==="super_admin" || (me.profile.role==="leader"&&me.team?.slug==="marketing")) || !todoOperationalEnabled(process.env.NODE_ENV,mode??undefined)) throw new Error("Tidak memiliki akses edit.");
  return me;
}
export async function savePlan(input:unknown,mode:string|null) {
  const parsed=plan.safeParse(input);
  if(!parsed.success) return {error:"Periksa nama, jumlah dan tanggal."};
  const {id,...row}=parsed.data;
  const dt=new Date(row.planned_date+"T00:00:00Z");
  if(!Number.isFinite(dt.getTime())||dt.toISOString().slice(0,10)!==row.planned_date) return {error:"Tanggal tidak valid."};
  const {supabase,teams}=await writer(mode);
  if(row.kind==="production") {
    row.production_id=null;row.ads_campaign=null;row.ads_platform=null;
    if(!row.asset_type) return {error:"Pilih jenis aset."};
    if(row.project_id) {
      const team=teams.find(t=>t.slug==="marketing");
      const result=await supabase.from("projects").select("id").eq("id",row.project_id).eq("team_id",team?.id??"").maybeSingle();
      if(result.error||!result.data) return {error:"Project tidak tersedia."};
    }
  } else {
    row.asset_type=null;row.project_id=null;
    if(!row.ads_platform) return {error:"Pilih platform iklan."};
    if(row.production_id) {
      const result=await supabase.from("marketing_calendar_plans").select("id").eq("id",row.production_id).eq("kind","production").maybeSingle();
      if(result.error||!result.data) return {error:"Rencana produksi tidak tersedia."};
    }
  }
  const result=id ? await supabase.from("marketing_calendar_plans").update(row).eq("id",id).eq("kind",row.kind).select("id").single() : await supabase.from("marketing_calendar_plans").insert(row).select("id").single();
  if(result.error) return {error:result.error.code==="23505"?"Project atau campaign sudah dihubungkan pada bulan ini.":"Gagal menyimpan planning."};
  revalidatePath("/preview-dashboard/marketing-calendar");
  return {error:null};
}
export async function deletePlan(id:string,mode:string|null) {
  if(!z.string().uuid().safeParse(id).success) return {error:"ID tidak valid."};
  const {supabase}=await writer(mode);
  const result=await supabase.from("marketing_calendar_plans").delete().eq("id",id).select("id").single();
  if(result.error) return {error:"Gagal menghapus planning. Lepaskan relasi publishing terlebih dahulu bila ada."};
  revalidatePath("/preview-dashboard/marketing-calendar");
  return {error:null};
}
