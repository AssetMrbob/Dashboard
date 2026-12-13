import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { meetingAiConfig, transcribe, structuredAnalysis, answerQuestion } from "@/lib/meeting-ai/openai";
import { AnalysisSchema } from "@/lib/meeting-ai/schema";
import { createLimiter } from "@/lib/rate-limit";
const requestLimiter = createLimiter({max:20,windowMs:15*60_000});

export const runtime = "nodejs";
export const maxDuration = 60;
type Meeting = { id: string; title: string; kind: string; agenda: string; notes: string; transcript: string; recording_path: string | null; recording_consent: boolean; process_status: string; duration_seconds: number | null; analysis: unknown; actions_seeded:boolean; updated_at: string; team_id: string|null; project_id: string|null };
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
  const { data: meeting, error } = await db.from("meetings").select("id,title,kind,agenda,notes,transcript,recording_path,recording_consent,process_status,duration_seconds,analysis,actions_seeded,updated_at,team_id,project_id").eq("id", id).single<Meeting>();
  if (error || !meeting) return NextResponse.json({ error: "Meeting tidak tersedia." }, { status: 404 });
  const operation = body.operation;
  if (!["transcribe", "analyze", "ask", "brief", "regenerate_section"].includes(operation ?? "")) return NextResponse.json({ error: "Operasi tidak valid." }, { status: 400 });
  const { data: canEdit } = await db.rpc("can_edit_meeting", { p_meeting: id });
  if ((operation === "transcribe" || operation === "analyze" || operation === "regenerate_section") && !canEdit) return NextResponse.json({ error: "Tidak berwenang." }, { status: 403 });
  if (!meetingAiConfig.enabled) return NextResponse.json({ error: "Meeting AI dinonaktifkan." }, { status: 503 });
  if (operation === "regenerate_section" && (!body.section || !["executive_summary","detailed_summary","discussions","decisions","pending_decisions","risks","open_issues","ideas","recommendations","next_agenda","follow_up"].includes(body.section))) return NextResponse.json({error:"Bagian analisis tidak valid."},{status:400});
  if (operation === "ask" && (!body.question?.trim() || body.question.length > 1000)) return NextResponse.json({ error:"Pertanyaan wajib diisi (maksimal 1000 karakter)." },{status:400});
  if (["transcribing","analyzing"].includes(meeting.process_status) && Date.now()-new Date(meeting.updated_at).getTime() < 10*60_000) return NextResponse.json({error:"Meeting sedang diproses. Segarkan halaman."},{status:409});
  const maxPerMeeting = Math.max(1,Number(process.env.MEETING_AI_MAX_REQUESTS_PER_MEETING)||50);
  const {count:priorCount}=await db.from("meeting_ai_usage").select("id",{count:"exact",head:true}).eq("meeting_id",id);
  if((priorCount??0)>=maxPerMeeting)return NextResponse.json({error:"Batas request meeting ini tercapai."},{status:429});
  requestLimiter.fail(userId);
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return NextResponse.json({ error: "Konfigurasi pencatatan AI belum tersedia." }, { status: 503 });
  const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, { auth: { persistSession: false } });
  const budget = Number(process.env.MEETING_AI_MONTHLY_BUDGET_USD || 0);
  if (process.env.NODE_ENV === "production" && !(budget > 0)) return NextResponse.json({error:"Anggaran bulanan Meeting AI belum dikonfigurasi."},{status:503});
  const model = operation === "transcribe" ? meetingAiConfig.transcribeModel : meetingAiConfig.textModel;
  const { data: reservation, error: reserveError } = await admin.rpc("meeting_ai_reserve", { p_meeting:id,p_user:userId,p_estimated:operation === "transcribe" ? 3 : 0.1,p_budget:Number.isFinite(budget) && budget > 0 ? budget : 0 });
  if (reserveError || !reservation) return NextResponse.json({ error: reserveError?.message || "Anggaran AI tidak tersedia." }, { status: 429 });
  async function finish(success: boolean, usage?: { input_tokens?: number; output_tokens?: number }, audioSeconds?: number, code?: string) {
    const cost = operation === "transcribe" ? (audioSeconds == null ? 3 : audioSeconds/60*0.0045) : ((usage?.input_tokens||0)*0.25+(usage?.output_tokens||0)*2)/1_000_000;
    const {error:logError}=await admin.from("meeting_ai_usage").insert({ meeting_id:id,user_id:userId,provider:"openai",model,operation,success,input_tokens:usage?.input_tokens,output_tokens:usage?.output_tokens,audio_seconds:audioSeconds,estimated_usd:success?Number(cost.toFixed(6)):null,error_code:code });
    if(logError)throw new Error("Pencatatan penggunaan AI gagal.");
    const {error:releaseError}=await admin.from("meeting_ai_reservations").update({finished_at:new Date().toISOString()}).eq("id",reservation);
    if(releaseError)throw new Error("Reservasi anggaran AI gagal ditutup.");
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
      const transcript = await transcribe(audio, meeting.recording_path.split("/").at(-1) || "meeting.webm", `${meeting.title}. ${meeting.agenda}`);
      const { data:saved, error: saveError } = await db.from("meetings").update({ transcript, process_status: "transcribed", status: "ready" }).eq("id",id).eq("updated_at",claimedAt).select("id").maybeSingle();
      if (saveError || !saved) throw new Error("Meeting berubah selama transkripsi. Hasil tidak disimpan.");
      await finish(true,undefined,meeting.duration_seconds ?? undefined);
      return NextResponse.json({ transcript });
    }
    if (operation === "regenerate_section") {
      const existing = AnalysisSchema.parse(meeting.analysis);
      const result = await structuredAnalysis(meeting.transcript || meeting.notes, `${meeting.title}. ${meeting.agenda}`, meeting.kind);
      const key = body.section as keyof typeof existing;
      if (key === "actions") throw new Error("Action item diedit melalui editor.");
      const next = {...existing,[key]:result.analysis[key]};
      const {data:saved,error:saveError}=await db.from("meetings").update({analysis:next}).eq("id",id).eq("updated_at",meeting.updated_at).select("id").maybeSingle();
      if (saveError || !saved) throw new Error("Meeting berubah selama regenerasi. Segarkan dan coba lagi.");
      await finish(true,result.usage);
      return NextResponse.json({analysis:next});
    }
    if (operation === "analyze") {
      const result = await structuredAnalysis(meeting.transcript || meeting.notes, `${meeting.title}. ${meeting.agenda}`, meeting.kind);
      const { data:saved, error: saveError } = await db.from("meetings").update({ analysis: result.analysis, process_status:"completed", status:"ready" }).eq("id",id).eq("updated_at",claimedAt).select("id").maybeSingle();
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
    context += `\nTranskrip meeting ini:\n${meeting.transcript.slice(0,60000)}`;
    const result = await answerQuestion(operation === "brief" ? "Buat pre-meeting brief: keputusan sebelumnya, pekerjaan tertunda, hal yang perlu perhatian, dan agenda usulan. Hanya dari data tersedia." : question!,context);
    await finish(true,result.usage);
    return NextResponse.json({ answer:result.answer });
  } catch (err) {
    if (locked) await db.from("meetings").update({process_status:"failed",process_error:message(err)}).eq("id",id);
    await finish(false,undefined,undefined,message(err).slice(0,100));
    return NextResponse.json({error:message(err)},{status:500});
  }
}
