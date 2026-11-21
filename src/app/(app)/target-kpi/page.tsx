import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import type { KpiIndicator, Period } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { KpiTargets } from "./kpi-targets";

export const metadata = { title: "Target KPI" };

export default async function TargetKpiPage({ searchParams }: { searchParams: Promise<{ u?: string; p?: string }> }) {
  const { supabase, profile, teams } = await getMe();
  const sp = await searchParams;

  const members = profile.role === "member" ? [profile] : await visibleMembers(supabase, false);
  const { data: periods, error: periodsError } = await supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>();
  cekError(periodsError, "periode");
  const current = periods?.find((p) => p.status === "berjalan") ?? periods?.[0];
  const period = periods?.find((p) => p.id === sp.p) ?? current;
  const defaultUser = profile.role === "super_admin" ? members.find((m) => m.id !== profile.id) ?? profile : profile;
  const user = members.find((m) => m.id === sp.u) ?? defaultUser;

  const { data: indicators, error } = period
    ? await supabase.from("kpi_indicators").select("*").eq("user_id", user.id).eq("period_id", period.id)
        .order("sort_order").returns<KpiIndicator[]>()
    : { data: [] as KpiIndicator[], error: null };
  cekError(error, "target KPI");

  // Sama dengan public.can_edit_kpi: Bayu (super_admin) semua orang; leader hanya
  // anggota ber-role member di timnya (target leader sendiri diatur Bayu).
  const canEdit =
    profile.role === "super_admin" ||
    (profile.role === "leader" && user.role === "member" && !!user.team_id && user.team_id === profile.team_id);

  return (
    <KpiTargets
      key={`${user.id}-${period?.id}`}
      me={profile}
      members={members}
      teams={teams}
      user={user}
      periods={periods ?? []}
      period={period ?? null}
      initial={indicators ?? []}
      canEdit={canEdit}
    />
  );
}
