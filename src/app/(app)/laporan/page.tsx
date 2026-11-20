import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import type { DailyReport, Todo } from "@/lib/types";
import { ReportForm } from "./report-form";

export default async function LaporanPage() {
  const { supabase, profile, team } = await getMe();
  if (!profile.fills_daily) redirect("/");
  const today = todayWib();
  await supabase.rpc("carry_over_todos", { p_user: profile.id });

  const [{ data: todos }, { data: reports }] = await Promise.all([
    supabase.from("todos").select("*").eq("user_id", profile.id).eq("date", today)
      .order("done", { ascending: false }).order("sort_order").returns<Todo[]>(),
    supabase.from("daily_reports").select("*").eq("user_id", profile.id)
      .order("date", { ascending: false }).limit(15).returns<DailyReport[]>(),
  ]);

  const todayReport = reports?.find((r) => r.date === today) ?? null;
  // Checklist khusus: Desain Grafis tim Marketing (KPI "Referensi desain harian ke leader").
  const showDesignRef = team?.slug === "marketing" && /desain/i.test(profile.job_title);

  return (
    <ReportForm
      me={profile}
      today={today}
      todos={todos ?? []}
      todayReport={todayReport}
      history={(reports ?? []).filter((r) => r.date !== today)}
      showDesignRef={showDesignRef}
    />
  );
}
