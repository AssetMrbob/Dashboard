import { extractDriveId } from "@/lib/qc";

export function driveDownloadUrl(raw:string):URL|null{
 const id=extractDriveId(raw);if(!id)return null;
 const source=new URL(raw);
 const url=new URL("https://drive.usercontent.google.com/download");
 url.searchParams.set("id",id);url.searchParams.set("export","download");
 const key=source.searchParams.get("resourcekey");
 if(key&&/^[A-Za-z0-9_-]{1,200}$/.test(key))url.searchParams.set("resourcekey",key);
 return url;
}
export function allowedDriveRedirect(url:URL):boolean{
 return url.protocol==="https:"&&!url.username&&!url.password&&(!url.port||url.port==="443")&&
 (url.hostname==="drive.google.com"||url.hostname==="drive.usercontent.google.com"||url.hostname.endsWith(".googleusercontent.com"));
}
export function validMediaRange(range:string|null):boolean{
 return range===null||(/^bytes=(?:\d{1,16}-\d{0,16}|-\d{1,16})$/.test(range));
}
// Google Drive sometimes returns a download confirmation form instead of bytes.
// Only copy known fields for the same file; never fetch arbitrary HTML form actions.
export function driveConfirmation(html:string,original:URL):URL|null{
 const fields=new Map<string,string>();
 for(const tag of html.match(/<input\b[^>]*>/gi)??[]){
  const name=tag.match(/\bname\s*=\s*["']([^"']+)["']/i)?.[1];
  const value=tag.match(/\bvalue\s*=\s*["']([^"']*)["']/i)?.[1];
  if(name&&value&&/^(id|export|confirm|uuid|resourcekey)$/.test(name)&&/^[A-Za-z0-9_-]{1,240}$/.test(value))fields.set(name,value);
 }
 if(fields.has("id")&&fields.get("id")!==original.searchParams.get("id"))return null;
 const confirm=fields.get("confirm");
 if(!confirm)return null;
 const url=new URL(original);url.searchParams.set("confirm",confirm);
 const uuid=fields.get("uuid");if(uuid)url.searchParams.set("uuid",uuid);
 return url;
}
export function streamHeaders(status:number,upstream:Headers):Headers|null{
 let type=upstream.get("content-type")?.split(";")[0].trim().toLowerCase()??"";
 if(type==="application/octet-stream"){
  // Drive may send a generic binary MIME; infer video MIME only from a known filename suffix.
  const disposition=upstream.get("content-disposition")??"";
  const ext=disposition.match(/\.(mp4|m4v|mov|webm|ogg)(?=["';\s]|$)/i)?.[1]?.toLowerCase();
  if(ext)type=({mp4:"video/mp4",m4v:"video/mp4",mov:"video/quicktime",webm:"video/webm",ogg:"video/ogg"} as Record<string,string>)[ext]??type;
 }
 if(!type.startsWith("video/")&&type!=="application/octet-stream"&&type!=="application/mp4")return null;
 const range=upstream.get("content-range");
 if(status===206&&(!range||!/^bytes \d+-\d+\/(?:\d+|\*)$/.test(range)))return null;
 if(status!==200&&status!==206)return null;
 if(upstream.get("content-encoding")&&!/^identity$/i.test(upstream.get("content-encoding")!))return null;
 const out=new Headers({"Content-Type":type==="application/mp4"?"video/mp4":type,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"});
 if(status===206){out.set("Content-Range",range!);out.set("Accept-Ranges","bytes");}
 else if(upstream.get("accept-ranges")==="bytes")out.set("Accept-Ranges","bytes");
 const length=upstream.get("content-length");if(length&&/^\d+$/.test(length))out.set("Content-Length",length);
 return out;
}
export function mediaErrorLabel(code:number|undefined):string{
 return code===2?"Koneksi atau streaming terputus.":code===3?"Browser gagal membaca format/codec video.":code===4?"Sumber video tidak bisa diputar langsung.":"Pemutar tidak dapat membuka video.";
}
