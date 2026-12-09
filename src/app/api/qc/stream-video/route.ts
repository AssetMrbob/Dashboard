import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { driveDownloadUrl, allowedDriveRedirect, driveConfirmation, validMediaRange, streamHeaders } from "@/lib/qc-drive-stream";

export const dynamic="force-dynamic";
const noStore={"Cache-Control":"private, no-store"};
function failed(status:number,reason:string){
 // No file IDs, URLs, cookies or credentials in logs.
 console.warn("qc-stream",status,reason);
 return NextResponse.json({error:reason},{status,headers:noStore});
}
async function limitedHtml(response:Response):Promise<string>{
 const reader=response.body?.getReader();if(!reader)return "";
 let n=0,html="";const decoder=new TextDecoder();
 try{while(n<262144){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>262144)break;html+=decoder.decode(value,{stream:true});}}finally{await reader.cancel().catch(()=>{});}
 return html;
}
async function fetchDrive(url:URL,range:string|null,signal:AbortSignal,cookie?:string):Promise<Response>{
 let target=url;
 for(let hop=0;hop<5;hop++){
  if(!allowedDriveRedirect(target))throw Error("Redirect tidak diizinkan");
  const headers=new Headers({"Accept-Encoding":"identity","Accept":"*/*","User-Agent":"Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36"});
  if(range)headers.set("Range",range);
  if(cookie&&target.origin===url.origin)headers.set("Cookie",cookie);
  const res=await fetch(target,{headers,redirect:"manual",cache:"no-store",signal});
  if(![301,302,303,307,308].includes(res.status))return res;
  const location=res.headers.get("location");await res.body?.cancel();
  if(!location)throw Error("Redirect tidak lengkap");
  target=new URL(location,target);
 }
 throw Error("Terlalu banyak redirect");
}
export async function GET(req:NextRequest){
 const db=await createClient();
 const {data:{user},error:authError}=await db.auth.getUser();
 if(authError||!user)return failed(401,"Sesi login tidak tersedia.");
 const {data:profile}=await db.from("profiles").select("active").eq("id",user.id).maybeSingle();
 if(!profile?.active)return failed(403,"Akses tidak tersedia.");
 // Resolve the actual authorized QC round through existing RLS; support old clients
 // only if their original link exactly matches an accessible round.
 const round=req.nextUrl.searchParams.get("round");
 const oldUrl=req.nextUrl.searchParams.get("url");
 if(round&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(round))return failed(400,"Putaran QC tidak valid.");
 if(!round&&!oldUrl)return failed(400,"Putaran QC diperlukan.");
 let query=db.from("qc_rounds").select("file_url");
 query=round?query.eq("id",round):query.eq("file_url",oldUrl!);
 const {data,error}=await query.limit(1).maybeSingle();
 if(error||!data)return failed(404,"File QC tidak tersedia untuk akun ini.");
 const url=driveDownloadUrl(data.file_url);
 if(!url)return failed(400,"Link bukan video Google Drive yang didukung.");
 const range=req.headers.get("range");
 if(!validMediaRange(range))return failed(400,"Range video tidak valid.");
 try{
  let res=await fetchDrive(url,range,req.signal);
  if(res.ok&&res.headers.get("content-type")?.includes("text/html")){
   // Confirmation cookies originate at Google, not at the user's browser.
   const finalOrigin=res.url?new URL(res.url).origin:"";
   const cookies=finalOrigin===url.origin?res.headers.getSetCookie().map(v=>v.split(";")[0]).filter(v=>/^download_warning[A-Za-z0-9_-]*=[A-Za-z0-9_-]+$/.test(v)).join("; "):"";
   const html=await limitedHtml(res);
   const next=driveConfirmation(html,url);
   if(!next)return failed(415,"Google Drive mengirim halaman preview/login, bukan file video. Periksa izin unduh.");
   res=await fetchDrive(next,range,req.signal,cookies||undefined);
  }
  if(res.status===416){
   const headers=new Headers(noStore);const cr=res.headers.get("content-range");
   if(cr&&/^bytes \*\/\d+$/.test(cr))headers.set("Content-Range",cr);
   await res.body?.cancel();return new NextResponse(null,{status:416,headers});
  }
  if(!res.ok){const status=res.status;await res.body?.cancel();return failed(status===403||status===401?403:status===429?429:502,status===403||status===401?"Google Drive menolak unduhan langsung. Periksa izin file.":status===429?"Google Drive membatasi sementara unduhan.":"Google Drive gagal mengirim video ("+status+").");}
  const headers=streamHeaders(res.status,res.headers);
  if(!headers){await res.body?.cancel();return failed(415,"Respons Google Drive bukan stream video yang valid.");}
  return new NextResponse(res.body,{status:res.status,headers});
 }catch(e){
  if(req.signal.aborted)return new NextResponse(null,{status:499,headers:noStore});
  return failed(502,"Streaming Google Drive terputus atau redirect tidak didukung.");
 }
}
