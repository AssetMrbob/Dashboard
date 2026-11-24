import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import type { KpiIndicator, KpiRealisasi, Period, Profile } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { susunPeringkat } from "@/lib/leaderboard";
import { loadDashboard } from "@/lib/dashboard";
import { MemberList } from "./member-list";

export const metadata = { title: "Anggota" };

export default async function AnggotaPage() {
  const { supabase, profile, teams } = await getMe();
  if (profile.role === "member") redirect("/");

  const { data: members, error } = await supabase
    .from("profiles")
    .select("*")
    .order("active", { ascending: false })
    .order("role", { ascending: false })
    .order("nickname")
    .returns<Profile[]>();
  cekError(error, "anggota");

  // Load KPI periode aktif
  const { data: periods } = await supabase
    .from("periods")
    .select("*")
    .order("start_date", { ascending: false })
    .returns<Period[]>();
  const period = periods?.find((p) => p.status === "berjalan") ?? periods?.[0];

  const { data: inds } = period
    ? await supabase.from("kpi_indicators").select("*").eq("period_id", period.id).returns<KpiIndicator[]>()
    : { data: [] as KpiIndicator[] };

  const ids = (inds ?? []).map((i) => i.id);
  const { data: real } = ids.length
    ? await supabase.from("kpi_realisasi").select("*").in("indicator_id", ids).returns<KpiRealisasi[]>()
    : { data: [] as KpiRealisasi[] };

  const realMap = new Map((real ?? []).map((r) => [r.indicator_id, r]));
  const timMap = new Map(teams.map((t) => [t.id, t.name]));

  const kpiRows = susunPeringkat(
    (members ?? []).map((m) => ({
      id: m.id,
      nama: m.nickname,
      tim: m.team_id ? timMap.get(m.team_id) ?? "" : "Admin",
      indikator: (inds ?? [])
        .filter((i) => i.user_id === m.id)
        .map((i) => {
          const r = realMap.get(i.id);
          return {
            weight: Number(i.weight),
            target: Number(i.target),
            direction: i.direction,
            realisasi: r ? Number(r.nilai) : null,
            valid: r?.status === "valid",
          };
        }),
    }))
  );

  const kpiScores: Record<string, number> = {};
  for (const row of kpiRows) {
    kpiScores[row.id] = row.skor;
  }

  // Load dashboard stats untuk to-do, revisi ACC, dan status laporan hari ini
  const d = await loadDashboard(supabase, members ?? [], teams);

  return (
    <MemberList
      me={profile}
      members={members ?? []}
      teams={teams}
      kpiScores={kpiScores}
      stats={d.stats}
    />
  );
}
