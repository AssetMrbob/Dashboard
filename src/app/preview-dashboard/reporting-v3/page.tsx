import type { Metadata } from "next";
import { getMe } from "@/lib/auth";
import { addDays, todayWib } from "@/lib/date";
import { cekError } from "@/lib/query-error";
import type { DailyReport, Profile, Todo } from "@/lib/types";
import { ReportingPreview } from "./preview";
import "@/components/spv3/theme.css";

export const metadata: Metadata = { title: "Staff & Leader Reporting — Preview", robots: { index: false, follow: false } };

/** Semua data aktual dibaca dengan SELECT dalam scope user login; tidak ada RPC atau mutasi. */
export default async function ReportingV3Page({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { supabase, profile, team } = await getMe();
  const { tema } = await searchParams;
  const today = todayWib();
  const tomorrow = addDays(today, 1);
  const [todayRes, tomorrowRes, overdueRes, reportRes, picRes] = await Promise.all([
    supabase.from("todos").select("*").eq("user_id", profile.id).eq("date", today).order("sort_order").returns<Todo[]>(),
    supabase.from("todos").select("*").eq("user_id", profile.id).eq("date", tomorrow).order("sort_order").returns<Todo[]>(),
    supabase.from("todos").select("*").eq("user_id", profile.id).lt("date", today).eq("done", false).order("date", { ascending: false }).limit(200).returns<Todo[]>(),
    supabase.from("daily_reports").select("*").eq("user_id", profile.id).eq("date", today).maybeSingle<DailyReport>(),
    profile.role !== "leader" || !profile.team_id
      ? Promise.resolve({ data: [] as Profile[], error: null })
      : supabase.from("profiles").select("id,nickname,full_name,team_id,role,active").eq("team_id", profile.team_id).eq("active", true).order("nickname").returns<Profile[]>(),
  ]);
  for (const [result, label] of [[todayRes, "to-do hari ini"], [tomorrowRes, "to-do besok"], [overdueRes, "carry-over"], [reportRes, "laporan hari ini"], [picRes, "PIC tim"]] as const) cekError(result.error, label);
  return <ReportingPreview me={profile} teamSlug={team?.slug} today={today} tomorrow={tomorrow}
    todayTodos={todayRes.data ?? []} tomorrowTodos={tomorrowRes.data ?? []} overdueTodos={overdueRes.data ?? []}
    report={reportRes.data ?? null} picOptions={picRes.data ?? []} initialTheme={tema === "gelap" ? "dark" : "light"} />;
}
