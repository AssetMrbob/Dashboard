import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { effectiveFollowerTarget, isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { visibleMembers } from "@/lib/members";
import type { KpiIndicator, KpiRealisasi, Period } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { type Usulan } from "@/lib/kpi-otomatis";
import { loadKpiProposals } from "@/lib/kpi-proposals";
import { loadEffectiveWeights,applyEffectiveWeights } from "@/lib/kpi-effective-weights";
import { KpiPreview } from "./preview";
import { CampaignPanel } from "./campaign-panel";
import { TodoProductionPanel } from "@/components/spv3/todo-production-panel";
import { loadProductionTodos } from "@/lib/kpi-todo-production-server";
import { loadCampaigns } from "@/lib/kpi-campaign-server";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
import type { TimelinePoint } from "@/lib/kpi-preview-timeline";
import { skorIndikator, skorKpi } from "@/lib/skor";
import { MEMBERS, TEAMS } from "@/components/spv3/fixtures";
import "@/components/spv3/theme.css";

export const metadata = { title: "KPI", robots: { index: false, follow: false } };

/** Preview uses the existing Scorecard SELECT and automatic calculation, no mutation. */
export default async function KpiV3Page({ searchParams }: { searchParams: Promise<{ u?: string; p?: string; tema?: string; mode?: string; role?: string; review?: string; from?: string }> }) {
  const { supabase, profile, teams } = await getMe();
  const sp = await searchParams;
  if (process.env.NODE_ENV === "production" && sp.mode === "fixture") notFound();
  const initialTheme = sp.tema === "gelap" ? "dark" : "light";
  const operational = todoOperationalEnabled(process.env.NODE_ENV, sp.mode);
  if (sp.mode === "fixture") {
    const role = sp.role === "leader" ? "leader" : sp.role === "spv" ? "super_admin" : "member";
    return <KpiPreview key={`fixture-${role}`} {...fixtureData(role)} initialTheme={initialTheme} fixture />;
  }

  const members = profile.role === "member" ? [profile] : (await visibleMembers(supabase, false)).filter(m => profile.role === "super_admin" || m.id === profile.id || (!!profile.team_id && m.team_id === profile.team_id));
  const { data: periods, error: periodsError } = await supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>();
  cekError(periodsError, "periode");
  const period = periods?.find((p) => p.id === sp.p) ?? periods?.find((p) => p.status === "berjalan") ?? periods?.[0];
  const defaultUser = profile.role === "super_admin" ? members.find((m) => m.id !== profile.id) ?? profile : profile;
  const user = members.find((m) => m.id === sp.u) ?? defaultUser;

  const { data: storedIndicators, error } = period
    ? await supabase.from("kpi_indicators").select("*").eq("user_id", user.id).eq("period_id", period.id)
        .order("sort_order").returns<KpiIndicator[]>()
    : { data: [] as KpiIndicator[], error: null };
  cekError(error, "target KPI");
  const baseline = (storedIndicators ?? []).some(isFollowerTarget) ? await loadFollowerBaseline(supabase, period) : null;
  const indicators = applyEffectiveWeights((storedIndicators ?? []).map(i => effectiveFollowerTarget(i, baseline)),await loadEffectiveWeights(supabase,period?.id));

  const ids = (indicators ?? []).map((i) => i.id);
  const { data: realisasi, error: rErr } = ids.length
    ? await supabase.from("kpi_realisasi").select("*").in("indicator_id", ids).returns<KpiRealisasi[]>()
    : { data: [] as KpiRealisasi[], error: null };
  cekError(rErr, "realisasi KPI");

  const {usulan,timeline,staleIds} = await loadKpiProposals(supabase,user,period,indicators);

  const campaignPanel=period&&period.status==="berjalan"&&usesLinkedKpi(period.start_date)&&profile.role==="leader"&&profile.id===user.id&&teams.some(t=>t.id===profile.team_id&&t.slug==="sosmed")?<CampaignPanel periodId={period.id} rows={await loadCampaigns(supabase,period.id)} people={members.filter(m=>m.role==="member"&&m.team_id===profile.team_id).map(m=>({id:m.id,nickname:m.nickname}))}/>:undefined;
  // Validasi: leader hanya untuk anggota timnya (bukan dirinya); Bayu untuk semua.
  const bisaValidasi =
    profile.role === "super_admin" ||
    (profile.role === "leader" && user.id !== profile.id && !!user.team_id && user.team_id === profile.team_id);

  const productionRows=period?.status==="berjalan"&&usesLinkedKpi(period.start_date)?await loadProductionTodos(supabase,period.id,user.id):undefined;
  const sourcePanels=<>{campaignPanel}{period&&productionRows&&<TodoProductionPanel periodId={period.id} rows={productionRows} canReview={bisaValidasi&&operational}/>}</>;
  return (
    <KpiPreview
      key={`${user.id}-${period?.id}-${operational}`}
      operational={operational}
      me={profile} members={members} teams={teams} user={user}
      periods={periods ?? []} period={period ?? null}
      indicators={indicators ?? []} realisasi={(realisasi??[]).map(r=>({...r,source_stale:staleIds.has(r.indicator_id)}))} usulan={usulan} timeline={timeline}
      bisaValidasi={bisaValidasi} initialTheme={initialTheme} followerBaseline={baseline}
      reviewIndicator={sp.from === "validation" && sp.u === user.id && sp.p === period?.id && (indicators ?? []).some(i => i.id === sp.review) ? sp.review : undefined}
      fromValidation={sp.from === "validation"} campaignPanel={sourcePanels}
    />
  );
}

/** Isolated SPV-only examples. All indicator values are fictitious. */
function fixtureData(role: "member" | "leader" | "super_admin") {
  const user = { ...MEMBERS[2], nickname: "Zakki", full_name: "Zakki (contoh)", job_title: "Graphic Designer", avatar_url: null };
  const me = role === "member" ? user : { ...MEMBERS[0], role, nickname: role === "leader" ? "Dewi" : "SPV", avatar_url: null };
  const period: Period = { id: "kpi-v6-fixture", start_date: "2026-11-30", end_date: "2026-12-27", status: "berjalan" };
  const samples = [
    { name: "Feed Instagram", weight: 30, target: 22, unit: "angka", source: "otomatis", value: 18, status: "valid" },
    { name: "Thumbnail Reels", weight: 25, target: 12, unit: "angka", source: "otomatis", value: 9, status: "diajukan" },
    { name: "Quality Control", weight: 20, target: 90, unit: "%", source: "semi_otomatis", value: 90, status: "valid" },
    { name: "Disiplin laporan", weight: 15, target: 100, unit: "%", source: "otomatis", value: 100, status: "diajukan" },
    { name: "Creative improvement", weight: 10, target: 2, unit: "angka", source: "manual", value: 1, status: "draft" },
  ] as const;
  const indicators: KpiIndicator[] = samples.map((s, i) => ({ id: `kpi-sample-${i}`, user_id: user.id, period_id: period.id, sort_order: i+1, name: s.name, weight: s.weight, target: s.target, unit: s.unit, source: s.source, direction: "max", rule: "Data contoh untuk review tampilan." }));
  const realisasi: KpiRealisasi[] = samples.map((s, i) => ({ id: `real-sample-${i}`, indicator_id: indicators[i].id, user_id: user.id, nilai: s.value, bukti_url: null, catatan: "", status: s.status, catatan_validasi: "", divalidasi_at: null }));
  const usulan: Record<string, Usulan> = Object.fromEntries(samples.flatMap((s,i) => s.source === "manual" ? [] : [[indicators[i].id, { nilai: s.value, info: "Contoh nilai otomatis dari sistem." }]]));
  const timeline: TimelinePoint[] = ["2026-11-30", "2026-12-01"].map((date, day) => {
    const auto = indicators.filter(i => i.source !== "manual");
    const rows = auto.map(i => ({ weight: i.weight, target: i.target, direction: i.direction, realisasi: day === 0 ? Math.round(usulan[i.id].nilai / 2) : usulan[i.id].nilai }));
    const values = Object.fromEntries(auto.map((i, index) => [i.id, { value: rows[index].realisasi, score: skorIndikator(rows[index]) ?? 0 }]));
    return { date, score: skorKpi(rows), available: rows.length, total: auto.length, values };
  });
  return { me, user, members: [user], teams: TEAMS, periods: [period], period, indicators, realisasi, usulan, timeline, bisaValidasi: role !== "member" };
}
