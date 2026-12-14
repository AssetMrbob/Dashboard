import { aiAdmin } from "@/lib/ai-service";

export async function enqueueFollowupAnalysis(admin:ReturnType<typeof aiAdmin>,meetingId:string,userId:string){
  const {data:nextMeeting,error:meetingError}=await admin.from("meetings").select("transcript,analysis,process_status").eq("id",meetingId).single();
  if(meetingError||!nextMeeting)throw new Error("Status transkripsi tidak dapat diperiksa.");
  if(!nextMeeting.transcript?.trim()||nextMeeting.analysis||nextMeeting.process_status!=="transcribed")return false;
  const {data:active,error:activeError}=await admin.from("meeting_ai_jobs").select("id").eq("meeting_id",meetingId).eq("operation","analyze").in("status",["queued","running"]).limit(1);
  if(activeError)throw new Error("Antrean analisis tidak dapat diperiksa.");
  if(!active?.length){
    const {error:chainError}=await admin.from("meeting_ai_jobs").insert({meeting_id:meetingId,user_id:userId,operation:"analyze"});
    if(chainError)throw new Error("Transkrip tersimpan, tetapi analisis otomatis gagal dijadwalkan.");
  }
  const {error:statusError}=await admin.from("meetings").update({process_status:"queued",process_error:null}).eq("id",meetingId).eq("process_status","transcribed");
  return !statusError;
}
