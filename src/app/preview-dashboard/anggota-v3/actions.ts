"use server";
import {getMe} from "@/lib/auth";
import {todoOperationalEnabled} from "@/lib/todo-operational";
import {saveMember,setActive,resetPassword} from "@/app/(app)/anggota/actions";
import {idSchema} from "@/lib/validasi/anggota";
import {canManageAccounts,canToggleAccount,accountFingerprint} from "@/lib/account-operational";
import type {Profile} from "@/lib/types";
import {revalidatePath} from "next/cache";

type Result={ok:boolean;message:string};
const denied:Result={ok:false,message:"Mode admin operasional tidak aktif atau akses ditolak."};
async function checked(id:string,expected:string){
  if(!todoOperationalEnabled(process.env.NODE_ENV,"operasional"))return null;
  const me=await getMe();
  if(!canManageAccounts(true,me.profile.role)||!idSchema.safeParse(id).success)return null;
  const {data,error}=await me.supabase.from("profiles").select("*").eq("id",id).single<Profile>();
  if(error||!data||accountFingerprint(data)!==expected)return null;
  return {me,data};
}
export async function editPreviewMember(form:FormData,expected:string):Promise<Result>{
  const id=form.get("id");
  if(typeof id!=="string"||!id)return denied;
  const current=await checked(id,expected);
  if(!current)return {ok:false,message:"Akses ditolak atau data anggota telah berubah. Muat ulang halaman."};
  // Editing only: never allow password or new account creation through this wrapper.
  form.delete("password");
  const result=await saveMember({ok:false,message:""},form);
  if(result.ok)revalidatePath("/preview-dashboard/anggota-v3");
  return result;
}
export async function togglePreviewMember(id:string,active:boolean,expected:string):Promise<Result>{
  const current=await checked(id,expected);
  if(!current||!canToggleAccount(current.me.profile.id,id)||typeof active!=="boolean")return denied;
  const result=await setActive(id,active);
  if(result.ok)revalidatePath("/preview-dashboard/anggota-v3");
  return result;
}

/** Uses the existing super-admin reset RPC and generated unique password. */
export async function resetPreviewMemberPassword(id:string,expected:string):Promise<Result>{
  const current=await checked(id,expected);
  if(!current||current.me.profile.id===id)return denied;
  return resetPassword(id);
}
