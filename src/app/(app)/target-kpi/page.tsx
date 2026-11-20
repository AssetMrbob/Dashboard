import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import type { KpiIndicator, Period } from "@/lib/types";
import { KpiTargets } from "./kpi-targets";

export default async function TargetKpiPage({ searchParams }: { searchParams: Promise<{ u?: string; p?: string }> }) {
  const { supabase, profile, teams } = await getMe();
  const sp = await searchParams;

  const members = profile.role === "member" ? [profile] : await visibleMembers(supabase, false);
  const { data: periods } = await supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>();
  const current = periods?.find((p) => p.status === "berjalan") ?? periods?.[0];
  const period = periods?.find((p) => p.id === sp.p) ?? current;
  const defaultUser = profile.role === "super_admin" ? members.find((m) => m.id !== profile.id) ?? profile : profile;
  const user = members.find((m) => m.id === sp.u) ?? defaultUser;

  const { data: indicators } = period
    ? await supabase.from("kpi_indicators").select("*").eq("user_id", user.id).eq("period_id", period.id)
        .order("sort_order").returns<KpiIndicator[]>()
    : { data: [] as KpiIndicator[] };

  const canEdit =
    profile.role === "super_admin" ||
    (profile.role === "leader" && user.team_id === profile.team_id && user.role !== "super_admin");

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
