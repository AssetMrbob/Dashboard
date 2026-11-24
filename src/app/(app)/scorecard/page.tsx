import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "@fontsource/poppins/900.css";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import type { KpiIndicator, KpiRealisasi, Period } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { usulanOtomatis, type Usulan } from "@/lib/kpi-otomatis";
import { Scorecard } from "./scorecard";

export const metadata = { title: "KPI Scorecard" };

export default async function ScorecardPage({ searchParams }: { searchParams: Promise<{ u?: string; p?: string }> }) {
  const { supabase, profile, teams } = await getMe();
  const sp = await searchParams;

  const members = profile.role === "member" ? [profile] : await visibleMembers(supabase, false);
  const { data: periods, error: periodsError } = await supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>();
  cekError(periodsError, "periode");
  const period = periods?.find((p) => p.id === sp.p) ?? periods?.find((p) => p.status === "berjalan") ?? periods?.[0];
  const defaultUser = profile.role === "super_admin" ? members.find((m) => m.id !== profile.id) ?? profile : profile;
  const user = members.find((m) => m.id === sp.u) ?? defaultUser;

  const { data: indicators, error } = period
    ? await supabase.from("kpi_indicators").select("*").eq("user_id", user.id).eq("period_id", period.id)
        .order("sort_order").returns<KpiIndicator[]>()
    : { data: [] as KpiIndicator[], error: null };
  cekError(error, "target KPI");

  const ids = (indicators ?? []).map((i) => i.id);
  const { data: realisasi, error: rErr } = ids.length
    ? await supabase.from("kpi_realisasi").select("*").in("indicator_id", ids).returns<KpiRealisasi[]>()
    : { data: [] as KpiRealisasi[], error: null };
  cekError(rErr, "realisasi KPI");

  // Angka usulan otomatis dari To-do, Project, dan Laporan Harian (hanya bila aturannya jelas).
  const usulan: Record<string, Usulan> = {};
  if (period && (indicators ?? []).some((i) => i.source === "otomatis" || i.source === "semi_otomatis")) {
    const [t, pr, lp, ot] = await Promise.all([
      supabase.from("todos").select("done,done_at,deadline,date,output_type,category,is_idea,approval")
        .eq("user_id", user.id)
        .or(`and(date.gte.${period.start_date},date.lte.${period.end_date}),and(done_at.gte.${period.start_date}T00:00:00+07:00,done_at.lte.${period.end_date}T23:59:59+07:00)`)
        .limit(5000),
      supabase.from("projects").select("status,deadline,completed_at,archived").eq("user_id", user.id).limit(2000),
      supabase.from("daily_reports").select("date").eq("user_id", user.id).gte("date", period.start_date).lte("date", period.end_date),
      user.team_id ? supabase.from("output_types").select("name").eq("team_id", user.team_id) : Promise.resolve({ data: [], error: null }),
    ]);
    cekError(t.error, "to-do"); cekError(pr.error, "project"); cekError(lp.error, "laporan"); cekError(ot.error, "jenis output");
    const data = {
      start: period.start_date, end: period.end_date,
      todos: t.data ?? [], projects: pr.data ?? [],
      laporanTanggal: (lp.data ?? []).map((x: { date: string }) => x.date),
      outputTypes: (ot.data ?? []).map((x: { name: string }) => x.name),
    };
    for (const i of indicators ?? []) {
      const u = usulanOtomatis(i, data);
      if (u) usulan[i.id] = u;
    }
  }

  // Validasi: leader hanya untuk anggota timnya (bukan dirinya); Bayu untuk semua.
  const bisaValidasi =
    profile.role === "super_admin" ||
    (profile.role === "leader" && user.id !== profile.id && !!user.team_id && user.team_id === profile.team_id);

  return (
    <Scorecard
      key={`${user.id}-${period?.id}`}
      me={profile} members={members} teams={teams} user={user}
      periods={periods ?? []} period={period ?? null}
      indicators={indicators ?? []} realisasi={realisasi ?? []} usulan={usulan}
      bisaValidasi={bisaValidasi}
    />
  );
}
