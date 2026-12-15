import { NextRequest, NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { aiAdmin, reserveAiUsage, finishAiUsage } from "@/lib/ai-service";
import { meetingAiConfig } from "@/lib/meeting-ai/openai";
import { selectedMeetingAiProvider } from "@/lib/meeting-ai/provider";
import { AnalysisSchema } from "@/lib/meeting-ai/schema";
import { enqueueFollowupAnalysis } from "@/lib/meeting-ai/auto-chain";
import { isMeetingAudioObjectPath } from "@/lib/meeting-ai/audio-formats";
import { analyzedMeetingTitle } from "@/lib/meeting-ai/title";
import { loadMeetingContext } from "@/lib/meeting-ai/context";
import { planActionSync, type ExistingAction } from "@/lib/meeting-ai/action-sync";
import { normalizeTranscriptSafe } from "@/lib/meeting-ai/transcript-normalization";

export const runtime = "nodejs";
export const maxDuration = 60;

type Job = { id:string;meeting_id:string;user_id:string;operation:"transcribe"|"analyze";attempts:number;result:Record<string,unknown>|null };
type RecordingPart = {path:string;offset_seconds:number;duration_seconds:number};
type TranscriptPart = {text:string;segments:Array<{speaker:string|null;start:number;end:number;text:string}>;duration_seconds:number};
type Meeting = { id:string;title:string;kind:string;agenda:string;notes:string;transcript:string;transcript_normalized:string|null;recording_path:string|null;recording_parts:unknown;recording_consent:boolean;duration_seconds:number|null;analysis:unknown;actions_seeded:boolean;owner_id:string;team_id:string|null;project_id:string|null;private:boolean };
function recordingParts(meeting:Meeting):RecordingPart[]{
  const raw=Array.isArray(meeting.recording_parts)&&meeting.recording_parts.length?meeting.recording_parts:[{path:meeting.recording_path,offset_seconds:0,duration_seconds:meeting.duration_seconds||0}];
  if(raw.length>24)throw new Error("Terlalu banyak potongan audio.");
  let previousEnd=0;
  const parts=raw.map((value,index)=>{
    const part=value as Partial<RecordingPart>;
    if(typeof part.path!=="string"||!isMeetingAudioObjectPath(part.path,meeting.id)||typeof part.offset_seconds!=="number"||!Number.isFinite(part.offset_seconds)||part.offset_seconds<0||typeof part.duration_seconds!=="number"||!Number.isFinite(part.duration_seconds)||part.duration_seconds<0||part.duration_seconds>600.1||index>0&&part.offset_seconds<previousEnd-1)throw new Error("Manifest audio tidak valid.");
    previousEnd=part.offset_seconds+part.duration_seconds;
    return part as RecordingPart;
  });
  if(previousEnd>meetingAiConfig.maxAudioSeconds)throw new Error("Durasi audio melebihi batas konfigurasi.");
  return parts;
}
function authorized(request:NextRequest){
  const secret=process.env.MEETING_AI_WORKER_SECRET;
  const supplied=request.headers.get("authorization")?.replace(/^Bearer /i,"")||"";
  if(!secret||secret.length<16)return false;
  const candidate=Buffer.from(supplied),expected=Buffer.from(secret);
  return candidate.length===expected.length&&timingSafeEqual(candidate,expected);
}
function errorText(error:unknown){return error instanceof Error?error.message.slice(0,160):"Worker gagal"}
async function cleanupOldAudio(admin:ReturnType<typeof aiAdmin>){
  const days=Number(process.env.MEETING_AI_AUDIO_RETENTION_DAYS||0);
  if(!Number.isInteger(days)||days<1||days>3650)return null;
  const cutoff=new Date(Date.now()-days*86400_000).toISOString();
  const {data:old,error}=await admin.from("meetings").select("id,recording_path,recording_parts").not("recording_path","is",null).in("process_status",["transcribed","completed"]).lt("updated_at",cutoff).order("updated_at").limit(1).maybeSingle();
  if(error||!old)return null;
  const raw=[old.recording_path,...(Array.isArray(old.recording_parts)?old.recording_parts.map((part:{path?:unknown})=>part?.path):[])];
  const paths=[...new Set(raw)].filter((path):path is string=>typeof path==="string"&&isMeetingAudioObjectPath(path,old.id));
  if(paths.length!==new Set(raw).size)throw new Error("Manifest retensi audio tidak valid.");
  const {error:removeError}=await admin.storage.from("meeting-audio").remove(paths);
  if(removeError)throw new Error("Penghapusan audio retensi gagal.");
  const {error:updateError}=await admin.from("meetings").update({recording_path:null,recording_parts:[],recording_bytes:null,recording_mime:null}).eq("id",old.id).lt("updated_at",cutoff);
  if(updateError)throw new Error("Metadata retensi audio gagal diperbarui.");
  return old.id as string;
}

export async function POST(request:NextRequest){
  if(!authorized(request))return NextResponse.json({error:"Tidak berwenang."},{status:401});
  if(!meetingAiConfig.enabled)return NextResponse.json({error:"Meeting AI dinonaktifkan."},{status:503});
  let provider:ReturnType<typeof selectedMeetingAiProvider>;
  try{provider=selectedMeetingAiProvider()}catch{return NextResponse.json({error:"Provider Meeting AI tidak tersedia."},{status:503})}
  const admin=aiAdmin();
  const {data:setting,error:settingError}=await admin.from("ai_settings").select("enabled").eq("feature","meeting_ai").single();
  if(settingError||!setting?.enabled)return NextResponse.json({status:"disabled"});
  const {data:claimed,error:claimError}=await admin.rpc("meeting_ai_claim_job");
  if(claimError)return NextResponse.json({error:"Job queue tidak tersedia."},{status:503});
  const job=(claimed as Job[]|null)?.[0];
  if(!job){try{const cleaned=await cleanupOldAudio(admin);return NextResponse.json({status:cleaned?"retention_cleaned":"idle"})}catch{return NextResponse.json({error:"Pembersihan retensi gagal."},{status:503})}}
  let reservation:Awaited<ReturnType<typeof reserveAiUsage>>|null=null;
  let providerAttempted=false;
  const model=job.operation==="transcribe"?(meetingAiConfig.diarizeModel||meetingAiConfig.transcribeModel):meetingAiConfig.textModel;
  try{
    const {data:meeting,error:meetingError}=await admin.from("meetings").select("id,title,kind,agenda,notes,transcript,transcript_normalized,recording_path,recording_parts,recording_consent,duration_seconds,analysis,actions_seeded,owner_id,team_id,project_id,private").eq("id",job.meeting_id).single<Meeting>();
    if(meetingError||!meeting)throw new Error("Meeting tidak tersedia.");
    const {data:profile}=await admin.from("profiles").select("active,qa_only,role,team_id").eq("id",job.user_id).single();
    if(!profile?.active||profile.qa_only||!(meeting.owner_id===job.user_id||(!meeting.private&&(profile.role==="super_admin"||(profile.role==="leader"&&profile.team_id===meeting.team_id)))))throw new Error("Akses pemohon tidak lagi berlaku.");
    const meetingContext=await loadMeetingContext(admin,meeting,job.user_id);
    if(job.operation==="transcribe"){
      if(!meeting.recording_consent||!meeting.recording_path)throw new Error("Audio dan persetujuan diperlukan.");
      const parts=recordingParts(meeting);
      const {error:totalError}=await admin.from("meeting_ai_jobs").update({progress_total:parts.length}).eq("id",job.id);
      if(totalError)throw new Error("Progress transkripsi gagal disimpan.");
      const {data:stage,error:stageError}=await admin.from("meetings").update({process_status:"transcribing",process_error:null}).eq("id",meeting.id).select("updated_at").single();
      if(stageError||!stage)throw new Error("Status transkripsi gagal disimpan.");
      // Hash only the audio identity so in-flight checkpoints and participant edits stay valid.
      const contextHash=createHash("sha256").update(JSON.stringify([meeting.title,meeting.agenda,parts])).digest("hex");
      let result=job.result as {parts?:TranscriptPart[];contextHash?:string}|null;
      if(result?.parts?.length&&result.contextHash!==contextHash)throw new Error("Rekaman atau konteks berubah setelah checkpoint transkrip.");
      if(!result)result={parts:[],contextHash};
      const completed=result.parts||[];
      if(completed.length<parts.length){
        const next=parts[completed.length];
        reservation=await reserveAiUsage(job.user_id,job.meeting_id,"transcribe",model,next.duration_seconds>0?Math.max(0.05,Math.ceil(next.duration_seconds)/60*meetingAiConfig.audioUsdPerMinute):meetingAiConfig.unknownAudioReserveUsd);
        const {data:audio,error:downloadError}=await admin.storage.from("meeting-audio").download(next.path);
        if(downloadError||!audio)throw new Error("Audio privat tidak dapat dibaca.");
        if(audio.size>meetingAiConfig.maxBytes)throw new Error("Potongan audio melebihi batas provider.");
        providerAttempted=true;
        const output=await provider.transcription.transcribe(audio,next.path.split("/").at(-1)||"meeting.webm",`Percakapan Bahasa Indonesia tentang creative marketing. ${meetingContext.text?`${meetingContext.text}. `:""}Istilah: naskah iklan, campaign, content planning, key visual, poster, landing page, approval, produksi video, strategi distribusi, riset kompetitor. ${meeting.title}. ${meeting.agenda}`);
        result={parts:[...completed,{...output,duration_seconds:next.duration_seconds||Math.ceil(output.segments.at(-1)?.end||0)}],contextHash};
        const {error:persistError}=await admin.from("meeting_ai_jobs").update({result,progress_completed:result.parts?.length||0,updated_at:new Date().toISOString()}).eq("id",job.id);
        if(persistError)throw new Error("Checkpoint transkrip gagal disimpan.");
        await finishAiUsage(reservation,true,undefined,Math.ceil(next.duration_seconds||output.segments.at(-1)?.end||0));
        reservation=null;
        providerAttempted=false;
      }
      const completedNow=result.parts||[];
      if(completedNow.length<parts.length){
        const {error:requeueError}=await admin.from("meeting_ai_jobs").update({status:"queued",attempts:0,lease_until:null,next_attempt_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",job.id);
        if(requeueError)throw new Error("Potongan berikutnya gagal dijadwalkan.");
        return NextResponse.json({status:"progress",jobId:job.id,completed:completedNow.length,total:parts.length});
      }
      const transcript=completedNow.map(part=>part.text).join(" ").trim();
      const transcript_normalized=normalizeTranscriptSafe(transcript,meetingContext.members);
      const segments=completedNow.flatMap((part,index)=>part.segments.map(segment=>({...segment,speaker:segment.speaker?`P${index+1}-${segment.speaker}`:null,start:segment.start+parts[index].offset_seconds,end:segment.end+parts[index].offset_seconds})));
      const {data:saved,error:saveError}=await admin.from("meetings").update({transcript,transcript_normalized,transcript_segments:segments,process_status:"transcribed",status:"ready"}).eq("id",meeting.id).eq("updated_at",stage.updated_at).select("id").maybeSingle();
      if(saveError||!saved)throw new Error("Meeting berubah selama transkripsi; hasil tidak diterapkan.");
    }else{
      const {data:stage,error:stageError}=await admin.from("meetings").update({process_status:"analyzing",process_error:null}).eq("id",meeting.id).select("updated_at").single();
      if(stageError||!stage)throw new Error("Status analisis gagal disimpan.");
      const sourceHash=createHash("sha256").update(JSON.stringify(meeting.transcript_normalized?[meeting.title,meeting.kind,meeting.agenda,meeting.transcript,meeting.notes,meeting.transcript_normalized]:[meeting.title,meeting.kind,meeting.agenda,meeting.transcript,meeting.notes])).digest("hex");
      const source=meeting.transcript_normalized||meeting.transcript||meeting.notes;
      if(!source.trim())throw new Error("Transkrip atau catatan diperlukan.");
      const chunkChars=Math.min(20_000,meetingAiConfig.maxTranscriptChars);
      const chunks=source.length<=meetingAiConfig.maxTranscriptChars?[source]:Array.from({length:Math.ceil(source.length/chunkChars)},(_,i)=>source.slice(i*chunkChars,(i+1)*chunkChars));
      const progressTotal=chunks.length>1?chunks.length+1:1;
      const {error:totalError}=await admin.from("meeting_ai_jobs").update({progress_total:progressTotal}).eq("id",job.id);
      if(totalError)throw new Error("Progress analisis gagal disimpan.");
      let result=job.result as {analysis?:unknown;partials?:unknown[];usage?:{input_tokens:number;output_tokens:number};sourceHash?:string;calls?:number}|null;
      if((result?.analysis||result?.partials?.length)&&result.sourceHash!==sourceHash)throw new Error("Transkrip atau catatan berubah setelah checkpoint analisis.");
      if(!result)result={partials:[],sourceHash,calls:0,usage:{input_tokens:0,output_tokens:0}};
      if(!result.analysis){
        const partials=result.partials||[];
        const isPartial=chunks.length>1&&partials.length<chunks.length;
        const summaryLimit=Math.max(100,Math.min(4000,Math.floor((meetingAiConfig.maxTranscriptChars-partials.length)/Math.max(1,partials.length))));
        const input=isPartial?chunks[partials.length]:chunks.length===1?source:partials.map(value=>{const item=AnalysisSchema.parse(value);return JSON.stringify({summary:item.executive_summary,decisions:item.decisions,actions:item.actions,risks:item.risks}).slice(0,summaryLimit)}).join("\n");
        reservation=await reserveAiUsage(job.user_id,job.meeting_id,"analyze",model,meetingAiConfig.textEstimateUsd);
        providerAttempted=true;
        const output=await provider.textAnalysis.analyze(input,`${meeting.title}. ${meeting.agenda}. ${meetingContext.text}${chunks.length>1&&!isPartial?' Gabungkan hasil analisis bagian tanpa menambah fakta.':''}`,meeting.kind);
        result={...result,partials:isPartial?[...partials,output.analysis]:partials,analysis:isPartial?undefined:output.analysis,calls:(result.calls||0)+1,usage:{input_tokens:(result.usage?.input_tokens||0)+(output.usage?.input_tokens||0),output_tokens:(result.usage?.output_tokens||0)+(output.usage?.output_tokens||0)}};
        const {error:persistError}=await admin.from("meeting_ai_jobs").update({result,progress_completed:Math.min(progressTotal,result.calls||0),updated_at:new Date().toISOString()}).eq("id",job.id);
        if(persistError)throw new Error("Checkpoint analisis gagal disimpan.");
        await finishAiUsage(reservation,true,output.usage);
        reservation=null;
        providerAttempted=false;
      }
      if(!result.analysis){
        const {error:requeueError}=await admin.from("meeting_ai_jobs").update({status:"queued",attempts:0,lease_until:null,next_attempt_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",job.id);
        if(requeueError)throw new Error("Bagian analisis berikutnya gagal dijadwalkan.");
        return NextResponse.json({status:"progress",jobId:job.id,completed:result.partials?.length||0,total:chunks.length+1});
      }
      const analysis=AnalysisSchema.parse(result.analysis);
      analysis.actions=analysis.actions.map(action=>({...action,source_reference:action.source_reference&&source.includes(action.source_reference)?action.source_reference:null}));
      analysis.timeline_events=analysis.timeline_events.filter(event=>!!event.source_reference&&source.includes(event.source_reference));
      const title=analyzedMeetingTitle(meeting.title,analysis.title_suggestion);
      const {data:saved,error:saveError}=await admin.from("meetings").update({title,analysis,process_status:"completed",status:"ready"}).eq("id",meeting.id).eq("updated_at",stage.updated_at).select("id").maybeSingle();
      if(saveError||!saved)throw new Error("Meeting berubah selama analisis; hasil tidak diterapkan.");
      const {data:existingActions,error:existingError}=await admin.from("meeting_actions").select("id,title,pic_id,project_task_id,todo_id,created_at,updated_at").eq("meeting_id",meeting.id);
      if(existingError)throw new Error("Action item gagal dibaca.");
      const plan=planActionSync((existingActions||[]) as ExistingAction[],analysis.actions,meetingContext.members);
      if(plan.remove.length){
        const {error:removeError}=await admin.from("meeting_actions").delete().in("id",plan.remove).is("project_task_id",null).is("todo_id",null);
        if(removeError)throw new Error("Action item lama gagal diperbarui.");
      }
      if(plan.insert.length){
        const {error:actionError}=await admin.from("meeting_actions").insert(plan.insert.map(row=>({...row,meeting_id:meeting.id})));
        if(actionError)throw new Error("Action item gagal disimpan.");
      }
      for(const row of plan.link){
        const {error:linkError}=await admin.from("meeting_actions").update({pic_id:row.pic_id}).eq("id",row.id).is("pic_id",null);
        if(linkError)throw new Error("PIC gagal dihubungkan.");
      }
      if(!meeting.actions_seeded){
        const {error:seedError}=await admin.from("meetings").update({actions_seeded:true}).eq("id",meeting.id);
        if(seedError)throw new Error("Checkpoint action item gagal disimpan.");
      }
    }
    const {error:doneError}=await admin.from("meeting_ai_jobs").update({status:"completed",error:null,lease_until:null,completed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",job.id);
    if(doneError)throw new Error("Job selesai tetapi checkpoint gagal.");
    if(job.operation==="transcribe")await enqueueFollowupAnalysis(admin,meeting.id,job.user_id);
    return NextResponse.json({status:"completed",jobId:job.id});
  }catch(error){
    if(reservation){
      try { await finishAiUsage(reservation,false,undefined,undefined,providerAttempted?"provider_error":"preflight_error"); }
      catch { /* The pending event remains conservatively charged; worker continues recovery. */ }
      reservation=null;
    }
    const failed=job.attempts>=3;
    await admin.from("meeting_ai_jobs").update({status:failed?"failed":"queued",lease_until:null,next_attempt_at:new Date(Date.now()+Math.min(60_000*2**job.attempts,300_000)).toISOString(),error:errorText(error),updated_at:new Date().toISOString()}).eq("id",job.id);
    await admin.from("meetings").update({process_status:failed?"failed":"queued",process_error:failed?errorText(error):null}).eq("id",job.meeting_id);
    return NextResponse.json({status:failed?"failed":"retry",jobId:job.id});
  }
}
