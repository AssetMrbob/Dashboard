import { getMe } from "@/lib/auth";

// Tombol "Ambil data" menjalankan sinkron Meta lewat server action pada rute ini.
export const maxDuration = 60;
import { previewRoleHome } from "@/lib/preview-navigation";
import { deepInsightAvailable } from "@/lib/ai/deep-insight";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import type { ContentMetrics, FollowerMetric, Period, KpiIndicator } from "@/lib/types";
import { effectiveFollowerTarget, isFollowerTarget, type FollowerBaseline } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import type { ContentItem } from "@/lib/content";
import { erPostingan, mergeSocialPosts, mergeCanonicalSocialPosts, type SocialPost } from "@/lib/social-posts";
import { muatDataAkun } from "@/lib/performa-data";
import { susunKontenNaik, type TrenPostingan } from "@/lib/konten-naik";
import { todayWib } from "@/lib/date";
import { wajibLinkKalender } from "@/lib/kpi-kalender";
import type { Jaringan } from "@/lib/performa";
import { PerformaPreview } from "./preview";
import { redirect } from "next/navigation";
import "@/components/spv3/theme.css";
import "./theme.css";

export const metadata = {
  title: "Social Media Performance",
  robots: { index:false, follow:false },
  description: "Executive Social Media Performance Dashboard",
};

export interface InboxItem {
  platform: Jaringan;
  kind: "comment" | "dm";
  external_id: string;
  post_url: string | null;
  author_name: string;
  body: string;
  received_at: string;
  reply_status: "pending" | "replied";
  replied_at: string | null;
  fetched_at: string;
}

