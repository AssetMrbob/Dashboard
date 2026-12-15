import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { todayWib } from "@/lib/date";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { calendarPerformance, monthRange, planFields, type Plan, type PlanProject } from "@/lib/marketing-calendar";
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
  const [plans, projects, snapshots] = await Promise.all([
    supabase.from("marketing_calendar_plans").select(planFields).gte("planned_date",range.start).lt("planned_date",range.next).order("planned_date").order("id").returns<Plan[]>(),
    supabase.from("projects").select("id,title,progress,status,target_value,actual_value,target_unit").eq("team_id",marketing.id).eq("archived",false).order("title").returns<PlanProject[]>(),
    range.start>today ? Promise.resolve({data:null,error:null}) : supabase.from("ads_creative_snapshots").select("id,period_start,period_end,row_count,imported_at,rows").eq("period_start",range.start).lte("period_end",cutoff).gte("period_end",range.start).order("period_end",{ascending:false}).order("imported_at",{ascending:false}).limit(1).maybeSingle<AdsSnapshot>(),
  ]);
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/marketing-calendar" initialTheme={sp.tema==="gelap"?"dark":"light"}>
    <CalendarWorkspace key={range.month} month={range.month} today={today} plans={plans.data??[]} projects={projects.data??[]} performance={calendarPerformance(snapshots.data??null)} canEdit={canEdit&&!plans.error} planError={!!plans.error} projectError={!!projects.error} adsError={!!snapshots.error} />
  </AppShell>;
}
