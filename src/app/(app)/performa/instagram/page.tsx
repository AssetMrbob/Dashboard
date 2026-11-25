import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import type { ContentMetrics, FollowerMetric, Period } from "@/lib/types";
import type { ContentItem } from "@/lib/content";
import { mergeSocialPosts, type SocialPost } from "@/lib/social-posts";
import { muatDataAkun } from "@/lib/performa-data";
import { todayWib } from "@/lib/date";
import { InstagramDashboard } from "./instagram-dashboard";

export const metadata = { title: "Performa Instagram" };

export default async function InstagramPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const { supabase, profile, teams } = await getMe();
  const sp = await searchParams;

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

  const [itemsRes, metricsRes, followersRes, postsRes, akun] = await Promise.all([
    supabase
      .from("content_items")
      .select("id,team_id,created_by,title,platform,format,pic_id,pillar,script_status,production_status,thumbnail_status,content_status,revision_count,is_idea,publish_at,post_url,talent,reference,assets,thumbnail_url,template,content,source,created_at,updated_at")
      .in("platform", ["instagram", "ig_story"])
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
      .eq("platform", "instagram")
      .order("recorded_date", { ascending: false })
      .limit(200)
      .returns<FollowerMetric[]>(),
    // Postingan dari Metricool (diisi scheduled task tiap pagi).
    supabase
      .from("social_posts")
      .select("*")
      .eq("platform", "instagram")
      .order("published_at", { ascending: false })
      .limit(1000)
      .returns<SocialPost[]>(),
    muatDataAkun(supabase, "instagram"),
  ]);

  cekError(itemsRes.error, "konten");
  const followers = followersRes.data ?? [];
  const { items, metrics, postInfo } = mergeSocialPosts(
    itemsRes.data ?? [],
    metricsRes.data ?? [],
    postsRes.data ?? []
  );

  return (
    <InstagramDashboard
      me={profile}
      members={members}
      teams={teams}
      periods={periods ?? []}
      currentPeriod={currentPeriod}
      items={items}
      postInfo={postInfo}
      metrics={metrics}
      followers={followers}
      daily={akun.daily}
      audience={akun.audience}
      today={todayWib()}
    />
  );
}
