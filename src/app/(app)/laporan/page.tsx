import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import type { DailyReport, Todo } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { ReportForm } from "./report-form";
import { RekapLaporanAdmin } from "./rekap-admin";

export const metadata = { title: "Laporan Harian" };

export default async function LaporanPage() {
  const { supabase, profile, team, teams } = await getMe();
  // Super admin: rekap hanya-lihat semua anggota. Peran lain yang tidak wajib lapor: kembali ke dashboard.
  if (!profile.fills_daily) {
    if (profile.role === "super_admin") return <RekapLaporanAdmin supabase={supabase} teams={teams} />;
    redirect("/");
  }
  const today = todayWib();
  const carry = await supabase.rpc("carry_over_todos", { p_user: profile.id });
  cekError(carry.error, "pemindahan to-do kemarin");

  const [todosRes, reportsRes] = await Promise.all([
    supabase.from("todos").select("*").eq("user_id", profile.id).eq("date", today)
      .order("done", { ascending: false }).order("sort_order").returns<Todo[]>(),
    supabase.from("daily_reports").select("*").eq("user_id", profile.id)
      .order("date", { ascending: false }).limit(15).returns<DailyReport[]>(),
  ]);

  cekError(todosRes.error, "to-do hari ini");
  cekError(reportsRes.error, "riwayat laporan");
  const todos = todosRes.data, reports = reportsRes.data;
  const todayReport = reports?.find((r) => r.date === today) ?? null;
  // Checklist khusus: Desain Grafis tim Marketing (KPI "Referensi desain harian ke leader").
  const showDesignRef = team?.slug === "marketing" && /desain/i.test(profile.job_title);

  return (
    <ReportForm
      key={today}
      me={profile}
      today={today}
      todos={todos ?? []}
      todayReport={todayReport}
      history={(reports ?? []).filter((r) => r.date !== today)}
      showDesignRef={showDesignRef}
    />
  );
}
