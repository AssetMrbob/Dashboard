import { absenceOn, loadAbsences } from "@/lib/absences";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { previewRoleHome } from "@/lib/preview-navigation";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { canManageAccounts,accountFingerprint } from "@/lib/account-operational";
import { cekError } from "@/lib/query-error";
import { loadDashboard } from "@/lib/dashboard";
import { susunPeringkat } from "@/lib/leaderboard";
import { effectiveFollowerTarget, isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { formatDate, nowWib, REPORT_DEADLINE_MIN, todayWib } from "@/lib/date";
import type { KpiIndicator, KpiRealisasi, Profile } from "@/lib/types";
import { AppShell } from "@/components/spv3/app-shell";
import { MembersPreview, type DirectoryMember } from "./preview";
import "@/components/spv3/theme.css";

export const metadata = {title:"Anggota",robots:{index:false,follow:false}};

/** Read-only directory. Existing session, RLS, score formula and dashboard aggregates. */
export default async function MembersPage({searchParams}:{searchParams:Promise<{tema?:string;mode?:string}>}){
  const {supabase,profile,teams,team}=await getMe();
  if(profile.role==="member")redirect(previewRoleHome(profile.role));
  const {tema,mode}=await searchParams;
  const operational=canManageAccounts(todoOperationalEnabled(process.env.NODE_ENV,mode),profile.role);
  const admin=profile.role==="super_admin";
  let query=supabase.from("profiles").select("*").eq("qa_only",false).order("active",{ascending:false}).order("nickname");
  if(!admin)query=profile.team_id?query.eq("team_id",profile.team_id):query.eq("id",profile.id);
  const membersRes=await query.returns<Profile[]>();
  cekError(membersRes.error,"anggota preview");
  const profiles=(membersRes.data??[]).filter(m=>admin||m.id===profile.id||Boolean(profile.team_id)&&m.team_id===profile.team_id);
  const active=profiles.filter(m=>m.active&&m.role!=="super_admin");
  const dashboard=active.length?await loadDashboard(supabase,active,teams):null;
  const period=dashboard?.period??null;
  const ids=active.map(m=>m.id);
  const indRes=period&&ids.length?await supabase.from("kpi_indicators").select("*").eq("period_id",period.id).in("user_id",ids).returns<KpiIndicator[]>():{data:[],error:null};
  cekError(indRes.error,"indikator anggota preview");
  const stored=indRes.data??[];
  const baseline=stored.some(isFollowerTarget)?await loadFollowerBaseline(supabase,period):null;
  const indicators=stored.map(i=>effectiveFollowerTarget(i,baseline));
  const indicatorIds=indicators.map(i=>i.id);
  const realRes=indicatorIds.length?await supabase.from("kpi_realisasi").select("*").in("indicator_id",indicatorIds).in("user_id",ids).returns<KpiRealisasi[]>():{data:[],error:null};
  cekError(realRes.error,"realisasi anggota preview");
  const real=new Map((realRes.data??[]).map(r=>[r.indicator_id,r]));
  const scores=susunPeringkat(active.map(m=>({id:m.id,nama:m.nickname,tim:teams.find(t=>t.id===m.team_id)?.name??"",indikator:indicators.filter(i=>i.user_id===m.id).map(i=>{
    const r=real.get(i.id);
    return {weight:Number(i.weight),target:Number(i.target),direction:i.direction,realisasi:r?Number(r.nilai):null,valid:r?.status==="valid"};
  })})));
  // Count actual waiting outputs, not outputs minus approved (some do not require approval).
  const pendingRes=period&&ids.length?await supabase.from("todos").select("user_id",{count:"exact"}).in("user_id",ids).gte("date",period.start_date).lte("date",period.end_date).eq("done",true).eq("approval","menunggu").not("output_type","is",null).limit(5000):null;
  const pendingComplete=Boolean(pendingRes&&!pendingRes.error&&pendingRes.count!==null&&pendingRes.count===pendingRes.data?.length);
  const pending=new Map<string,number>();
  if(pendingComplete)for(const row of pendingRes?.data??[])pending.set(row.user_id,(pending.get(row.user_id)??0)+1);
  const hariIni=todayWib();
  const absences=await loadAbsences(supabase,profiles.map(p=>p.id),hariIni,hariIni);
  const members:DirectoryMember[]=profiles.map(m=>{
    const stat=dashboard?.stats.find(s=>s.id===m.id);
    const score=scores.find(s=>s.id===m.id);
    return {id:m.id,name:m.nickname,fullName:m.full_name,job:m.job_title,role:m.role,teamId:m.team_id,teamName:teams.find(t=>t.id===m.team_id)?.name??"Tanpa tim",avatar:m.avatar_url,active:m.active,fillsDaily:m.fills_daily,isSelf:m.id===profile.id,
      email:admin?m.email:undefined,version:operational?accountFingerprint(m):undefined,score:score?.skor??null,validated:score?.valid??0,indicatorCount:score?.total??0,
      stat:stat??null,absentToday:absenceOn(absences,m.id,hariIni)?.kind??null,pending:pendingComplete&&m.active&&m.role!=="super_admin"?(pending.get(m.id)??0):null};
  });
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/anggota" initialTheme={tema==="gelap"?"dark":"light"}><MembersPreview members={members} isAdmin={admin} operational={operational} teams={operational?teams:[]} periodLabel={period?formatDate(period.start_date)+" – "+formatDate(period.end_date,{day:"numeric",month:"short",year:"numeric"}):null} periodId={period?.id} workday={Boolean(dashboard?.workdays.includes(dashboard.today))} pastDeadline={nowWib().minutes>=REPORT_DEADLINE_MIN}/></AppShell>;
}
