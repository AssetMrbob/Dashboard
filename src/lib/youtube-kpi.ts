/** Canonical YouTube video ID; never match by title. */
export function youtubeVideoId(raw:string|null|undefined):string|null{
 if(!raw)return null;
 try{const u=new URL(raw);if(u.protocol!=="https:"&&u.protocol!=="http:")return null;
 const host=u.hostname.toLowerCase().replace(/^(www\.|m\.)/,"");
 const id=host==="youtu.be"?u.pathname.split("/")[1]:host==="youtube.com"?(u.pathname==="/watch"?u.searchParams.get("v"):u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1]):null;
 return id&&/^[\w-]{11}$/.test(id)?id:null;
 }catch{return null;}
}
