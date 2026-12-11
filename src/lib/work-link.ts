import { youtubeVideoId } from "@/lib/youtube-kpi";
/** Normalize known document/publication IDs; generic URLs retain query and fragment (may identify different work). */
export function workLinkKey(raw:string|null|undefined):string|null{
 if(!raw)return null;
 try{const u=new URL(raw.trim());if(!["http:","https:"].includes(u.protocol)||!u.hostname.includes(".")||u.username||u.password)return null;
 const host=u.hostname.toLowerCase().replace(/^www\./,"");
 const yt=youtubeVideoId(raw);if(yt)return "yt:"+yt;
 const drive=host==="drive.google.com"?u.pathname.match(/^\/file\/d\/([^/]+)/)?.[1]??(u.pathname==="/open"?u.searchParams.get("id"):null):null;
 if(drive)return "drive:"+drive;
 const docs=host==="docs.google.com"?u.pathname.match(/^\/(?:document|spreadsheets|presentation|forms)\/d\/([^/]+)/)?.[1]:null;
 if(docs)return "docs:"+docs;
 const ig=host==="instagram.com"?u.pathname.match(/^\/(?:p|reel|reels|tv)\/([^/]+)/)?.[1]:null;
 if(ig)return "ig:"+ig;
 const tt=host==="tiktok.com"?u.pathname.match(/\/video\/(\d+)/)?.[1]:null;
 if(tt)return "tt:"+tt;
 u.hostname=u.hostname.toLowerCase();return u.href;
 }catch{return null;}
}
