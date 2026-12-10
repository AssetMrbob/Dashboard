import "server-only";
import {createClient as serviceClient} from "@supabase/supabase-js";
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
