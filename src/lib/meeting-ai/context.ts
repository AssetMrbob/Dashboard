import "server-only";
import { aiAdmin } from "@/lib/ai-service";
import type { MeetingMember } from "./pic-match";
export { confirmedPicId } from "./pic-match";

type Scope = { id: string; team_id: string | null; project_id: string | null; private: boolean };

export async function loadMeetingContext(admin: ReturnType<typeof aiAdmin>, meeting: Scope, requesterId: string) {
  const { data: participants } = await admin.from("meeting_participants").select("user_id").eq("meeting_id", meeting.id).limit(50);
  const ids = (participants || []).map(row => row.user_id);
  const query = admin.from("profiles").select("id,nickname,full_name,job_title").eq("active", true).limit(40);
  const { data: members } = ids.length ? await query.in("id", ids) : meeting.team_id && !meeting.private ? await query.eq("team_id", meeting.team_id) : { data: [] };
  const { data: project } = meeting.project_id ? await admin.from("projects").select("title,team_id,user_id").eq("id", meeting.project_id).maybeSingle() : { data: null };
  const safeMembers = (members || []) as MeetingMember[];
  const memberContext = safeMembers.map(member => `${member.nickname}${member.job_title ? ` (${member.job_title})` : ""}`).join(", ");
  const scopedProject = project && (project.user_id === requesterId || !!meeting.team_id && project.team_id === meeting.team_id) ? project.title : null;
  return { members: safeMembers, text: [memberContext && `Peserta atau anggota tim relevan: ${memberContext}`, scopedProject && `Project terkait: ${scopedProject}`].filter(Boolean).join(". ").slice(0, 1500) };
}
