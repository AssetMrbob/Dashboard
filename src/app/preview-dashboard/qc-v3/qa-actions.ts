"use server";

import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { deleteVideo } from "@/lib/qc-r2";
import { videoKeyFromUrl } from "@/lib/qc-video-key";
import { designStageKey } from "@/lib/qc-design-server";

/** Clean only QA-owned QC records after confirming every media key has no regular reference. */
export async function cleanQaQcData(): Promise<{ok:boolean;message:string}> {
  const {supabase,profile}=await getMe();
  if(profile.role!=="super_admin")return {ok:false,message:"Hanya SPV dapat menghapus data testing."};
  const items: {id:string;rounds:{file_url:string}[]}[]=[];
  for(let start=0;;start+=500){
    const res=await supabase.from("qc_items").select("id,rounds:qc_rounds(file_url)").eq("qa_only",true).order("created_at").range(start,start+499);
    if(res.error)return {ok:false,message:"Gagal membaca karya testing."};
    const rows=(res.data??[]) as {id:string;rounds:{file_url:string}[]}[];
    items.push(...rows);
    if(rows.length<500)break;
  }
  const qaProfiles=await supabase.from("profiles").select("id").eq("qa_only",true);
  if(qaProfiles.error)return {ok:false,message:"Gagal membaca akun testing."};
  const ids=(qaProfiles.data??[]).map(p=>p.id);
  const versions:{id:string;owner_id:string;object_key:string|null}[]=[];
  if(ids.length){
    for(let start=0;;start+=500){
      const res=await supabase.from("qc_design_versions").select("id,owner_id,object_key").in("owner_id",ids).order("created_at").range(start,start+499);
      if(res.error)return {ok:false,message:"Gagal membaca file desain testing."};
      const rows=res.data??[];
      versions.push(...rows);
      if(rows.length<500)break;
    }
  }
  const keys=new Set<string>();
  for(const item of items)for(const round of item.rounds??[]){const key=videoKeyFromUrl(round.file_url);if(key)keys.add(key);}
  for(const version of versions){if(version.object_key)keys.add(version.object_key);keys.add(designStageKey(version.owner_id,version.id));}
  for(const key of keys){
    const safe=await supabase.rpc("qa_media_safe_to_delete",{p_key:key});
    if(safe.error||safe.data!==true)return {ok:false,message:"Ada file testing yang masih digunakan karya lain. Penghapusan dibatalkan."};
  }
  for(const key of keys){
    if(!await deleteVideo(key))return {ok:false,message:"Sebagian file belum berhasil dihapus. Coba lagi sebelum menghapus riwayat."};
  }
  const deleted=await supabase.rpc("qa_delete_all_qc");
  if(deleted.error)return {ok:false,message:"File sudah dibersihkan, tetapi penghapusan riwayat gagal. Coba lagi."};
  revalidatePath("/preview-dashboard/qc-v3");
  return {ok:true,message:`${items.length} karya testing dan file terkait dibersihkan. Audit keamanan tetap ada.`};
}
