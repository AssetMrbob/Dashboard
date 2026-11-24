import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import type { KpiIndicator, KpiRealisasi, Period } from "@/lib/types";
import { cekError } from "@/lib/query-error";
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

  // Validasi: leader hanya untuk anggota timnya (bukan dirinya); Bayu untuk semua.
  const bisaValidasi =
    profile.role === "super_admin" ||
    (profile.role === "leader" && user.id !== profile.id && !!user.team_id && user.team_id === profile.team_id);

  return (
    <Scorecard
      key={`${user.id}-${period?.id}`}
      me={profile} members={members} teams={teams} user={user}
      periods={periods ?? []} period={period ?? null}
      indicators={indicators ?? []} realisasi={realisasi ?? []}
      bisaValidasi={bisaValidasi}
    />
  );
}
