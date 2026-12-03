import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { visibleMembers } from "@/lib/members";
import { todayWib } from "@/lib/date";
import type { Profile, Project } from "@/lib/types";
import { PROJECT_FIELDS } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { MEMBERS, TEAMS } from "@/components/spv3/fixtures";
import { WeeklyPreview } from "./preview";
import "@/components/spv3/theme.css";

export const metadata = { title: "Weekly Target", robots: { index: false, follow: false } };

/** Authenticated preview; only explicit development mode can persist. */
export default async function WeeklyTargetV3Page({searchParams}: {searchParams: Promise<{tema?:string;mode?:string}>}) {
  const {supabase,profile,teams}=await getMe();
  const sp=await searchParams;
  if (process.env.NODE_ENV === "production" && sp.mode === "fixture") notFound();
  const initialTheme=sp.tema==="gelap"?"dark":"light";
  if(sp.mode==="fixture"){
    return <WeeklyPreview key="fixture" {...fixtureData()} initialTheme={initialTheme} fixture />;
  }
  const members=profile.role==="member"?[profile]:(await visibleMembers(supabase,false)).filter(m=>profile.role==="super_admin"||m.id===profile.id||(!!profile.team_id&&m.team_id===profile.team_id));
  let q=supabase.from("projects").select(PROJECT_FIELDS).order("sort_order",{ascending:true});
  if(profile.role==="member") q=q.eq("user_id",profile.id);
  else if(profile.role==="leader") q=q.in("user_id",[...new Set([profile.id,...members.map(m=>m.id)])]);
  const {data,error}=await q.returns<Project[]>();
  cekError(error,"project");
  return <WeeklyPreview key={`live-${todoOperationalEnabled(process.env.NODE_ENV,sp.mode)}`} operational={todoOperationalEnabled(process.env.NODE_ENV,sp.mode)} me={profile} members={members} teams={teams} initial={data??[]} today={todayWib()} initialTheme={initialTheme}/>;
}

function fixtureData() {
  const names=["Dewi","Sulton","Zakki","Cindy","Mario","Alin","Reni","Amar"];
  const members:Profile[]=MEMBERS.map((m,i)=>({...m,nickname:names[i],full_name:names[i]+" (contoh)",avatar_url:null}));
  const me:Profile={...MEMBERS[0],id:"weekly-fixture-spv",nickname:"SPV",role:"super_admin",team_id:null,avatar_url:null};
  const today="2026-12-01";
  const samples=[
    {title:"Desain kalender Holiday",person:2,status:"berjalan",progress:70,deadline:"2026-12-01",kind:"campaign"},
    {title:"Mockup tumbler Holiday",person:2,status:"selesai",progress:100,deadline:"2026-12-03",kind:"campaign"},
    {title:"Video Ramadhan Award",person:1,status:"berjalan",progress:65,deadline:"2026-12-04",kind:"campaign"},
    {title:"Naskah konten TikTok",person:3,status:"berjalan",progress:40,deadline:"2026-12-03",kind:"ide"},
    {title:"Evaluasi performa konten",person:4,status:"belum_mulai",progress:0,deadline:"2026-12-04",kind:"lainnya"},
    {title:"Materi iklan Holiday",person:6,status:"belum_mulai",progress:0,deadline:"2026-12-03",kind:"iklan"},
    {title:"Desain materi kampanye",person:5,status:"selesai",progress:100,deadline:"2026-12-04",kind:"campaign"},
    {title:"Editing video promosi",person:7,status:"berjalan",progress:50,deadline:"2026-12-05",kind:"iklan"},
  ] as const;
  const initial:Project[]=samples.map((p,i)=>({id:`weekly-fixture-${i}`,user_id:members[p.person].id,team_id:members[p.person].team_id,title:p.title,status:p.status,progress:p.progress,kind:p.kind,deadline:p.deadline,started_at:null,completed_at:null,target_value:null,actual_value:null,target_unit:"",approval:"tidak_perlu",approved_by:null,approved_at:null,icon:"",content:[],source:"fixture",archived:false,sort_order:i,created_at:today,updated_at:today}));
  return {me,members,teams:TEAMS,initial,today};
}
