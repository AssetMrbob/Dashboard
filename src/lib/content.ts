// Kalender konten: tipe, label, warna status, dan template halaman.

export type Platform = "instagram" | "tiktok" | "ig_story" | "youtube";
export type Format = "grafis" | "carousel" | "reels_video" | "story";
export type ScriptStatus = "draft" | "revisi" | "naskah_acc";
export type ProductionStatus = "take" | "editing" | "revisi" | "retake" | "drive";
export type ThumbnailStatus = "editing" | "ready";
export type ContentStatus = "konten_acc" | "scheduled" | "published" | "takedown";

export interface ContentItem {
  id: string;
  team_id: string;
  created_by: string | null;
  title: string;
  platform: Platform;
  format: Format | null;
  pic_id: string | null;
  pillar: string | null;
  script_status: ScriptStatus;
  production_status: ProductionStatus | null;
  thumbnail_status: ThumbnailStatus | null;
  content_status: ContentStatus | null;
  revision_count: number;
  is_idea: boolean;
  publish_at: string | null;
  post_url: string | null;
  talent: string;
  reference: string;
  assets: string;
  thumbnail_url: string | null;
  template: string;
  content: unknown[];
  source: string;
  created_at: string;
  updated_at: string;
}

export type Person = { id: string; nickname: string; job_title: string; avatar_url: string | null };

export const CONTENT_FIELDS = "id,title,platform,format,pic_id,pillar,script_status,production_status,thumbnail_status,content_status,is_idea,publish_at,post_url,template,updated_at";

export const PLATFORM_LABEL: Record<Platform, string> = { instagram: "Instagram", tiktok: "TikTok", ig_story: "IG Story", youtube: "YouTube" };
export const FORMAT_LABEL: Record<Format, string> = { grafis: "Grafis", carousel: "Carousel", reels_video: "Reels / Video", story: "Story" };
export const SCRIPT_LABEL: Record<ScriptStatus, string> = { draft: "Draft", revisi: "Revisi", naskah_acc: "Naskah ACC" };
export const PRODUCTION_LABEL: Record<ProductionStatus, string> = { take: "Take", editing: "Editing", revisi: "Revisi", retake: "Retake", drive: "Drive" };
export const THUMB_LABEL: Record<ThumbnailStatus, string> = { editing: "Editing", ready: "Ready" };
export const CONTENT_LABEL: Record<ContentStatus, string> = { konten_acc: "Konten ACC", scheduled: "Scheduled", published: "Published", takedown: "Takedown" };

/** Link valid: hanya http:// atau https:// (menolak javascript:, data:, dsb.). */
export function isHttpUrl(s: string) {
  if (!/^https?:\/\/\S+$/i.test(s)) return false;
  try { const u = new URL(s); return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes("."); }
  catch { return false; }
}

/**
 * Link postingan untuk konten Published (keputusan Owner 25 Nov 2026): harus link postingan asli
 * supaya tersambung ke data Metricool. Instagram: /p/, /reel/, /tv/. TikTok: /video/<angka>.
 * IG Story: link instagram.com apa pun. YouTube: link http(s) apa pun.
 * Mengembalikan pesan salah, atau null kalau link sudah benar.
 */
