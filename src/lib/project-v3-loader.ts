import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile, Project, ProjectRosterRow, ProjectTask } from "@/lib/types";
import { PROJECT_FIELDS, PROJECT_TASK_FIELDS } from "@/lib/types";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";

/** Semua project yang boleh dilihat (RLS: Staff = miliknya + project yang diikuti; Leader = timnya + project yang diikuti; SPV = semua). */
export async function loadProjectsV3(supabase: SupabaseClient, profile: Profile) {
  const members = profile.role === "member" ? [profile]
    : (await visibleMembers(supabase, false)).filter((m) => profile.role === "super_admin" || m.id === profile.id || (!!profile.team_id && m.team_id === profile.team_id));
  const [projects, tasks, roster] = await Promise.all([
    supabase.from("projects").select(PROJECT_FIELDS).order("sort_order", { ascending: true }).returns<Project[]>(),
    supabase.from("project_tasks").select(PROJECT_TASK_FIELDS).order("sort_order", { ascending: true }).order("created_at", { ascending: true }).returns<ProjectTask[]>(),
    supabase.rpc("project_rosters"),
  ]);
  cekError(projects.error, "project");
  cekError(tasks.error, "tugas project");
  cekError(roster.error, "anggota project");
  return { members, projects: projects.data ?? [], tasks: tasks.data ?? [], roster: (roster.data ?? []) as ProjectRosterRow[] };
}
