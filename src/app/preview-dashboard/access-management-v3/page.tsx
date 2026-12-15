import { getMe } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/spv3/app-shell";
import { AccessMatrix } from "./matrix";
import type { AccessSubject } from "@/lib/access-registry";
import type { LeaderboardConfig } from "@/lib/leaderboard-access-config";
import type { Profile } from "@/lib/types";
import "@/components/spv3/theme.css";

export const metadata = { title:"Access Management", robots:{index:false,follow:false} };

export default async function AccessPage({searchParams}:{searchParams:Promise<{tema?:string}>}) {
 const {supabase,profile,team,teams}=await getMe();
 if(profile.role!=="super_admin"||profile.qa_only)redirect("/preview-dashboard/pengaturan-v3");
 const {data,error}=await supabase.from("profiles").select("id,nickname,full_name,role,team_id,active,qa_only").eq("active",true).order("nickname");
 if(error)throw new Error("Daftar anggota tidak dapat dimuat.");
 const members:AccessSubject[]=(data as Pick<Profile,"id"|"nickname"|"full_name"|"role"|"team_id"|"qa_only">[]??[]).filter(p=>!p.qa_only).map(p=>({id:p.id,label:p.nickname||p.full_name,role:p.role,team:teams.find(t=>t.id===p.team_id)?.slug,teamId:p.team_id??undefined}));
 const divisions:AccessSubject[]=teams.map(t=>({id:t.id,label:t.name,team:t.slug}));
 const {data:liveData,error:liveError}=await supabase.from("dashboard_leaderboard_access").select("rules,revision").eq("id",1).maybeSingle();
 const leaderboardConfig=!liveError&&liveData?liveData as LeaderboardConfig:null;
 const {tema}=await searchParams;
 return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/access-management" initialTheme={tema==="gelap"?"dark":"light"}><AccessMatrix divisions={divisions} members={members} userId={profile.id} leaderboardConfig={leaderboardConfig}/></AppShell>;
}
