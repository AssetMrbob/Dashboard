import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile, Todo } from "@/lib/types";
import { workLinkKey } from "@/lib/work-link";

export type PublicationContent = { id:string;title:string;platform:string;format:string|null;publish_at:string|null;content_status:string|null;post_url:string|null };
export type PublicationPost = {content_item_id:string|null;platform:string;post_url:string};
export type PublicationState = {label:"Ready"|"Scheduled"|"Published"|"Terhubung"|"Jadwal tidak tersedia";url:string|null};
export const isSmo=(p:Pick<Profile,"job_title">,teamSlug?:string)=>teamSlug==="sosmed"&&["social media officer","smo"].includes(p.job_title.trim().toLowerCase());
export const isPublicationTodo=(t:Pick<Todo,"output_type"|"qc_activity_type">)=>!t.qc_activity_type&&["video","grafis"].includes((t.output_type??"").trim().toLowerCase());
function publicationKey(url:string|null):string|null {
  if(!url)return null;
  // Calendar accepts full m.tiktok.com video URLs, but workLinkKey only recognizes tiktok.com.
  // Do not resolve shortened URLs or treat them as verified post IDs.
  const mobile=url.trim().replace(/^(https?:\/\/)m\.tiktok\.com\//i,"$1www.tiktok.com/");
  return workLinkKey(mobile);
}
export function publicationState(c:PublicationContent|undefined,posts:PublicationPost[]=[]):PublicationState{
 if(!c)return {label:"Jadwal tidak tersedia",url:null};
 const key=publicationKey(c.post_url);
 const platformKey=(k:string|null)=>!!k&&(c.platform==="instagram"?k.startsWith("ig:"):c.platform==="tiktok"?k.startsWith("tt:"):false);
 const url=platformKey(key)?c.post_url:null;
 if(url&&posts.some(p=>p.content_item_id===c.id&&p.platform===c.platform&&publicationKey(p.post_url)===key))return {label:"Terhubung",url};
 if(url&&c.content_status==="published")return {label:"Published",url};
 if(c.content_status==="published")return {label:"Published",url:null};
 if(c.content_status==="scheduled")return {label:"Scheduled",url:null};
 return {label:"Ready",url:null};
}
export const publicationFields="id,title,platform,format,publish_at,content_status,post_url";
export async function loadPublicationStates(db:SupabaseClient,ids:string[]){
 const unique=[...new Set(ids.filter(Boolean))];
 const result:Record<string,PublicationState>={};
 for(let offset=0;offset<unique.length;offset+=100){
  const chunk=unique.slice(offset,offset+100);
  const [c,p]=await Promise.all([db.from("content_items").select(publicationFields).in("id",chunk).returns<PublicationContent[]>(),db.from("social_posts").select("content_item_id,platform,post_url").in("content_item_id",chunk).returns<PublicationPost[]>()]);
  if(c.error)continue;
  const byId=new Map((c.data??[]).map(x=>[x.id,x]));
  for(const id of chunk)result[id]=publicationState(byId.get(id),p.data??[]);
 }
 return result;
}
