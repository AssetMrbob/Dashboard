import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import type { Profile, Project } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { ProjectPage } from "./project-page";

export const metadata = { title: "Project" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ baru?: string }> }) {
  const { supabase, profile } = await getMe();
  const { id } = await params;
  const sp = await searchParams;
  const { data: project, error } = await supabase.from("projects").select("*").eq("id", id).maybeSingle<Project>();
  if (error?.code === "22P02") notFound(); // id bukan UUID
  cekError(error, "project");
  if (!project) notFound();
  const { data: owner, error: ownerError } = await supabase.from("profiles").select("*").eq("id", project.user_id).maybeSingle<Profile>();
  cekError(ownerError, "pemilik project");
  const canApprove =
    project.approval !== "tidak_perlu" &&
    (profile.role === "super_admin" || (profile.role === "leader" && project.team_id === profile.team_id && project.user_id !== profile.id));
  return <ProjectPage me={profile} owner={owner} initial={project} today={todayWib()} canApprove={canApprove} isNew={sp.baru === "1"} />;
}
