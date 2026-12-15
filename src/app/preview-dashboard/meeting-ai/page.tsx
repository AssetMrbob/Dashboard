import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { MeetingWorkspace } from "./workspace";
import "@/components/spv3/theme.css";

export const metadata = { title: "Meeting AI" };
export default async function MeetingAiPage({ searchParams }: { searchParams: Promise<{ tema?: string; id?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if(profile.qa_only)redirect("/preview-dashboard/qc-v3?mode=operasional");
  const sp = await searchParams;
  const [{ data: meetings }, { data: members }, { data: projects }] = await Promise.all([
    supabase.from("meetings").select("id,title,kind,starts_at,process_status,owner_id,team_id,private,updated_at,duration_seconds,meeting_actions(count)").order("starts_at",{ascending:false}).limit(100),
    supabase.from("profiles").select("id,nickname,full_name,job_title,avatar_url,team_id,role,active").eq("active",true).eq("qa_only",false).order("nickname"),
    supabase.from("projects").select("id,title,team_id,user_id").order("updated_at",{ascending:false}).limit(100),
  ]);
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/meeting-ai" initialTheme={sp.tema === "gelap" ? "dark" : "light"}>
    <div className="w-full min-w-0 py-5 space-y-5">
      <PageHeader title="Meeting AI" />
      <MeetingWorkspace initialMeetings={meetings ?? []} members={members ?? []} projects={projects ?? []} me={{id:profile.id,team_id:profile.team_id,role:profile.role}} initialId={sp.id}/>
    </div>
  </AppShell>;
}
