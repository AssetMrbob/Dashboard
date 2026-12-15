import { redirect } from "next/navigation";
import { previewRoleHome } from "@/lib/preview-navigation";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { refreshVisibleValidations,loadStaleIds } from "@/lib/kpi-stale-server";
import { cekError } from "@/lib/query-error";
import { susunPeringkat } from "@/lib/leaderboard";
import { loadEffectiveWeights,applyEffectiveWeights } from "@/lib/kpi-effective-weights";
import { effectiveFollowerTarget, isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { formatDate } from "@/lib/date";
import type { KpiIndicator, Period } from "@/lib/types";
import { AppShell } from "@/components/spv3/app-shell";
import { LeaderboardPreview, type RankingMember } from "./preview";
import "@/components/spv3/theme.css";

export const metadata={title:"Leaderboard",robots:{index:false,follow:false}};

/** Read-only; uses the existing validated-score ranking engine and authenticated RLS. */
export default async function LeaderboardPage({searchParams}:{searchParams:Promise<{p?:string;tim?:string;tema?:string}>}){
  const {supabase,profile,teams,team}=await getMe();
  const permission=await supabase.rpc("can_view_leaderboard");
  // The staged database function is required before activating the new controls. Preserve legacy behaviour only when it is absent.
  if(profile.role!=="super_admin"&&((!permission.error&&permission.data!==true)||(permission.error&&permission.error.code!=="PGRST202")))redirect(previewRoleHome(profile.role));
  const sp=await searchParams;
  const periodsRes=await supabase.from("periods").select("*").order("start_date",{ascending:false}).returns<Period[]>();
  cekError(periodsRes.error,"periode leaderboard");
  const periods=periodsRes.data??[];
  const period=periods.find(p=>p.id===sp.p)??periods.find(p=>p.status==="berjalan")??periods[0];
  // Semua role melihat peringkat yang sama (seperti SPV). Data dari RPC leaderboard_data karena RLS KPI
  // membatasi staff ke data sendiri; RPC hanya mengembalikan angka yang dibutuhkan untuk skor.
  type LbRow={user_id:string;nickname:string;avatar_url:string|null;team_id:string|null;indicator_id:string|null;name:string|null;unit:string|null;direction:string|null;weight:number|null;target:number|null;nilai:number|null;valid:boolean};
  const lbRes=period?await supabase.rpc("leaderboard_data",{p_period:period.id}):{data:[],error:null};
  cekError(lbRes.error,"data leaderboard");
  const lb=(lbRes.data??[]) as LbRow[];
  if(period&&period.status==="berjalan"&&lb.some(r=>r.valid)){
    const people=(await visibleMembers(supabase,false)).filter(p=>profile.role==="super_admin"||p.id===profile.id||(profile.role==="leader"&&p.team_id===profile.team_id));
    await refreshVisibleValidations(supabase,period,people,new Set(lb.filter(r=>r.valid&&r.indicator_id).map(r=>r.indicator_id!)));
  }
  const staleIds=await loadStaleIds(supabase,period?.id);
  const allMembers=[...new Map(lb.map(r=>[r.user_id,{id:r.user_id,nickname:r.nickname,avatar_url:r.avatar_url,team_id:r.team_id}])).values()];
  const options=teams.filter(t=>allMembers.some(m=>m.team_id===t.id)).map(t=>({id:t.id,name:t.name}));
  const selectedTeam=options.find(t=>t.id===sp.tim)?.id??"all";
  const members=allMembers.filter(m=>selectedTeam==="all"||m.team_id===selectedTeam);
  const stored=lb.filter(r=>r.indicator_id).map(r=>({id:r.indicator_id!,user_id:r.user_id,name:r.name??"",unit:r.unit??"",direction:r.direction,weight:Number(r.weight),target:Number(r.target),nilai:r.nilai,valid:r.valid&&!staleIds.has(r.indicator_id!)}) as unknown as KpiIndicator&{nilai:number|null;valid:boolean});
  const baseline=stored.some(isFollowerTarget)?await loadFollowerBaseline(supabase,period):null;
  const indicators=applyEffectiveWeights(stored.map(i=>effectiveFollowerTarget(i,baseline)),await loadEffectiveWeights(supabase,period?.id));
  const ranks=susunPeringkat(members.map(m=>({
    id:m.id,nama:m.nickname,tim:teams.find(t=>t.id===m.team_id)?.name??"Tanpa tim",
    indikator:indicators.filter(i=>i.user_id===m.id).map(i=>({weight:Number(i.weight),target:Number(i.target),direction:i.direction,realisasi:i.nilai==null?null:Number(i.nilai),valid:i.valid})),
  })));
  const rows:RankingMember[]=ranks.map(r=>({...r,avatar:members.find(m=>m.id===r.id)?.avatar_url??null,self:r.id===profile.id,linkable:profile.role==="super_admin"||r.id===profile.id||(profile.role==="leader"&&Boolean(profile.team_id)&&members.find(m=>m.id===r.id)?.team_id===profile.team_id)}));
  const label=(p:Period)=>formatDate(p.start_date)+" – "+formatDate(p.end_date,{day:"numeric",month:"short",year:"numeric"})+(p.status==="berjalan"?" · Berjalan":p.status==="arsip"?" · Arsip":"");
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/leaderboard" initialTheme={sp.tema==="gelap"?"dark":"light"}>
    <LeaderboardPreview rows={rows} personal={false} scopeLabel="KPI tervalidasi" periodId={period?.id} periods={periods.map(p=>({id:p.id,label:label(p)}))} selectedTeam={selectedTeam} teams={options}/>
  </AppShell>;
}
