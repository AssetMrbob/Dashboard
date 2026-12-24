import type { ContentItem, Format } from "@/lib/content";
import type { ContentMetrics } from "@/lib/types";
import { judulDariCaption } from "@/lib/performa";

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
  /** Native Instagram repost count, independent of shares; null = unavailable. */
  reposts?: number | null;
  engagement_rate: number;
  engagement_rate_reach: number;
  is_viral: boolean;
  content_item_id: string | null;
  fetched_at: string;
  kecualikan_kpi: boolean;
  kecualikan_alasan: string;
  caption?: string | null;
  /** Kolom migrasi 0018; belum ada sebelum migrasi dijalankan. */
  thumbnail_url?: string | null;
  avg_watch_seconds?: number | null;
  skip_rate?: number | null;
}

/** Info postingan Metricool per baris tabel (id baris = id konten kalender atau id virtual). */
export type PostInfo = {
  postId: string;
  /** Actual synchronized publication kind, independent of the calendar format. */
  kind?: SocialPost["kind"];
  kecualikan: boolean;
  alasan: string;
  thumb: string | null;
  watchSeconds: number | null;
  skipRate: number | null;
  reposts?: number | null;
  linked?: boolean;
};

const angkaAtauNull = (v: number | null | undefined) => (v === null || v === undefined ? null : Number(v));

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
    const info: PostInfo = {
      postId: p.id,
      kind: p.kind,
      kecualikan: Boolean(p.kecualikan_kpi),
      alasan: p.kecualikan_alasan ?? "",
      thumb: p.thumbnail_url ?? null,
      watchSeconds: angkaAtauNull(p.avg_watch_seconds),
      skipRate: angkaAtauNull(p.skip_rate),
      reposts: p.platform === "instagram" ? angkaAtauNull(p.reposts) : null,
      linked: Boolean(p.content_item_id),
    };
    if (p.content_item_id) { postInfo[p.content_item_id] = info; continue; } // sudah tampil lewat Kalender Konten
    const id = VIRTUAL_PREFIX + p.id;
    postInfo[id] = info;
    extraItems.push({
      id,
      team_id: "",
      created_by: null,
      title: judulDariCaption(p.caption) ?? `${KIND_TITLE[p.kind]} ${judulTanggal(p.published_at)}`,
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

/** Canonical identity follows public.social_post_key. Never link by title or date. */
export function publicationKey(url: string | null | undefined): string | null {
  if (!url) return null;
  const ig = url.match(/^https?:\/\/(?:www\.)?instagram\.com\/(?:p|reels?|tv)\/([A-Za-z0-9_-]+)(?:[/?#]|$)/i);
  if (ig) return "ig:" + ig[1];
  const tt = url.match(/^https?:\/\/(?:www\.|m\.)?tiktok\.com\/.*\/video\/([0-9]+)(?:[/?#]|$)/i);
  return tt ? "tt:" + tt[1] : null;
}
export type CalendarPublication = Pick<ContentItem,"id"|"platform"|"format"|"pic_id"|"publish_at"|"post_url">;
export function resolveLinkedPosts<T extends CalendarPublication>(items: T[], posts: SocialPost[]) {
  const byId = new Map(items.map(i=>[i.id,i]));
  const keys = new Map<string,number>();
  for(const i of items){const key=publicationKey(i.post_url);if(key)keys.set(key,(keys.get(key)??0)+1);}
  const counts=new Map<string,number>();
  for(const p of posts)if(p.content_item_id)counts.set(p.content_item_id,(counts.get(p.content_item_id)??0)+1);
  const linked=new Map<string,{item:T;post:SocialPost}>();
  for(const p of posts){
    const item=p.content_item_id?byId.get(p.content_item_id):undefined;
    const key=publicationKey(p.post_url);
    if(item&&key&&item.platform===p.platform&&publicationKey(item.post_url)===key&&keys.get(key)===1&&counts.get(item.id)===1)linked.set(item.id,{item,post:p});
  }
  return linked;
}
export function metricFromPost(p:SocialPost,id:string,teamId:string|null=null):ContentMetrics {
  return {id:p.id,content_item_id:id,team_id:teamId,views:p.views,reach:p.reach,likes:p.likes,comments:p.comments,shares:p.shares,saves:p.saves,watch_time_seconds:0,retention_rate_3s:0,engagement_rate:erPostingan(p),is_viral:p.is_viral,sumber:"api",fetched_at:p.fetched_at,created_at:p.fetched_at,updated_at:p.fetched_at};
}
/** New-period resolver: Metricool is authoritative, actual publication date replaces planned date in read model only. */
export function mergeCanonicalSocialPosts(items:ContentItem[],posts:SocialPost[]){
  const linked=resolveLinkedPosts(items,posts);
  const ids=new Set([...linked.values()].map(x=>x.post.id));
  const safePosts=posts.map(p=>ids.has(p.id)?p:{...p,content_item_id:null});
  return mergeSocialPosts(items.map(i=>{const p=linked.get(i.id)?.post;return p?{...i,publish_at:p.published_at}:i;}),[...linked.values()].map(({item,post})=>metricFromPost(post,item.id,item.team_id)),safePosts);
}

/**
 * Konten kalender yang boleh dihubungkan: platform sama, bukan baris Metricool,
 * dan belum punya link postingan yang valid (link valid berarti sudah milik postingan lain).
 */
export function kandidatKalender(items: ContentItem[], platform: "instagram" | "tiktok", publishAt: string | null) {
  const t = publishAt ? Date.parse(publishAt) : NaN;
  const jarak = (i: ContentItem) => (Number.isFinite(t) && i.publish_at ? Math.abs(Date.parse(i.publish_at) - t) : Number.MAX_SAFE_INTEGER);
  return items
    .filter((i) => !isVirtualItem(i.id) && i.platform === platform && !publicationKey(i.post_url))
    .sort((a, b) => jarak(a) - jarak(b));
}
