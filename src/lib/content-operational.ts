import type { Profile } from "@/lib/types";
import type { ContentItem, Platform } from "@/lib/content";
import { cekLinkPostingan, isHttpUrl, looksLikeLink } from "@/lib/content";

/** Sosmed & Super Admin: semua konten. Marketing: hanya konten YouTube (sama seperti RLS `can_access_content`). */
export function canOperateContent(operational:boolean, fixture:boolean, teamSlug:string|undefined, role:Profile["role"], platform?:string){
  return operational&&!fixture&&(role==="super_admin"||teamSlug==="sosmed"||(platform==="youtube"&&teamSlug==="marketing"));
}
/** Semua anggota Sosmed (dan Super Admin) boleh mengedit konten tim, sama seperti RLS `content_update` (is_sosmed_member()).
 * Pemanggil wajib menggabungkannya dengan canOperateContent (cek tim Sosmed / Super Admin). */
export function canEditOperationalScript(_me:Pick<Profile,"id"|"role"|"team_id">, item:Pick<ContentItem,"id"|"created_by"|"pic_id"|"team_id">){
  return !item.id.startsWith("local:")&&!item.id.startsWith("fixture-");
}
export function validContentPlatform(value:string):value is Platform {
  return ["instagram","tiktok","ig_story","youtube"].includes(value);
}
export function validateContentLinks(platform:Platform,status:ContentItem["content_status"],postUrl:string,reference:string,assets:string){
  if(postUrl&&!isHttpUrl(postUrl))return "Link postingan tidak valid.";
  if(status==="published"){const error=cekLinkPostingan(platform,postUrl);if(error)return error;}
  if([reference,assets].some(v=>looksLikeLink(v)&&!isHttpUrl(v)))return "Referensi atau bahan memiliki link tidak valid.";
  return null;
}
