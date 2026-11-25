import type { ContentItem, Format } from "@/lib/content";
import type { ContentMetrics } from "@/lib/types";

/**
 * Postingan dari Metricool (tabel social_posts, migrasi 0015), ditarik scheduled task tiap pagi.
 * Postingan yang belum ada di Kalender Konten ditampilkan sebagai baris "virtual"
 * supaya halaman Performa dan KPI tetap terisi. Baris virtual tidak bisa diubah manual.
 */
export interface SocialPost {
  id: string;
  platform: "instagram" | "tiktok";
  kind: "feed" | "reel" | "video";
  post_url: string;
  published_at: string;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  engagement_rate: number;
  engagement_rate_reach: number;
  is_viral: boolean;
  content_item_id: string | null;
  fetched_at: string;
  kecualikan_kpi: boolean;
  kecualikan_alasan: string;
}

/** Info postingan Metricool per baris tabel (id baris = id konten kalender atau id virtual). */
export type PostInfo = { postId: string; kecualikan: boolean; alasan: string };

export const SOCIAL_POST_FIELDS =
  "id,platform,kind,post_url,published_at,views,reach,likes,comments,shares,saves,engagement_rate,engagement_rate_reach,is_viral,content_item_id,fetched_at,kecualikan_kpi,kecualikan_alasan";

const VIRTUAL_PREFIX = "metricool:";

/** ER pakai reach; kalau reach kosong (TikTok tidak memberi reach), pakai versi views. */
export const erPostingan = (p: { reach: number; engagement_rate: number; engagement_rate_reach: number }) =>
  Number(p.reach) > 0 ? Number(p.engagement_rate_reach) : Number(p.engagement_rate);

/** true untuk baris yang berasal dari Metricool dan belum ada di Kalender Konten. */
export const isVirtualItem = (id: string) => id.startsWith(VIRTUAL_PREFIX);

const KIND_FORMAT: Record<SocialPost["kind"], Format> = {
  feed: "carousel",
  reel: "reels_video",
  video: "reels_video",
};

const KIND_TITLE: Record<SocialPost["kind"], string> = {
  feed: "Postingan feed",
  reel: "Reels",
  video: "Video TikTok",
};

const judulTanggal = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

/** Ubah postingan Metricool yang belum tersambung ke kalender menjadi baris konten + metrik. */
export function mergeSocialPosts(
  items: ContentItem[],
  metrics: ContentMetrics[],
  posts: SocialPost[]
): { items: ContentItem[]; metrics: ContentMetrics[]; postInfo: Record<string, PostInfo> } {
  const extraItems: ContentItem[] = [];
  const extraMetrics: ContentMetrics[] = [];
  const postInfo: Record<string, PostInfo> = {};

  for (const p of posts) {
    const info = { postId: p.id, kecualikan: Boolean(p.kecualikan_kpi), alasan: p.kecualikan_alasan ?? "" };
    if (p.content_item_id) { postInfo[p.content_item_id] = info; continue; } // sudah tampil lewat Kalender Konten
    const id = VIRTUAL_PREFIX + p.id;
    postInfo[id] = info;
    extraItems.push({
      id,
      team_id: "",
      created_by: null,
      title: `${KIND_TITLE[p.kind]} ${judulTanggal(p.published_at)}`,
      platform: p.platform,
      format: KIND_FORMAT[p.kind],
      pic_id: null,
      pillar: null,
      script_status: "naskah_acc",
      production_status: null,
      thumbnail_status: null,
      content_status: "published",
      revision_count: 0,
      is_idea: false,
      publish_at: p.published_at,
      post_url: p.post_url,
      talent: "",
      reference: "",
      assets: "",
      thumbnail_url: null,
      template: "",
      content: [],
      source: "metricool",
      created_at: p.published_at,
      updated_at: p.fetched_at,
    });
    extraMetrics.push({
      id,
      content_item_id: id,
      team_id: null,
      views: p.views,
      reach: p.reach,
      likes: p.likes,
      comments: p.comments,
      shares: p.shares,
      saves: p.saves,
      watch_time_seconds: 0,
      retention_rate_3s: 0,
      engagement_rate: erPostingan(p),
      is_viral: p.is_viral,
      sumber: "api",
      fetched_at: p.fetched_at,
      created_at: p.published_at,
      updated_at: p.fetched_at,
    });
  }

  const all = [...items, ...extraItems].sort((a, b) =>
    (b.publish_at ?? "").localeCompare(a.publish_at ?? "")
  );
  return { items: all, metrics: [...metrics, ...extraMetrics], postInfo };
}
