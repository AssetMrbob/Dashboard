import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import type { Profile, Project } from "@/lib/types";
import { ProjectPage } from "./project-page";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ baru?: string }> }) {
  const { supabase, profile } = await getMe();
  const { id } = await params;
  const sp = await searchParams;
  const { data: project } = await supabase.from("projects").select("*").eq("id", id).maybeSingle<Project>();
  if (!project) notFound();
  const { data: owner } = await supabase.from("profiles").select("*").eq("id", project.user_id).maybeSingle<Profile>();
  const canApprove =
    project.approval !== "tidak_perlu" &&
    (profile.role === "super_admin" || (profile.role === "leader" && project.team_id === profile.team_id && project.user_id !== profile.id));
  return <ProjectPage me={profile} owner={owner} initial={project} today={todayWib()} canApprove={canApprove} isNew={sp.baru === "1"} />;
}
