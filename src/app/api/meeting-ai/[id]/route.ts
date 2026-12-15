import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { aiAdmin, reserveAiUsage, finishAiUsage } from "@/lib/ai-service";
import { meetingAiConfig } from "@/lib/meeting-ai/openai";
import { selectedMeetingAiProvider } from "@/lib/meeting-ai/provider";
import { AnalysisSchema } from "@/lib/meeting-ai/schema";
import { createLimiter } from "@/lib/rate-limit";
import { todayWib } from "@/lib/date";
import { analyzedMeetingTitle } from "@/lib/meeting-ai/title";
const requestLimiter = createLimiter({max:20,windowMs:15*60_000});

export const runtime = "nodejs";
export const maxDuration = 60;
type Meeting = { id: string; title: string; kind: string; agenda: string; notes: string; transcript: string; transcript_normalized:string|null; recording_path: string | null; recording_consent: boolean; process_status: string; duration_seconds: number | null; analysis: unknown; actions_seeded:boolean; updated_at: string; team_id: string|null; project_id: string|null };
async function session() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  return { db, user };
}
function message(error: unknown) { return error instanceof Error ? error.message : "Proses gagal."; }
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, user } = await session();
  if (!user) return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });
  const userId = user.id;
  if (requestLimiter.blocked(userId)) return NextResponse.json({error:"Terlalu banyak request AI. Coba lagi nanti."},{status:429});
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  const body = await request.json().catch(() => ({})) as { operation?: string; question?: string; section?: string };
  const { data: meeting, error } = await db.from("meetings").select("id,title,kind,agenda,notes,transcript,transcript_normalized,recording_path,recording_consent,process_status,duration_seconds,analysis,actions_seeded,updated_at,team_id,project_id").eq("id", id).single<Meeting>();
  if (error || !meeting) return NextResponse.json({ error: "Meeting tidak tersedia." }, { status: 404 });
  const operation = body.operation;
  if (!["transcribe", "analyze", "ask", "brief", "regenerate_section", "project_suggestion"].includes(operation ?? "")) return NextResponse.json({ error: "Operasi tidak valid." }, { status: 400 });
  const { data: canEdit } = await db.rpc("can_edit_meeting", { p_meeting: id });
  if ((operation === "transcribe" || operation === "analyze" || operation === "regenerate_section" || operation === "project_suggestion") && !canEdit) return NextResponse.json({ error: "Tidak berwenang." }, { status: 403 });
  if (!meetingAiConfig.enabled) return NextResponse.json({ error: "Meeting AI dinonaktifkan." }, { status: 503 });
  try {
    const { data: setting, error: settingError } = await aiAdmin().from("ai_settings").select("enabled").eq("feature", "meeting_ai").single();
    if (settingError || !setting?.enabled) return NextResponse.json({ error: "Meeting AI belum diaktifkan." }, { status: 503 });
  } catch { return NextResponse.json({ error: "Konfigurasi Meeting AI belum tersedia." }, { status: 503 }); }
  let provider:ReturnType<typeof selectedMeetingAiProvider>;
  try{provider=selectedMeetingAiProvider()}catch{return NextResponse.json({error:"Provider Meeting AI tidak tersedia."},{status:503})}
  if(operation==="transcribe"||operation==="analyze"){
    if(process.env.MEETING_AI_BACKGROUND_ENABLED!=="1"||!process.env.MEETING_AI_WORKER_SECRET)return NextResponse.json({error:"Worker Meeting AI belum dikonfigurasi."},{status:503});
    const {data:jobId,error:enqueueError}=await db.rpc("meeting_ai_enqueue_job",{p_meeting:id,p_operation:operation});
    if(enqueueError)return NextResponse.json({error:enqueueError.message},{status:400});
    requestLimiter.fail(userId);
    return NextResponse.json({jobId,status:"queued"},{status:202});
  }
  if (operation === "regenerate_section" && (!body.section || !["executive_summary","detailed_summary","discussions","decisions","pending_decisions","risks","open_issues","ideas","recommendations","next_agenda","follow_up"].includes(body.section))) return NextResponse.json({error:"Bagian analisis tidak valid."},{status:400});
  if (operation === "ask" && (!body.question?.trim() || body.question.length > 1000)) return NextResponse.json({ error:"Pertanyaan wajib diisi (maksimal 1000 karakter)." },{status:400});
  if(operation==="transcribe"||operation==="analyze"){
    const {count:activeJobs}=await db.from("meeting_ai_jobs").select("id",{count:"exact",head:true}).eq("meeting_id",id).in("status",["queued","running"]);
    if(activeJobs)return NextResponse.json({error:"Meeting sedang diproses di background."},{status:409});
  }
  if (["queued","transcribing","analyzing"].includes(meeting.process_status) && Date.now()-new Date(meeting.updated_at).getTime() < 10*60_000) return NextResponse.json({error:"Meeting sedang diproses. Segarkan halaman."},{status:409});
  const maxPerMeeting = Math.max(1,Number(process.env.MEETING_AI_MAX_REQUESTS_PER_MEETING)||50);
  const {count:priorCount}=await db.from("ai_usage_events").select("id",{count:"exact",head:true}).eq("feature","meeting_ai").eq("meeting_id",id);
  if((priorCount??0)>=maxPerMeeting)return NextResponse.json({error:"Batas request meeting ini tercapai."},{status:429});
  requestLimiter.fail(userId);
  const model = operation === "transcribe" ? (meetingAiConfig.diarizeModel || meetingAiConfig.transcribeModel) : meetingAiConfig.textModel;
  let reserved: Awaited<ReturnType<typeof reserveAiUsage>>;
  try { reserved = await reserveAiUsage(userId,id,operation!,model,operation === "transcribe" ? meetingAiConfig.unknownAudioReserveUsd : meetingAiConfig.textEstimateUsd); }
  catch (error) { return NextResponse.json({error:message(error)},{status:503}); }
  let providerAttempted = false;
  async function finish(success: boolean, usage?: { input_tokens?: number; output_tokens?: number }, audioSeconds?: number, code?: string) {
    await finishAiUsage(reserved, success, usage, audioSeconds, code ?? (success ? undefined : providerAttempted ? "provider_error" : "cancelled"));
  }
  let locked = false;
  let claimedAt = meeting.updated_at;
  try {
    if (operation === "transcribe" || operation === "analyze") {
      const next = operation === "transcribe" ? "transcribing" : "analyzing";
      const allowed = operation === "transcribe" ? ["idle","uploaded","queued","failed"] : ["idle","uploaded","transcribed","completed","failed"];
      if (!allowed.includes(meeting.process_status) && !["transcribing","analyzing"].includes(meeting.process_status)) { await finish(false); return NextResponse.json({ error: "Meeting sedang diproses. Segarkan halaman." }, { status: 409 }); }
      const { data: claimed } = await db.from("meetings").update({ process_status: next, process_error: null }).eq("id",id).eq("process_status",meeting.process_status).select("id,updated_at").maybeSingle();
      if (!claimed) { await finish(false); return NextResponse.json({ error: "Proses lain sudah dimulai." }, { status: 409 }); }
      locked = true;
      claimedAt = claimed.updated_at;
    }
    if (operation === "transcribe") {
      if (!meeting.recording_consent || !meeting.recording_path) throw new Error("Persetujuan perekaman dan audio diperlukan.");
      const { data: audio, error: downloadError } = await db.storage.from("meeting-audio").download(meeting.recording_path);
      if (downloadError || !audio) throw new Error("Audio privat tidak dapat dibaca.");
      providerAttempted = true;
      const result = await provider.transcription.transcribe(audio, meeting.recording_path.split("/").at(-1) || "meeting.webm", `${meeting.title}. ${meeting.agenda}`);
      const { data:saved, error: saveError } = await db.from("meetings").update({ transcript:result.text, transcript_normalized:null, transcript_segments:result.segments, process_status: "transcribed", status: "ready" }).eq("id",id).eq("updated_at",claimedAt).select("id").maybeSingle();
      if (saveError || !saved) throw new Error("Meeting berubah selama transkripsi. Hasil tidak disimpan.");
      await finish(true,undefined,Math.ceil(result.segments.at(-1)?.end ?? meeting.duration_seconds ?? 0) || undefined);
      return NextResponse.json(result);
    }
    if (operation === "regenerate_section") {
      const existing = AnalysisSchema.parse(meeting.analysis);
      providerAttempted = true;
      const result = await provider.textAnalysis.analyze(meeting.transcript_normalized || meeting.transcript || meeting.notes, `${meeting.title}. ${meeting.agenda}`, meeting.kind);
      const key = body.section as keyof typeof existing;
      if (key === "actions") throw new Error("Action item diedit melalui editor.");
      const next = {...existing,[key]:result.analysis[key]};
      const {data:saved,error:saveError}=await db.from("meetings").update({analysis:next}).eq("id",id).eq("updated_at",meeting.updated_at).select("id").maybeSingle();
      if (saveError || !saved) throw new Error("Meeting berubah selama regenerasi. Segarkan dan coba lagi.");
      await finish(true,result.usage);
      return NextResponse.json({analysis:next});
    }
    if (operation === "analyze") {
      providerAttempted = true;
      const result = await provider.textAnalysis.analyze(meeting.transcript_normalized || meeting.transcript || meeting.notes, `${meeting.title}. ${meeting.agenda}`, meeting.kind);
      const { data:saved, error: saveError } = await db.from("meetings").update({ title:analyzedMeetingTitle(meeting.title,result.analysis.title_suggestion), analysis: result.analysis, process_status:"completed", status:"ready" }).eq("id",id).eq("updated_at",claimedAt).select("id").maybeSingle();
      if (saveError || !saved) throw new Error("Meeting berubah selama analisis. Hasil tidak disimpan.");
      const { count } = await db.from("meeting_actions").select("id",{count:"exact",head:true}).eq("meeting_id",id);
      if (!meeting.actions_seeded && !count && result.analysis.actions.length) {
        const actions = result.analysis.actions.map(a => ({ meeting_id:id,title:a.title,description:a.description,priority:a.priority,source_reference:a.source_reference,deadline:/^\d{4}-\d{2}-\d{2}$/.test(a.deadline ?? "")?a.deadline:null }));
        const { error: actionError } = await db.from("meeting_actions").insert(actions);
        if (actionError) throw actionError;
      }
      if(!meeting.actions_seeded){const {error:seedError}=await db.from("meetings").update({actions_seeded:true}).eq("id",id);if(seedError)throw seedError;}
      await finish(true,result.usage);
      return NextResponse.json({ analysis: result.analysis });
    }
    if(operation==="project_suggestion"){
      providerAttempted=true;
      const result=await provider.structuredGeneration.suggestProject(meeting.title,[meeting.agenda,meeting.notes,meeting.transcript,JSON.stringify(meeting.analysis??{})].join("\n"));
      await finish(true,result.usage);
      return NextResponse.json({project:result.project});
    }
    const question = body.question?.trim();
    if (operation === "ask" && (!question || question.length > 1000)) return NextResponse.json({ error:"Pertanyaan wajib diisi (maksimal 1000 karakter)." },{status:400});
    let context = `${meeting.title}\nAgenda: ${meeting.agenda}\nCatatan: ${meeting.notes}\nAnalisis: ${JSON.stringify(meeting.analysis ?? {})}`;
    if (meeting.team_id && (operation === "brief" || operation === "ask")) {
      const { data: related } = await db.from("meetings").select("id,title,starts_at,analysis,notes").eq("team_id",meeting.team_id).neq("id",id).order("starts_at",{ascending:false}).limit(5);
      const safeRelated=(related??[]).map(row=>({title:row.title,starts_at:row.starts_at,analysis:row.analysis,notes:row.notes}));
      context += `\nMeeting terkait yang dapat diakses (maksimal 5):\n${JSON.stringify(safeRelated)}`;
      if(operation==="brief" && related?.length){
        const {data:pending}=await db.from("meeting_actions").select("title,deadline,project_tasks(status),todos(done)").in("meeting_id",related.map(row=>row.id)).limit(50);
        context += `\nTindak lanjut historis yang dapat diakses:\n${JSON.stringify(pending??[])}`;
      }
    }
    if(operation==="brief" && meeting.project_id){
      const {data:tasks}=await db.from("project_tasks").select("title,status,deadline,pic_id").eq("project_id",meeting.project_id).limit(50);
      context+=`\nTask project aktual:\n${JSON.stringify(tasks??[])}`;
    }
    if(operation==="brief"&&meeting.team_id){
      const today=todayWib();
      const [{data:visibleProjects},{data:overdueTodos},{data:reports}]=await Promise.all([
        db.from("projects").select("id,title").eq("team_id",meeting.team_id).eq("archived",false).order("updated_at",{ascending:false}).limit(30),
        db.from("todos").select("title,deadline,user_id,progress").eq("team_id",meeting.team_id).eq("done",false).lt("deadline",today).order("deadline").limit(20),
        db.from("daily_reports").select("date,user_id,notes,problems").eq("team_id",meeting.team_id).order("date",{ascending:false}).limit(5),
      ]);
      const projectIds=(visibleProjects??[]).map(project=>project.id);
      const {data:overdueProjectTasks}=projectIds.length?await db.from("project_tasks").select("project_id,title,deadline,status,pic_id").in("project_id",projectIds).neq("status","selesai").lt("deadline",today).order("deadline").limit(20):{data:[]};
      context+=`\nPekerjaan terlambat yang dapat diakses:\n${JSON.stringify({projectTasks:overdueProjectTasks??[],todos:overdueTodos??[]})}`;
      context+=`\nLaporan tim terbaru yang dapat diakses:\n${JSON.stringify((reports??[]).map(report=>({date:report.date,user_id:report.user_id,problems:report.problems.slice(0,1000),notes:report.notes.slice(0,1000)})))}`;
    }
    context += `\nTranskrip meeting ini:\n${meeting.transcript.slice(0,60000)}`;
    providerAttempted = true;
    const result = await provider.questionAnswering.answer(operation === "brief" ? "Buat pre-meeting brief: keputusan sebelumnya, pekerjaan tertunda, hal yang perlu perhatian, dan agenda usulan. Hanya dari data tersedia." : question!,context);
    await finish(true,result.usage);
    return NextResponse.json({ answer:result.answer });
  } catch (err) {
    if (locked) await db.from("meetings").update({process_status:"failed",process_error:message(err)}).eq("id",id);
    await finish(false,undefined,undefined,message(err).slice(0,100));
    return NextResponse.json({error:message(err)},{status:500});
  }
}
