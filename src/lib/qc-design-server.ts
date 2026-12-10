import "server-only";
import {createClient as serviceClient} from "@supabase/supabase-js";
import {deleteVideo} from "@/lib/qc-r2";
import {uuidPattern} from "@/lib/qc-design-assets";
export function designServerToken(){
 const token=process.env.QC_DESIGN_SERVER_TOKEN;
 return token&&/^[0-9a-f]{64}$/.test(token)?token:null;
}
export function designCronClient(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return null;
 return serviceClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export const designStageKey=(owner:string,id:string)=>`qc-design-stage/${owner}/${id}`;
export const designFinalKey=(owner:string,id:string)=>`qc-design/${owner}/${id}/${crypto.randomUUID()}`;

type FinalObject={version_id:string;owner_id:string;object_key:string|null;kind:"version"};
export async function deleteFinalDesignObjects(itemId:string|null){
 const db=designCronClient(),token=designServerToken();
 if(!db||!token)return {ok:false,deleted:0,failed:1};
 try{
  const {data,error}=await db.rpc("qc_final_design_objects",{p_token:token,p_item:itemId});
  if(error)return {ok:false,deleted:0,failed:1};
  const rows=(data??[]) as FinalObject[];let deleted=0,failed=0;
  for(let i=0;i<rows.length;i+=8){
   await Promise.all(rows.slice(i,i+8).map(async row=>{
    if(!uuidPattern.test(row.owner_id)||!uuidPattern.test(row.version_id)){failed++;return;}
    const prefix="qc-design/"+row.owner_id+"/"+row.version_id+"/";
    if(!row.object_key||!row.object_key.startsWith(prefix)||!uuidPattern.test(row.object_key.slice(prefix.length))){failed++;return;}
    if(!await deleteVideo(row.object_key)){failed++;return;}
    const {data:ok,error:e}=await db.rpc("qc_mark_design_cleanup",{p_token:token,p_id:row.version_id,p_kind:"version",p_key:row.object_key});
    if(e||!ok)failed++;else deleted++;
   }));
  }
  return {ok:failed===0,deleted,failed};
 }catch{return {ok:false,deleted:0,failed:1};}
}
