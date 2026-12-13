import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createLimiter } from "@/lib/rate-limit";
import { meetingAiConfig } from "@/lib/meeting-ai/openai";

export const runtime="nodejs";
const limiter=createLimiter({max:8,windowMs:15*60_000});
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"ID tidak valid."},{status:400});
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)return NextResponse.json({error:"Login diperlukan."},{status:401});
  if(!meetingAiConfig.enabled)return NextResponse.json({error:"Meeting AI dinonaktifkan."},{status:503});
  if(process.env.MEETING_AI_BACKGROUND_ENABLED!=="1"||!process.env.MEETING_AI_WORKER_SECRET)return NextResponse.json({error:"Worker Meeting AI belum dikonfigurasi."},{status:503});
  if(limiter.blocked(user.id))return NextResponse.json({error:"Terlalu banyak pekerjaan AI. Coba lagi nanti."},{status:429});
  const body=await request.json().catch(()=>({})) as {operation?:string};
  if(body.operation!=="transcribe"&&body.operation!=="analyze")return NextResponse.json({error:"Operasi tidak valid."},{status:400});
  const {data,error}=await db.rpc("meeting_ai_enqueue_job",{p_meeting:id,p_operation:body.operation});
  if(error)return NextResponse.json({error:error.message},{status:400});
  limiter.fail(user.id);
  return NextResponse.json({jobId:data,status:"queued"},{status:202});
}
