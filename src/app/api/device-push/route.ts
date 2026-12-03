import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { originDitolak } from "@/lib/origin";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const host=request.headers.get("x-forwarded-host")??request.headers.get("host");
 if(originDitolak(request.headers.get("origin"),host))return NextResponse.json({error:"Ditolak"},{status:403});
 if(process.env.CREATIVE_WEB_PUSH_ENABLED!=="true")return NextResponse.json({enabled:false,registered:false},{status:200});
 try{
  const raw=await request.text();
  if(raw.length>10000)return NextResponse.json({error:"Permintaan terlalu besar"},{status:413});
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({error:"Login diperlukan"},{status:401});
  const {data:{session}}=await db.auth.getSession();if(!session)return NextResponse.json({error:"Login diperlukan"},{status:401});
  const response=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+"/functions/v1/creative-web-push",{method:"POST",headers:{"Authorization":"Bearer "+session.access_token,"apikey":process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,"Content-Type":"application/json"},body:raw,cache:"no-store",signal:AbortSignal.timeout(15000)});
  return NextResponse.json(await response.json(),{status:response.status,headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Web Push belum tersedia"},{status:503});}
}
