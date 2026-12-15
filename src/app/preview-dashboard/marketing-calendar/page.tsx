import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { muatIklanApi } from "@/lib/integrasi/sumber";
import { pisahMarketing, ringkasIklan, type AdLabel } from "@/lib/integrasi/ads-api";
import { todayWib, addDays } from "@/lib/date";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { calendarPerformance, apiCalendarPerformance, monthRange, planFields, type Plan, type PlanProject, type PlatformResults, leadTrendFromSnapshots } from "@/lib/marketing-calendar";
import type { AdsSnapshot } from "@/lib/ads-creative";
import { CalendarWorkspace } from "./workspace";
import "@/components/spv3/theme.css";

export const metadata = { title: "Marketing Calendar" };
export default async function MarketingCalendar({ searchParams }: { searchParams: Promise<{ month?: string; tema?: string; mode?: string }> }) {
  const { supabase, profile, team, teams } = await getMe();
  const sp = await searchParams;
  const allowed = !profile.qa_only && (profile.role === "super_admin" || team?.slug === "marketing") && sp.mode !== "fixture";
  const marketing = teams.find(t=>t.slug==="marketing");
  const today = todayWib();
  const range = monthRange(sp.month,today);
  const canEdit = allowed && (profile.role === "super_admin" || profile.role === "leader") && todoOperationalEnabled(process.env.NODE_ENV,sp.mode);
  if (!allowed || !marketing) return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/marketing-calendar"><p className="s3-surface p-5">Marketing Calendar hanya tersedia untuk tim Marketing.</p></AppShell>;
  const cutoff = range.end < today ? range.end : today;
  const yesterday=addDays(today,-1);
  const apiEnd=range.end<yesterday?range.end:yesterday;
  const hasApiDays=range.start<=apiEnd;
  const [plans, projects, snapshots, google, tiktok, labels, history] = await Promise.all([
    supabase.from("marketing_calendar_plans").select(planFields).gte("planned_date",range.start).lt("planned_date",range.next).order("planned_date").order("id").returns<Plan[]>(),
    supabase.from("projects").select("id,title,progress,status,target_value,actual_value,target_unit").eq("team_id",marketing.id).eq("archived",false).order("title").returns<PlanProject[]>(),
    range.start>today ? Promise.resolve({data:null,error:null}) : supabase.from("ads_creative_snapshots").select("id,period_start,period_end,row_count,imported_at,rows").eq("period_start",range.start).lte("period_end",cutoff).gte("period_end",range.start).order("period_end",{ascending:false}).order("imported_at",{ascending:false}).limit(1).maybeSingle<AdsSnapshot>(),
    hasApiDays ? muatIklanApi("google",range.start,apiEnd) : Promise.resolve(null),
    hasApiDays ? muatIklanApi("tiktok",range.start,apiEnd) : Promise.resolve(null),
    hasApiDays ? supabase.from("ads_api_labels").select("*").limit(10000).returns<AdLabel[]>() : Promise.resolve({data:[],error:null}),
    range.start>today ? Promise.resolve({data:[],error:null}) : supabase.from("ads_creative_snapshots").select("id,period_start,period_end,row_count,imported_at,rows").eq("period_start",range.start).lte("period_end",cutoff).gte("period_end",range.start).order("period_end",{ascending:false}).order("imported_at",{ascending:false}).limit(12).returns<AdsSnapshot[]>(),
  ]);
  const sources:PlatformResults={
    meta:{data:calendarPerformance(snapshots.data??null),status:snapshots.error?"error":snapshots.data?"ready":range.start>today?"future":"missing"},
    google:{data:google?.ok&&!labels.error?apiCalendarPerformance("google",pisahMarketing(ringkasIklan(google.data,labels.data??[])).tampil,range.start,apiEnd):null,status:!hasApiDays?"future":google?.ok&&!labels.error?"ready":"error"},
    tiktok:{data:tiktok?.ok?apiCalendarPerformance("tiktok",pisahMarketing(ringkasIklan(tiktok.data,labels.data??[])).tampil,range.start,apiEnd):null,status:!hasApiDays?"future":tiktok?.ok?"ready":"error"},
  };
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/marketing-calendar" initialTheme={sp.tema==="gelap"?"dark":"light"}>
    <CalendarWorkspace key={range.month} month={range.month} today={today} plans={plans.data??[]} projects={projects.data??[]} sources={sources} leadTrend={history.error?[]:leadTrendFromSnapshots(history.data??[],range.start,cutoff)} canEdit={canEdit&&!plans.error} planError={!!plans.error} projectError={!!projects.error} />
  </AppShell>;
}
