import "server-only";
import {designCronClient,designServerToken} from "@/lib/qc-design-server";
import {deleteVideo} from "@/lib/qc-r2";
import {isVideoKey} from "@/lib/qc-video-key";

const uuid="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const designKey=new RegExp("^qc-design/"+uuid+"/"+uuid+"/"+uuid+"$");
const stageKey=new RegExp("^qc-design-stage/"+uuid+"/"+uuid+"$");

/** Only server-token-protected keys committed by the cancellation transaction. */
export async function deleteCancelledQcMedia(itemId:string|null){
 const db=designCronClient(),token=designServerToken();
 if(!db||!token)return {ok:false,deleted:0,failed:1};
 let deleted=0,failed=0;
 try{
  const {data,error}=await db.rpc("qc_cancel_pending_media",{p_token:token,p_item:itemId,p_limit:50});
  if(error)return {ok:false,deleted,failed:1};
  const rows=(data??[]) as {object_key:string}[];
  for(let i=0;i<rows.length;i+=8){
   await Promise.all(rows.slice(i,i+8).map(async ({object_key:key})=>{
    if(typeof key!=="string"||!(isVideoKey(key)||designKey.test(key)||stageKey.test(key))||!await deleteVideo(key)){failed++;return;}
    const {data:ok,error:e}=await db.rpc("qc_cancel_mark_media",{p_token:token,p_key:key});
    if(e||!ok)failed++;else deleted++;
   }));
  }
  return {ok:failed===0,deleted,failed};
 }catch{return {ok:false,deleted,failed:failed+1};}
}
