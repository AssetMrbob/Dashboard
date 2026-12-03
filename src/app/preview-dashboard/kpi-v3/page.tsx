import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { effectiveFollowerTarget, isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { visibleMembers } from "@/lib/members";
import type { ContentMetrics, FollowerMetric, KpiIndicator, KpiRealisasi, Period } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { usulanOtomatis, type Usulan } from "@/lib/kpi-otomatis";
import { erPostingan } from "@/lib/social-posts";
import { rentangKonten } from "@/lib/periode-konten";
import { bolehHitungKonten, wajibLinkKalender } from "@/lib/kpi-kalender";
import { KpiPreview } from "./preview";
import { buildKpiTimeline, type TimelinePoint } from "@/lib/kpi-preview-timeline";
import { todayWib } from "@/lib/date";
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
  const indicators = (storedIndicators ?? []).map(i => effectiveFollowerTarget(i, baseline));

  const ids = (indicators ?? []).map((i) => i.id);
  const { data: realisasi, error: rErr } = ids.length
    ? await supabase.from("kpi_realisasi").select("*").in("indicator_id", ids).returns<KpiRealisasi[]>()
    : { data: [] as KpiRealisasi[], error: null };
  cekError(rErr, "realisasi KPI");

  // Angka usulan otomatis dari To-do, Project, Laporan Harian, dan Performa Konten.
  const usulan: Record<string, Usulan> = {};
  let timeline: TimelinePoint[] = [];
  if (period && (indicators ?? []).some((i) => i.source === "otomatis" || i.source === "semi_otomatis" || /penambahan likes tiktok/i.test(i.name))) {
    const rk = rentangKonten(period.start_date, period.end_date); // konten digeser 7 hari
    const [t, pr, lp, ot, ci, cm, fm, qc, sp, inbox] = await Promise.all([
      supabase.from("todos").select("done,done_at,deadline,date,output_type,category,is_idea,approval")
        .eq("user_id", user.id)
        .or(`and(date.gte.${period.start_date},date.lte.${period.end_date}),and(done_at.gte.${period.start_date}T00:00:00+07:00,done_at.lte.${period.end_date}T23:59:59+07:00)`)
        .limit(5000),
      supabase.from("projects").select("status,deadline,completed_at,archived").eq("user_id", user.id).limit(2000),
      supabase.from("daily_reports").select("date").eq("user_id", user.id).gte("date", period.start_date).lte("date", period.end_date),
      user.team_id ? supabase.from("output_types").select("name").eq("team_id", user.team_id) : Promise.resolve({ data: [], error: null }),
      supabase.from("content_items").select("id,platform,format,pic_id,publish_at,post_url")
        .gte("publish_at", `${rk.start}T00:00:00+07:00`)
        .lte("publish_at", `${rk.end}T23:59:59+07:00`),
      supabase.from("content_metrics").select("*"),
      supabase.from("follower_metrics").select("*").gte("recorded_date", period.start_date).lte("recorded_date", period.end_date),
      supabase.from("qc_items").select("jenis,acc_at").eq("creator_id", user.id)
        .gte("acc_at", `${period.start_date}T00:00:00+07:00`)
        .lte("acc_at", `${period.end_date}T23:59:59+07:00`).limit(2000),
      // Postingan Metricool di rentang konten (untuk yang belum ada di kalender & tanda dikecualikan).
      supabase.from("social_posts").select("content_item_id,platform,kind,published_at,views,reach,likes,comments,shares,saves,engagement_rate,engagement_rate_reach,is_viral,kecualikan_kpi,fetched_at")
        .gte("published_at", `${rk.start}T00:00:00+07:00`)
        .lte("published_at", `${rk.end}T23:59:59+07:00`).limit(2000),
      indicators?.some((i) => /maintenance akun/i.test(i.name))
        ? supabase.from("social_inbox").select("kind,received_at,reply_status,replied_at")
          .eq("platform", "instagram")
          .gte("received_at", `${period.start_date}T00:00:00+07:00`)
          .lte("received_at", `${period.end_date}T23:59:59+07:00`).limit(5000)
        : Promise.resolve({ data: [], error: null }),
    ]);
    cekError(t.error, "to-do"); cekError(pr.error, "project"); cekError(lp.error, "laporan"); cekError(ot.error, "jenis output"); cekError(qc.error, "QC");
    cekError(ci.error, "kalender konten"); cekError(cm.error, "metrik konten"); cekError(fm.error, "metrik follower"); cekError(sp.error, "performa konten");
    if (inbox.error && !["PGRST205", "42P01"].includes(inbox.error.code)) cekError(inbox.error, "inbox sosmed");
    
    type SpMini = { content_item_id: string | null; platform: string; kind: string; published_at: string; views: number; reach: number; likes: number;
      comments: number; shares: number; saves: number; engagement_rate: number; engagement_rate_reach: number; is_viral: boolean; kecualikan_kpi: boolean; fetched_at: string };
    const spRows = (sp.data ?? []) as SpMini[];
    // Konten kalender yang postingannya dikecualikan dari KPI (mis. video iklan).
    const dikecualikan = new Set(spRows.filter((p) => p.kecualikan_kpi && p.content_item_id).map((p) => p.content_item_id!));
    const cmMap = new Map(((cm.data ?? []) as ContentMetrics[]).map((m) => [m.content_item_id, m]));
    const contentMetrics = (ci.data ?? [])
      .filter((item: { post_url: string | null }) => bolehHitungKonten(period.start_date, item.post_url))
      .map((item: { id: string; platform: string; format: string | null; pic_id: string | null; publish_at: string | null; post_url: string | null }) => {
      const m = cmMap.get(item.id);
      return {
        platform: item.platform,
        format: item.format,
        pic_id: item.pic_id,
        publish_at: item.publish_at,
        observedAt: m?.fetched_at ?? null,
        views: Number(m?.views ?? 0),
        viewsAvailable: m?.views != null && Number.isFinite(Number(m.views)) && Number(m.views) >= 0,
        reach: Number(m?.reach ?? 0),
        likes: Number(m?.likes ?? 0),
        comments: Number(m?.comments ?? 0),
        shares: Number(m?.shares ?? 0),
        saves: Number(m?.saves ?? 0),
        watch_time_seconds: Number(m?.watch_time_seconds ?? 0),
        retention_rate_3s: Number(m?.retention_rate_3s ?? 0),
        engagement_rate: Number(m?.engagement_rate ?? 0),
        is_viral: Boolean(m?.is_viral ?? false),
        kecualikan_kpi: dikecualikan.has(item.id),
      };
    });

    // Postingan Metricool yang belum ada di Kalender Konten (yang sudah ada terhitung lewat content_metrics).
    for (const p of spRows.filter((x) => !x.content_item_id && !wajibLinkKalender(period.start_date))) {
      contentMetrics.push({
        platform: p.platform,
        format: p.kind === "feed" ? "carousel" : "reels_video",
        pic_id: null,
        publish_at: p.published_at,
        observedAt: p.fetched_at ?? null,
        views: Number(p.views), viewsAvailable: p.views != null && Number.isFinite(Number(p.views)) && Number(p.views) >= 0, reach: Number(p.reach), likes: Number(p.likes),
        comments: Number(p.comments), shares: Number(p.shares), saves: Number(p.saves),
        watch_time_seconds: 0, retention_rate_3s: 0,
        engagement_rate: erPostingan(p), is_viral: Boolean(p.is_viral),
        kecualikan_kpi: Boolean(p.kecualikan_kpi),
      });
    }

    const data = {
      start: period.start_date, end: period.end_date,
      todos: t.data ?? [], projects: pr.data ?? [],
      laporanTanggal: (lp.data ?? []).map((x: { date: string }) => x.date),
      outputTypes: (ot.data ?? []).map((x: { name: string }) => x.name),
      contentMetrics,
      qcItems: (qc.data ?? []) as { jenis: "no_revisi" | "minor" | "major" | null; acc_at: string | null }[],
      followers: ((fm.data ?? []) as FollowerMetric[]).map((f) => ({
        platform: f.platform,
        net_growth: Number(f.net_growth ?? 0),
        followers_count: Number(f.followers_count ?? 0),
        recorded_date: f.recorded_date,
      })),
      storyDays: ((fm.data ?? []) as FollowerMetric[]).filter((f) => f.platform === "instagram")
        .map((f) => ({ recorded_date: f.recorded_date, stories_count: f.stories_count ?? null })),
      inboxItems: inbox.error ? [] : (inbox.data ?? []) as { kind: "comment" | "dm"; received_at: string; reply_status: "pending" | "replied"; replied_at: string | null }[],
    };
    for (const i of indicators ?? []) {
      const u = usulanOtomatis(i, data);
      if (u) usulan[i.id] = u;
    }
    timeline = buildKpiTimeline(indicators ?? [], data, contentMetrics, todayWib());
  }

  // Validasi: leader hanya untuk anggota timnya (bukan dirinya); Bayu untuk semua.
  const bisaValidasi =
    profile.role === "super_admin" ||
    (profile.role === "leader" && user.id !== profile.id && !!user.team_id && user.team_id === profile.team_id);

  return (
    <KpiPreview
      key={`${user.id}-${period?.id}-${operational}`}
      operational={operational}
      me={profile} members={members} teams={teams} user={user}
      periods={periods ?? []} period={period ?? null}
      indicators={indicators ?? []} realisasi={realisasi ?? []} usulan={usulan} timeline={timeline}
      bisaValidasi={bisaValidasi} initialTheme={initialTheme} followerBaseline={baseline}
      reviewIndicator={sp.from === "validation" && sp.u === user.id && sp.p === period?.id && (indicators ?? []).some(i => i.id === sp.review) ? sp.review : undefined}
      fromValidation={sp.from === "validation"}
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
