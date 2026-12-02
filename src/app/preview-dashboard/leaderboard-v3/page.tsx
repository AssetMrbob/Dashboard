import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { susunPeringkat } from "@/lib/leaderboard";
import { effectiveFollowerTarget, isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { formatDate } from "@/lib/date";
import type { KpiIndicator, KpiRealisasi, Period } from "@/lib/types";
import { AppShell } from "@/components/spv3/app-shell";
import { LeaderboardPreview, type RankingMember } from "./preview";
import "@/components/spv3/theme.css";

export const metadata={title:"Leaderboard — Preview",robots:{index:false,follow:false}};

/** Read-only; uses the existing validated-score ranking engine and authenticated RLS. */
export default async function LeaderboardPage({searchParams}:{searchParams:Promise<{p?:string;tim?:string;tema?:string}>}){
  const {supabase,profile,teams,team}=await getMe();
  const sp=await searchParams;
  const periodsRes=await supabase.from("periods").select("*").order("start_date",{ascending:false}).returns<Period[]>();
  cekError(periodsRes.error,"periode leaderboard");
  const periods=periodsRes.data??[];
  const period=periods.find(p=>p.id===sp.p)??periods.find(p=>p.status==="berjalan")??periods[0];
  const allowed=profile.role==="member"?[profile]:(await visibleMembers(supabase,false)).filter(m=>profile.role==="super_admin"||m.id===profile.id||(Boolean(profile.team_id)&&m.team_id===profile.team_id));
  const options=profile.role==="super_admin"?teams.filter(t=>allowed.some(m=>m.team_id===t.id)).map(t=>({id:t.id,name:t.name})):[];
  const selectedTeam=options.find(t=>t.id===sp.tim)?.id??"all";
  const members=allowed.filter(m=>selectedTeam==="all"||m.team_id===selectedTeam);
  const memberIds=members.map(m=>m.id);
  const indRes=period&&memberIds.length?await supabase.from("kpi_indicators").select("*").eq("period_id",period.id).in("user_id",memberIds).returns<KpiIndicator[]>():{data:[],error:null};
  cekError(indRes.error,"indikator leaderboard");
  const stored=indRes.data??[];
  const baseline=stored.some(isFollowerTarget)?await loadFollowerBaseline(supabase,period):null;
  const indicators=stored.map(i=>effectiveFollowerTarget(i,baseline));
  const ids=indicators.map(i=>i.id);
  const realRes=ids.length?await supabase.from("kpi_realisasi").select("*").in("indicator_id",ids).in("user_id",memberIds).returns<KpiRealisasi[]>():{data:[],error:null};
  cekError(realRes.error,"realisasi leaderboard");
  const real=new Map((realRes.data??[]).map(r=>[r.indicator_id,r]));
  const ranks=susunPeringkat(members.map(m=>({
    id:m.id,nama:m.nickname,tim:teams.find(t=>t.id===m.team_id)?.name??"Tanpa tim",
    indikator:indicators.filter(i=>i.user_id===m.id).map(i=>{
      const r=real.get(i.id);
      return {weight:Number(i.weight),target:Number(i.target),direction:i.direction,realisasi:r?Number(r.nilai):null,valid:r?.status==="valid"};
    }),
  })));
  const rows:RankingMember[]=ranks.map(r=>({...r,avatar:members.find(m=>m.id===r.id)?.avatar_url??null,self:r.id===profile.id}));
  const label=(p:Period)=>formatDate(p.start_date)+" – "+formatDate(p.end_date,{day:"numeric",month:"short",year:"numeric"})+(p.status==="berjalan"?" · Berjalan":p.status==="arsip"?" · Arsip":"");
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/leaderboard" initialTheme={sp.tema==="gelap"?"dark":"light"}>
    <LeaderboardPreview rows={rows} personal={profile.role==="member"} scopeLabel={profile.role==="member"?"Skor pribadi":profile.role==="leader"?(team?.name??"Tim sendiri"):"KPI tervalidasi"} periodId={period?.id} periods={periods.map(p=>({id:p.id,label:label(p)}))} selectedTeam={selectedTeam} teams={options}/>
  </AppShell>;
}
