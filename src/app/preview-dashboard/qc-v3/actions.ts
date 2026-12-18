"use server";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { submitQc, reviewQc, resubmitQc, forwardQc, finishQc } from "@/app/preview-dashboard/qc-v3/qc-actions";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {deleteCancelledQcMedia} from "@/lib/qc-cancel-cleanup";

const requestSchema = z.discriminatedUnion("action", [
  z.object({action:z.literal("submit"),input:z.unknown()}),
  z.object({action:z.enum(["review","resubmit","forward","finish","delete"]),input:z.object({item:z.string().uuid()}).passthrough(),version:z.string().min(1).max(80),round:z.string().uuid().optional()}),
]);

/** Rollout-gated wrapper; existing actions and database RPCs enforce permissions. */
export async function mutateQcPreview(input:unknown):Promise<{ok:boolean;message:string}> {
  if(!todoOperationalEnabled(process.env.NODE_ENV,"operasional"))return {ok:false,message:"Mode operasional tidak aktif."};
  const parsed=requestSchema.safeParse(input);
  if(!parsed.success)return {ok:false,message:"Data pengajuan tidak valid."};
  const request=parsed.data;
  const {supabase}=await getMe();
  if(request.action!=="submit"){
    const row=await supabase.from("qc_items").select("updated_at,status,layer").eq("id",request.input.item).single();
    if(row.error||!row.data||row.data.updated_at!==request.version)return {ok:false,message:"Data QC telah berubah atau tidak dapat diakses. Muat ulang sebelum mengirim."};
    if(request.action==="review"){
      if(!request.round||row.data.status!=="menunggu")return {ok:false,message:"Putaran review tidak tersedia."};
      const round=await supabase.from("qc_rounds").select("id").eq("item_id",request.input.item).eq("layer",row.data.layer).is("decision",null).order("round_no",{ascending:false}).limit(1).maybeSingle();
      if(round.error||round.data?.id!==request.round)return {ok:false,message:"Putaran review berubah. Muat ulang halaman."};
    }
  }
  if(request.action==="delete"){
    const {error}=await supabase.rpc("qc_delete_pending",{p_item:request.input.item,p_expected:request.version});
    if(error)return {ok:false,message:"Pengajuan tidak dapat dihapus. Pastikan masih menunggu, belum pernah dinilai, dan milikmu. Muat ulang halaman."};
    const cleanup=await deleteCancelledQcMedia(request.input.item);
    revalidatePath("/preview-dashboard/qc-v3");
    return {ok:true,message:cleanup.ok?"Pengajuan QC dihapus. File R2 yang tidak dipakai lagi dibersihkan.":"Pengajuan QC dihapus. Pembersihan file R2 akan dicoba ulang otomatis."};
  }
  const result=request.action==="submit"?await submitQc(request.input):request.action==="review"?await reviewQc(request.input):request.action==="resubmit"?await resubmitQc(request.input,request.version):request.action==="finish"?await finishQc(request.input):await forwardQc(request.input);
  if(result.ok)revalidatePath("/preview-dashboard/qc-v3");
  return result;
}
