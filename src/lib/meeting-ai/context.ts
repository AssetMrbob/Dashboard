import "server-only";
import { aiAdmin } from "@/lib/ai-service";
import type { DirectoryMember } from "./member-resolution";
export { linkedMemberId as confirmedPicId } from "./member-resolution";

type Scope = { id: string; team_id: string | null; project_id: string | null; private: boolean };
const COLUMNS = "id,nickname,full_name,job_title,avatar_url,team_id";

/**
 * Assignable member directory for a meeting, limited by the requester's own reach:
 * SPV (super_admin) → every active member; leader/member → their own team and the meeting team.
 * Meeting participants are always included. QA-only accounts are never assignable.
 */
export async function loadMeetingContext(admin: ReturnType<typeof aiAdmin>, meeting: Scope, requesterId: string) {
  const [{ data: requester }, { data: participants }] = await Promise.all([
    admin.from("profiles").select("role,team_id").eq("id", requesterId).maybeSingle(),
    admin.from("meeting_participants").select("user_id").eq("meeting_id", meeting.id).limit(50),
  ]);
  const participantIds = (participants || []).map(row => row.user_id as string);
  const teams = [...new Set([requester?.team_id, meeting.team_id].filter((value): value is string => !!value))];
  const base = () => admin.from("profiles").select(COLUMNS).eq("active", true).eq("qa_only", false).order("nickname").limit(80);
  const [{ data: scoped }, { data: invited }] = await Promise.all([
    requester?.role === "super_admin" ? base() : teams.length ? base().in("team_id", teams) : Promise.resolve({ data: [] as DirectoryMember[] }),
    participantIds.length ? base().in("id", participantIds) : Promise.resolve({ data: [] as DirectoryMember[] }),
  ]);
  const members = [...new Map([...(invited || []), ...(scoped || [])].map(member => [member.id, member as DirectoryMember])).values()];
  const { data: project } = meeting.project_id ? await admin.from("projects").select("title,team_id,user_id").eq("id", meeting.project_id).maybeSingle() : { data: null };
  const scopedProject = project && (project.user_id === requesterId || !!meeting.team_id && project.team_id === meeting.team_id) ? project.title : null;
  const directory = members.map(member => `${member.nickname}${member.full_name && member.full_name !== member.nickname ? ` (${member.full_name}${member.job_title ? `, ${member.job_title}` : ""})` : member.job_title ? ` (${member.job_title})` : ""}`).join("; ");
  const text = [directory && `Direktori anggota tim aktif: ${directory}`, scopedProject && `Project terkait: ${scopedProject}`].filter(Boolean).join(". ").slice(0, 2000);
  return { members, participantIds, text };
}