export function cekLinkPostingan(platform: Platform, url: string): string | null {
  const v = url.trim();
  if (!v) return "Link postingan belum diisi.";
  if (!isHttpUrl(v)) return "Link harus diawali https://, misalnya https://www.instagram.com/p/…";
  if (platform === "instagram" && !/^https?:\/\/(www\.)?instagram\.com\/(p|reels?|tv)\/[A-Za-z0-9_-]+/i.test(v))
    return "Pakai link postingan Instagram, misalnya https://www.instagram.com/p/… atau /reel/…";
  if (platform === "ig_story" && !/^https?:\/\/(www\.)?instagram\.com\//i.test(v))
    return "Pakai link dari instagram.com.";
  if (platform === "tiktok" && !/^https?:\/\/(www\.|m\.)?tiktok\.com\/.*\/video\/[0-9]+/i.test(v))
    return "Pakai link video TikTok, misalnya https://www.tiktok.com/@akun/video/123…";
  return null;
}

/** Isian bebas yang terlihat seperti link (mis. "www…" atau "xxx://…"), untuk kolom "link atau catatan". */
export const looksLikeLink = (s: string) => /^(www\.|[a-z][a-z0-9+.-]*:\/\/|javascript:|data:|vbscript:)/i.test(s.trim()) || /^[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(s.trim());

/** Tahap konten saat ini, untuk warna chip di kalender. */
export function stage(c: Pick<ContentItem, "script_status" | "content_status" | "production_status">) {
  if (c.content_status === "takedown") return { label: "Takedown", cls: "bg-merah-soft text-merah" };
  if (c.content_status === "published") return { label: "Published", cls: "bg-hijau-soft text-hijau" };
  if (c.content_status === "scheduled") return { label: "Scheduled", cls: "bg-kobalt text-white dark:text-black" };
  if (c.content_status === "konten_acc") return { label: "Konten ACC", cls: "bg-kobalt-soft text-kobalt" };
  if (c.production_status) return { label: PRODUCTION_LABEL[c.production_status], cls: "bg-kobalt-soft/60 text-kobalt" };
  if (c.script_status === "naskah_acc") return { label: "Naskah ACC", cls: "bg-surface text-kobalt border border-kobalt/40" };
  if (c.script_status === "revisi") return { label: "Revisi naskah", cls: "bg-kunyit-soft text-kunyit-text" };
  return { label: "Draft", cls: "bg-sunken text-muted border border-line" };
}

// ---------- Template halaman (blok BlockNote) ----------
const txt = (t: string) => [{ type: "text", text: t, styles: {} }];
const h = (t: string) => ({ type: "heading", props: { level: 2 }, content: txt(t) });
const p = (t = "") => ({ type: "paragraph", content: t ? txt(t) : [] });
const b = (t: string) => ({ type: "bulletListItem", content: txt(t) });
const n = (t: string) => ({ type: "numberedListItem", content: txt(t) });
const c = (t: string) => ({ type: "checkListItem", props: { checked: false }, content: txt(t) });

export const TEMPLATES: { key: string; label: string; platform: Platform; format: Format | null; blocks: unknown[] }[] = [
  {
    key: "instagram", label: "Instagram", platform: "instagram", format: "reels_video",
    blocks: [h("Hook"), p("Kalimat pembuka 3 detik pertama"), h("Isi slide / naskah"), n("Slide / scene 1"), n("Slide / scene 2"), n("Slide / scene 3"),
      h("CTA"), p("Ajak penonton untuk…"), h("Caption"), p(), h("Hashtag"), p("#mrbob #kampunginggris")],
  },
  {
    key: "tiktok", label: "TikTok", platform: "tiktok", format: "reels_video",
    blocks: [h("Hook 3 detik"), p(), h("Naskah"), n("Scene 1"), n("Scene 2"), n("Scene 3"), h("Teks di layar"), b("…"),
      h("Audio / trend"), p("Link audio atau referensi trend"), h("Caption"), p()],
  },
  {
    key: "youtube", label: "YouTube", platform: "youtube", format: "reels_video",
    blocks: [h("Judul & ide thumbnail"), p(), h("Intro"), p(), h("Poin utama"), n("Poin 1"), n("Poin 2"), n("Poin 3"),
      h("Penutup & CTA"), p(), h("Deskripsi"), p()],
  },
  {
    key: "instastory", label: "Instastory", platform: "ig_story", format: "story",
    blocks: [h("Rangkaian story"), c("Frame 1"), c("Frame 2"), c("Frame 3"), h("Sticker"), b("Polling / kuis / pertanyaan"), h("Link"), p()],
  },
  {
    key: "photo", label: "Photo Post", platform: "instagram", format: "grafis",
    blocks: [h("Konsep visual"), p(), h("Teks di desain"), p(), h("Talent & lokasi"), p(), h("Caption"), p(), h("Hashtag"), p()],
  },
];

/** Hitung Engagement Rate (%) = (likes + comments + shares + saves) / views * 100 */
/**
 * Engagement Rate (keputusan Owner 25 Nov 2026): interaksi / reach × 100, sama dengan Instagram & Metricool.
 * Kalau reach kosong (mis. input manual tanpa reach), memakai views.
 */
export function calculateER(views: number, likes: number, comments: number, shares: number, saves: number, reach = 0): number {
  const base = reach > 0 ? reach : views;
  if (!base || base <= 0) return 0;
  return Number((((likes + comments + shares + saves) / base) * 100).toFixed(2));
}

/** Cek status konten viral sesuai BLUEPRINT bagian 5: IG >= 30k, TikTok >= 100k views */
export function isViralContent(platform: Platform, views: number): boolean {
  if (platform === "instagram" && views >= 30000) return true;
  if (platform === "tiktok" && views >= 100000) return true;
  return false;
}
