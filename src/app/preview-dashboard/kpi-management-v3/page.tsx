import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { refreshVisibleValidations,loadStaleIds } from "@/lib/kpi-stale-server";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { todayWib } from "@/lib/date";
import { effectiveFollowerTarget, isFollowerTarget, type FollowerBaseline } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { loadEffectiveWeights,applyEffectiveWeights } from "@/lib/kpi-effective-weights";
import type { KpiIndicator, KpiRealisasi, Period } from "@/lib/types";
import { KpiManagement, type QueueRow } from "./preview";
import "@/components/spv3/theme.css";

export const metadata = { title: "Target KPI", robots: { index: false, follow: false } };

export default async function KpiManagementPage({ searchParams }: { searchParams: Promise<{ p?: string; u?: string; tab?: string; tema?: string; mode?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.role === "member") redirect("/preview-dashboard/kpi-v3");
  const sp = await searchParams;
  const members = (await visibleMembers(supabase, false)).filter(m => profile.role === "super_admin" || m.id === profile.id || (!!profile.team_id && m.team_id === profile.team_id));
  if (!members.some(m => m.id === profile.id)) members.push(profile);
  const { data: periodsData, error: pe } = await supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>();
  cekError(pe, "periode");
  const periods = periodsData ?? [];
  const period = periods.find(p => p.id === sp.p) ?? periods.find(p => p.status === "berjalan") ?? periods[0] ?? null;
  const user = members.find(m => m.id === sp.u) ?? (profile.role === "super_admin" ? members.find(m => m.id !== profile.id) : profile) ?? profile;
  const tab = sp.tab === "target" ? "target" : "validation";
  let queue: QueueRow[] = [];
  let targets: KpiIndicator[] = [];
  let previousTargets: KpiIndicator[] = [];
  let linkedIndicatorIds: string[] = [];
  let baseline: FollowerBaseline | null = null;
  const operational = todoOperationalEnabled(process.env.NODE_ENV, sp.mode);
  const canEdit = profile.role === "super_admin" || (profile.role === "leader" && user.role === "member" && !!user.team_id && user.team_id === profile.team_id);
  if (period && tab === "validation") {
    const { data: indicators, error: ie } = await supabase.from("kpi_indicators").select("*").eq("period_id", period.id).in("user_id", members.map(m => m.id)).returns<KpiIndicator[]>();
    cekError(ie, "indikator KPI");
    baseline = (indicators ?? []).some(isFollowerTarget) ? await loadFollowerBaseline(supabase, period) : null;
    const effective=applyEffectiveWeights((indicators??[]).map(i=>effectiveFollowerTarget(i,baseline)),await loadEffectiveWeights(supabase,period.id));
    const indMap = new Map(effective.map(i=>[i.id,i]));
    const people = new Map(members.map(m => [m.id, m]));
    const ids = [...indMap.keys()];
    if (ids.length) {
      const all: KpiRealisasi[] = [];
      // Read all visible submissions in the selected period rather than truncating the summary at 200.
      for (let offset = 0; ; offset += 200) {
        const { data, error } = await supabase.from("kpi_realisasi").select("*").in("indicator_id", ids).in("status", ["diajukan", "valid", "ditolak"]).order("updated_at", { ascending: false }).order("id").range(offset, offset + 199).returns<KpiRealisasi[]>();
        cekError(error, "realisasi KPI");
        all.push(...(data ?? []));
        if (!data || data.length < 200) break;
      }
      await refreshVisibleValidations(supabase,period,members,new Set(all.filter(r=>r.status==="valid").map(r=>r.indicator_id)));
      const staleIds=await loadStaleIds(supabase,period.id);
      queue = all.flatMap(r => {
        const ind = indMap.get(r.indicator_id);
        const person = people.get(r.user_id);
        if (!ind || !person || ind.user_id !== r.user_id) return [];
        return [{ id: r.id, indicatorId: ind.id, userId: person.id, periodId: ind.period_id, name: person.nickname, avatar: person.avatar_url, indicator: ind.name, target: Number(ind.target), actual: Number(r.nilai), weight: Number(ind.weight), direction: ind.direction, unit: ind.unit, status: r.status, stale:staleIds.has(r.indicator_id), canReview: profile.role === "super_admin" || (profile.role === "leader" && person.id !== profile.id && !!person.team_id && person.team_id === profile.team_id) }];
      });
    }
  } else if (period && tab === "target") {
    const { data, error } = await supabase.from("kpi_indicators").select("*").eq("period_id", period.id).eq("user_id", user.id).order("sort_order").returns<KpiIndicator[]>();
    cekError(error, "target KPI");
    baseline = await loadFollowerBaseline(supabase, period);
    // Keep manual targets in the editor; derived YoY values are display-only.
    targets = data ?? [];
    if (operational && targets.length) {
      const linked = await supabase.from("kpi_realisasi").select("indicator_id").eq("user_id", user.id).in("indicator_id",targets.map(i=>i.id));
      cekError(linked.error,"realisasi terkait");
      linkedIndicatorIds = (linked.data ?? []).map(r=>String(r.indicator_id));
    }
    const prev = periods.find(p => p.end_date < period.start_date);
    if (prev && canEdit) {
      const { data: old, error: oe } = await supabase.from("kpi_indicators").select("*").eq("period_id", prev.id).eq("user_id", user.id).order("sort_order").returns<KpiIndicator[]>();
      cekError(oe, "target periode sebelumnya");
      previousTargets = old ?? [];
    }
  }
  return <KpiManagement operational={operational} linkedIndicatorIds={linkedIndicatorIds} key={`${tab}:${period?.id}:${user.id}:${sp.mode}`} me={profile} teamSlug={team?.slug} members={members} user={user} periods={periods} period={period} tab={tab} queue={queue} targets={targets} previousTargets={previousTargets} followerBaseline={baseline} canEdit={canEdit} today={todayWib()} initialTheme={sp.tema === "gelap" ? "dark" : "light"} />;
}