export default async function SocialPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; platform?: string; tab?: string; tema?: string; view?: string; metric?: string }>;
}) {
  const { supabase, profile, teams, team } = await getMe();
  const sp = await searchParams;
  // Semua anggota tim Sosmed (bukan hanya Leader) boleh melihat performa; data sosmed terbaca semua akun (RLS *_read).
  if (profile.role !== "super_admin" && team?.slug !== "sosmed") redirect(previewRoleHome(profile.role));

  // Deep Insight: SPV (divisi) dan Leader Sosmed (tim sendiri). Staff tetap Smart Insight.
  // Tampilan hanya gerbang UI; otorisasi & scope AI diperiksa ulang server lewat RPC ai_allowed_scope.
  const deepInsightAccess=profile.role==="super_admin"||(profile.role==="leader"&&team?.slug==="sosmed");
  const deepView=sp.view==="deep"&&deepInsightAccess;
  const overviewMetric=sp.metric==="followers"||sp.metric==="engagement"||sp.metric==="konten"?sp.metric:"reach";
  const rawPlatform = sp.platform === "tiktok" ? "tiktok" : "instagram";
  const platform = rawPlatform as Jaringan;

  const [members, { data: periods, error: pErr }] = await Promise.all([
    visibleMembers(supabase, false),
    supabase
      .from("periods")
      .select("*")
      .order("start_date", { ascending: false })
      .returns<Period[]>(),
  ]);
  cekError(pErr, "periode");

  const currentPeriod =
    periods?.find((p) => p.id === sp.p) ??
    periods?.find((p) => p.status === "berjalan") ??
    periods?.[0] ??
    null;

  let followerTarget: number | null = null;
  let followerBaseline: FollowerBaseline | null = null;
  const leaderId = teams.find(t=>t.slug==="sosmed")?.leader_id;
  if (platform==="instagram" && currentPeriod && leaderId) {
    const {data,error}=await supabase.from("kpi_indicators").select("*").eq("user_id",leaderId).eq("period_id",currentPeriod.id).returns<KpiIndicator[]>();
    const matches=(data??[]).filter(isFollowerTarget);
    if (!error && matches.length===1) {
      followerBaseline=await loadFollowerBaseline(supabase,currentPeriod);
      const target=Number(effectiveFollowerTarget(matches[0],followerBaseline).target);
      followerTarget=Number.isFinite(target)&&target>0?target:null;
    }
  }
  const platformFilter = platform === "instagram" ? ["instagram", "ig_story"] : ["tiktok"];

  const [itemsRes, metricsRes, followersRes, postsRes, akun, inboxRes, trenRes] = await Promise.all([
    supabase
      .from("content_items")
      .select("id,team_id,created_by,title,platform,format,pic_id,pillar,script_status,production_status,thumbnail_status,content_status,revision_count,is_idea,publish_at,post_url,talent,reference,assets,thumbnail_url,template,content,source,created_at,updated_at")
      .in("platform", platformFilter)
      .order("publish_at", { ascending: false })
      .limit(1000)
      .returns<ContentItem[]>(),
    supabase
      .from("content_metrics")
      .select("*")
      .returns<ContentMetrics[]>(),
    supabase
      .from("follower_metrics")
      .select("*")
      .eq("platform", platform)
      .order("recorded_date", { ascending: false })
      .limit(200)
      .returns<FollowerMetric[]>(),
    supabase
      .from("social_posts")
      .select("*")
      .eq("platform", platform)
      .order("published_at", { ascending: false })
      .limit(1000)
      .returns<SocialPost[]>(),
    muatDataAkun(supabase, platform),
    supabase
      .from("social_inbox")
      .select("platform,kind,external_id,post_url,author_name,body,received_at,reply_status,replied_at,fetched_at")
      .eq("platform", platform)
      .order("received_at", { ascending: false })
      .limit(300),
    supabase
      .from("social_post_tren")
      .select("post_key,tanggal_awal,tanggal_akhir,views_awal,views_akhir,selisih_views,per_hari")
      .eq("platform", platform)
      .gt("selisih_views", 0)
      .order("per_hari", { ascending: false })
      .limit(60)
      .returns<TrenPostingan[]>(),
  ]);

  cekError(itemsRes.error, "konten");
  const followers = followersRes.data ?? [];
  // Preview performance must use synchronized metrics only. Preserve legacy
  // manual records in storage, but never use them in performance calculations.
  const posts = postsRes.data ?? [];
  const apiMetrics = (metricsRes.data ?? []).filter((metric) => metric.sumber === "api");
  const apiIds = new Set(apiMetrics.map((metric) => metric.content_item_id));
  const itemIds = new Set((itemsRes.data ?? []).map((item) => item.id));

  // A linked Metricool post can still supply actual metrics when its calendar
  // item has only a historical manual metric (or no metric row).
  for (const post of posts) {
    const itemId = post.content_item_id;
    if (!itemId || !itemIds.has(itemId) || apiIds.has(itemId)) continue;
    apiMetrics.push({
      id: post.id,
      content_item_id: itemId,
      team_id: null,
      views: post.views,
      reach: post.reach,
      likes: post.likes,
      comments: post.comments,
      shares: post.shares,
      saves: post.saves,
      watch_time_seconds: 0,
      retention_rate_3s: 0,
      engagement_rate: erPostingan(post),
      is_viral: post.is_viral,
      sumber: "api",
      fetched_at: post.fetched_at,
      created_at: post.fetched_at,
      updated_at: post.fetched_at,
    });
    apiIds.add(itemId);
  }

  const { items, metrics, postInfo } = currentPeriod && wajibLinkKalender(currentPeriod.start_date)
    ? mergeCanonicalSocialPosts(itemsRes.data ?? [], posts)
    : mergeSocialPosts(itemsRes.data ?? [], apiMetrics, posts);

  const inboxData = (inboxRes.data ?? []) as InboxItem[];
  // Gagal membaca tren tidak boleh menjatuhkan halaman: kartu cukup kosong.
  const kontenNaik = susunKontenNaik(
    trenRes.data ?? [],
    posts.map((p) => { const x = p as SocialPost & { post_key?: string; caption?: string | null }; return { post_key: x.post_key ?? "", caption: x.caption ?? null, post_url: x.post_url ?? null, published_at: x.published_at ?? null }; }),
    todayWib(),
  );

  return (
      <PerformaPreview
        key={`${platform}:${currentPeriod?.id ?? ""}:${deepView?"deep":"social"}`}
        theme={sp.tema === "gelap" ? "dark" : "light"}
        me={profile}
        deepInsightAccess={deepInsightAccess}
        deepInsightEnabled={deepInsightAccess&&await deepInsightAvailable(supabase)}
        team={team}
        members={members}
        teams={teams}
        periods={periods ?? []}
        currentPeriod={currentPeriod}
        platform={platform}
        initialTab={sp.tab ?? "overview"}
        initialOverviewMetric={overviewMetric}
        deepView={deepView}
        items={items}
        postInfo={postInfo}
        metrics={metrics}
        followers={followers}
        followerTarget={followerTarget}
        followerBaseline={followerBaseline}
        daily={akun.daily}
        audience={akun.audience}
        inbox={inboxData}
        kontenNaik={kontenNaik}
        today={todayWib()}
      />
  );
}
