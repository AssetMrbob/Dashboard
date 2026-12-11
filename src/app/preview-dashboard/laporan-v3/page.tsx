import type { Metadata } from "next";
import { loadAbsences } from "@/lib/absences";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { addDays, isWeekend, nowWib, REPORT_DEADLINE_MIN, todayWib } from "@/lib/date";
import { cekError } from "@/lib/query-error";
import type { DailyReport, Todo } from "@/lib/types";
import { LaporanPreview } from "./preview";
import { loadPublicationStates } from "@/lib/smo-publication";
import "@/components/spv3/theme.css";

export const metadata: Metadata = {
  title: "Team Report",
  robots: { index: false, follow: false },
};

/** Sesi resmi dan SELECT saja. Tidak memanggil carry_over_todos atau fungsi simpan laporan. */
export default async function LaporanV3Page({
  searchParams,
}: {
  searchParams: Promise<{ tema?: string }>;
}) {
  const { supabase, profile, team, teams } = await getMe();
  const { tema } = await searchParams;
  const today = todayWib();
  const from = addDays(today, -13);
  const visible = await visibleMembers(supabase);
  const members = profile.role === "super_admin"
    ? visible
    : profile.role === "leader"
      ? visible.filter((member) => Boolean(profile.team_id) && member.team_id === profile.team_id)
      : visible.filter((member) => member.id === profile.id);
  const ids = members.map((member) => member.id);
  const reportsRes = ids.length
    ? await supabase.from("daily_reports").select("*").in("user_id", ids)
        .gte("date", from).lte("date", today)
        .order("date", { ascending: false }).returns<DailyReport[]>()
    : { data: [] as DailyReport[], error: null };
  cekError(reportsRes.error, "laporan pratinjau");
  const reports = reportsRes.data ?? [];
  const publicationStates=await loadPublicationStates(supabase,reports.flatMap(r=>(Array.isArray(r.todo_summary)?r.todo_summary:[]).flatMap(t=>t.publication_content_id?[t.publication_content_id]:[])));
  const ownTodosRes = profile.fills_daily
    ? await supabase.from("todos").select("*").eq("user_id", profile.id).eq("date", today)
        .order("done", { ascending: false }).order("sort_order").returns<Todo[]>()
    : { data: [] as Todo[], error: null };
  cekError(ownTodosRes.error, "to-do laporan pratinjau");
  const absences = await loadAbsences(supabase, ids, from, today);
  const dates: string[] = [];
  for (let day = from; day <= today; day = addDays(day, 1)) if (!isWeekend(day)) dates.push(day);

  return (
    <LaporanPreview
      me={profile}
      teamSlug={team?.slug}
      teams={teams}
      members={members}
      reports={reports}
      publicationStates={publicationStates}
      absences={absences}
      todos={ownTodosRes.data ?? []}
      isPastDeadline={nowWib().minutes >= REPORT_DEADLINE_MIN}
      dates={dates}
      today={today}
      showDesignRef={team?.slug === "marketing" && /desain/i.test(profile.job_title)}
      initialTheme={tema === "gelap" ? "dark" : "light"}
    />
  );
}
