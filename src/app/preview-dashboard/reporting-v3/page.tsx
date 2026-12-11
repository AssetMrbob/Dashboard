import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getMe } from "@/lib/auth";
import { addDays, todayWib } from "@/lib/date";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { Card } from "@/components/ui/card";
import { reportingFixture } from "./fixtures";
import type { DailyReport, Profile, Todo } from "@/lib/types";
import { ReportingPreview } from "./preview";
import { loadCategoryOptions } from "@/lib/todo-categories";
import { isSmo, publicationFields, type PublicationContent } from "@/lib/smo-publication";
import "@/components/spv3/theme.css";

export const metadata: Metadata = { title: "Staff & Leader Reporting", robots: { index: false, follow: false } };

/** Semua data aktual dibaca dengan SELECT dalam scope user login; tidak ada RPC atau mutasi. */
export default async function ReportingV3Page({ searchParams }: { searchParams: Promise<{ tema?: string; mode?: string; role?: string }> }) {
  const { supabase, profile, team } = await getMe();
  const { tema, mode, role } = await searchParams;
  if (process.env.NODE_ENV === "production" && mode === "fixture") notFound();
  const initialTheme = tema === "gelap" ? "dark" : "light";
  if (mode === "fixture") {
    const fixtureRole = role === "staff" || role === "leader" ? role : profile.role === "leader" ? "leader" : "staff";
    return <ReportingPreview {...reportingFixture(fixtureRole)} initialTheme={initialTheme} />;
  }
  if (profile.role === "super_admin") redirect("/preview-dashboard/laporan-v3"+(tema==="gelap"?"?tema=gelap":""));
  const operational = todoOperationalEnabled(process.env.NODE_ENV, mode) && profile.fills_daily;
  const today = todayWib();
  const tomorrow = addDays(today, 1);
  const [todayRes, tomorrowRes, overdueRes, reportRes, picRes, historyRes] = await Promise.all([
    supabase.from("todos").select("*").eq("user_id", profile.id).eq("date", today).order("sort_order").returns<Todo[]>(),
    supabase.from("todos").select("*").eq("user_id", profile.id).eq("date", tomorrow).order("sort_order").returns<Todo[]>(),
    supabase.from("todos").select("*").eq("user_id", profile.id).lt("date", today).eq("done", false).order("date", { ascending: false }).limit(200).returns<Todo[]>(),
    supabase.from("daily_reports").select("*").eq("user_id", profile.id).eq("date", today).maybeSingle<DailyReport>(),
    profile.role !== "leader" || !profile.team_id
      ? Promise.resolve({ data: [] as Profile[], error: null })
      : supabase.from("profiles").select("id,nickname,full_name,team_id,role,active").eq("team_id", profile.team_id).eq("active", true).order("nickname").returns<Profile[]>(),
    supabase.from("daily_reports").select("*").eq("user_id",profile.id).lt("date",today).order("date",{ascending:false}).limit(15).returns<DailyReport[]>(),
  ]);
  const categories = (await loadCategoryOptions(supabase,profile.id,(todayRes.data??[]).map(t=>t.category).filter((x):x is string=>!!x))).filter(o=>!o.hidden).map(o=>o.value);
  const loadFailed = [todayRes, tomorrowRes, overdueRes, reportRes, picRes, historyRes].some((result) => result.error);
  if (loadFailed) return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/laporan" initialTheme={initialTheme}><div className="flex flex-col gap-5 py-1"><PageHeader title={profile.role === "leader" ? "Team Report" : "Daily Report"} /><Card className="p-5 text-[13px] text-[var(--s3-muted)]">Data laporan belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.</Card></div></AppShell>;
  const publicationOptionsRes=isSmo(profile,team?.slug)?await supabase.from("content_items").select(publicationFields).in("platform",["instagram","tiktok"]).gte("publish_at",`${today}T00:00:00+07:00`).lt("publish_at",`${tomorrow}T00:00:00+07:00`).order("publish_at").returns<PublicationContent[]>():{data:[],error:null};
  return <ReportingPreview publicationOptions={publicationOptionsRes.data??[]} publicationOptionsError={!!publicationOptionsRes.error} key={`${profile.id}-${today}-${operational}`} operational={operational} me={profile} teamSlug={team?.slug} today={today} tomorrow={tomorrow}
    todayTodos={todayRes.data ?? []} tomorrowTodos={tomorrowRes.data ?? []} overdueTodos={overdueRes.data ?? []}
    report={reportRes.data ?? null} history={historyRes.data ?? []} picOptions={picRes.data ?? []} categories={categories} initialTheme={initialTheme} />;
}
