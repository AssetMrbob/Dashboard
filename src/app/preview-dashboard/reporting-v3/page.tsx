import type { Metadata } from "next";
import { getMe } from "@/lib/auth";
import { addDays, todayWib } from "@/lib/date";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { reportingFixture } from "./fixtures";
import type { DailyReport, Profile, Todo } from "@/lib/types";
import { ReportingPreview } from "./preview";
import "@/components/spv3/theme.css";

export const metadata: Metadata = { title: "Staff & Leader Reporting — Preview", robots: { index: false, follow: false } };

/** Semua data aktual dibaca dengan SELECT dalam scope user login; tidak ada RPC atau mutasi. */
export default async function ReportingV3Page({ searchParams }: { searchParams: Promise<{ tema?: string; mode?: string; role?: string }> }) {
  const { supabase, profile, team } = await getMe();
  const { tema, mode, role } = await searchParams;
  const initialTheme = tema === "gelap" ? "dark" : "light";
  if (mode === "fixture") {
    const fixtureRole = role === "staff" || role === "leader" ? role : profile.role === "leader" ? "leader" : "staff";
    return <ReportingPreview {...reportingFixture(fixtureRole)} initialTheme={initialTheme} />;
  }
  if (profile.role === "super_admin") {
    return <AppShell role={profile.role} activeHref="/laporan" initialTheme={initialTheme}><div className="flex flex-col gap-5 py-1"><PageHeader title="Reporting Preview" indicator={<PreviewIndicator>PREVIEW</PreviewIndicator>} /><Card className="space-y-4 p-5"><p className="text-[13px] text-[var(--s3-muted)]">Pilih simulasi Staff atau Leader. Data pribadi anggota tidak dibuka melalui akun SPV.</p><div className="flex flex-wrap gap-2"><Button asChild><Link href="/preview-dashboard/reporting-v3?mode=fixture&role=staff">Preview Staff</Link></Button><Button asChild variant="secondary"><Link href="/preview-dashboard/reporting-v3?mode=fixture&role=leader">Preview Leader</Link></Button></div></Card></div></AppShell>;
  }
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
  const loadFailed = [todayRes, tomorrowRes, overdueRes, reportRes, picRes, historyRes].some((result) => result.error);
  if (loadFailed) return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/laporan" initialTheme={initialTheme}><div className="flex flex-col gap-5 py-1"><PageHeader title={profile.role === "leader" ? "Team Report" : "Daily Report"} /><Card className="p-5 text-[13px] text-[var(--s3-muted)]">Data laporan belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.</Card></div></AppShell>;
  return <ReportingPreview key={`${profile.id}-${today}-${operational}`} operational={operational} me={profile} teamSlug={team?.slug} today={today} tomorrow={tomorrow}
    todayTodos={todayRes.data ?? []} tomorrowTodos={tomorrowRes.data ?? []} overdueTodos={overdueRes.data ?? []}
    report={reportRes.data ?? null} history={historyRes.data ?? []} picOptions={picRes.data ?? []} initialTheme={initialTheme} />;
}
