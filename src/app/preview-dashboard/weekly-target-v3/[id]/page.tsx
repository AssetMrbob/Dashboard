import {notFound,redirect} from "next/navigation";
import {getMe} from "@/lib/auth";
import {todoOperationalEnabled} from "@/lib/todo-operational";
import {todayWib} from "@/lib/date";
import {cekError} from "@/lib/query-error";
import type {Project} from "@/lib/types";
import {AppShell} from "@/components/spv3/app-shell";
import {ProjectSection} from "@/components/spv3/project-section";
import {loadProjectsV3} from "@/lib/project-v3-loader";
import "@/components/spv3/theme.css";
export const metadata={title:"Project"};
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{tema?:string;mode?:string}>}){
 const {supabase,profile,team,teams}=await getMe();const {id}=await params;const {tema,mode}=await searchParams;const writable=todoOperationalEnabled(process.env.NODE_ENV,mode);
 const {data:project,error}=await supabase.from("projects").select("*").eq("id",id).maybeSingle<Project>();
 if(error?.code==="22P02")notFound();cekError(error,"project");if(!project)notFound();
 if(project.request_id){const q=new URLSearchParams({asal:"project",tampilan:"halaman"});if(tema)q.set("tema",tema);if(mode)q.set("mode",mode);redirect(`/preview-dashboard/request-v3/${project.request_id}?${q}`);}
 const data=await loadProjectsV3(supabase,profile);
 return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/project" initialTheme={tema==="gelap"?"dark":"light"}><ProjectSection me={profile} members={data.members} teams={teams} initial={data.projects} initialTasks={data.tasks} initialRoster={data.roster} today={todayWib()} operational={writable} initialOpen={project.id} fullProjectPage/></AppShell>;
}
