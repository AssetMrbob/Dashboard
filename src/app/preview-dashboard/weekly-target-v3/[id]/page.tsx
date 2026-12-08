import {notFound,redirect} from "next/navigation";
import {getMe} from "@/lib/auth";
import {todoOperationalEnabled} from "@/lib/todo-operational";
import {todayWib} from "@/lib/date";
import {cekError} from "@/lib/query-error";
import type {Profile,Project} from "@/lib/types";
import {AppShell} from "@/components/spv3/app-shell";
import {ProjectPage} from "@/app/preview-dashboard/weekly-target-v3/[id]/project-page";
import "@/components/spv3/theme.css";
export const metadata={title:"Project"};
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{tema?:string;mode?:string}>}){
 const {supabase,profile,team}=await getMe();const {id}=await params;const {tema,mode}=await searchParams;const writable=todoOperationalEnabled(process.env.NODE_ENV,mode);
 const {data:project,error}=await supabase.from("projects").select("*").eq("id",id).maybeSingle<Project>();
 if(error?.code==="22P02")notFound();cekError(error,"project");if(!project)notFound();
 if(project.request_id){const q=new URLSearchParams({asal:"project",tampilan:"halaman"});if(tema)q.set("tema",tema);if(mode)q.set("mode",mode);redirect(`/preview-dashboard/request-v3/${project.request_id}?${q}`);}
 const {data:owner,error:ownerError}=await supabase.from("profiles").select("*").eq("id",project.user_id).maybeSingle<Profile>();cekError(ownerError,"pemilik project");
 const canApprove=project.approval!=="tidak_perlu"&&(profile.role==="super_admin"||(profile.role==="leader"&&project.team_id===profile.team_id&&project.user_id!==profile.id));
 const suffix=tema==="gelap"?"?tema=gelap":"";
 return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/todo" initialTheme={tema==="gelap"?"dark":"light"}><ProjectPage v3 readOnly={!writable} teamSlug={team?.slug} me={profile} owner={owner} initial={project} today={todayWib()} canApprove={writable&&canApprove} isNew={false} backHref={"/preview-dashboard/todo-v3"+suffix+"#project"} requestHref={project.request_id?"/preview-dashboard/request-v3?r="+project.request_id+(tema==="gelap"?"&tema=gelap":""):undefined}/></AppShell>;
}
