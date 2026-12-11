import { describe, expect, it } from "vitest";
import { calculateER } from "@/lib/content";
import { isVirtualItem, mergeSocialPosts, publicationKey, resolveLinkedPosts, type SocialPost } from "@/lib/social-posts";

const post = (over: Partial<SocialPost> = {}): SocialPost => ({
  id: "p1",
  platform: "instagram",
  kind: "reel",
  post_url: "https://www.instagram.com/reel/ABC/",
  published_at: "2026-11-22T05:10:41Z",
  views: 17830,
  reach: 8875,
  likes: 226,
  comments: 22,
  shares: 36,
  saves: 83,
  engagement_rate: 2.06,
  engagement_rate_reach: 4.14,
  is_viral: false,
  content_item_id: null,
  fetched_at: "2026-11-25T00:13:00Z",
  kecualikan_kpi: false,
  kecualikan_alasan: "",
  ...over,
});

describe("calculateER (keputusan Owner: pakai reach)", () => {
  it("memakai reach bila ada", () => {
    expect(calculateER(17830, 226, 22, 36, 83, 8875)).toBe(4.14);
  });
  it("memakai views bila reach kosong", () => {
    expect(calculateER(1000, 10, 5, 3, 2)).toBe(2);
    expect(calculateER(1000, 10, 5, 3, 2, 0)).toBe(2);
  });
  it("0 bila views dan reach kosong", () => {
    expect(calculateER(0, 10, 0, 0, 0, 0)).toBe(0);
  });
});

describe("mergeSocialPosts", () => {
  it("postingan yang belum ada di kalender jadi baris virtual dengan metrik API", () => {
    const { items, metrics, postInfo } = mergeSocialPosts([], [], [post()]);
    expect(postInfo[items[0].id].kind).toBe("reel");
    expect(items).toHaveLength(1);
    expect(isVirtualItem(items[0].id)).toBe(true);
    expect(items[0].format).toBe("reels_video");
    expect(items[0].post_url).toBe("https://www.instagram.com/reel/ABC/");
    expect(metrics[0].content_item_id).toBe(items[0].id);
    expect(metrics[0].sumber).toBe("api");
    expect(metrics[0].engagement_rate).toBe(4.14);
  });
  it("TikTok tanpa reach memakai ER versi views", () => {
    const { metrics } = mergeSocialPosts([], [], [post({ platform: "tiktok", kind: "video", reach: 0, engagement_rate: 0.15, engagement_rate_reach: 0 })]);
    expect(metrics[0].engagement_rate).toBe(0.15);
  });
  it("postingan yang sudah tersambung ke kalender tidak dobel", () => {
    const { items, postInfo } = mergeSocialPosts([], [], [post({ content_item_id: "abc" })]);
    expect(items).toHaveLength(0);
    expect(postInfo.abc.kind).toBe("reel");
  });
  it("urut dari yang terbaru", () => {
    const { items } = mergeSocialPosts([], [], [
      post({ id: "lama", published_at: "2026-11-10T05:00:00Z" }),
      post({ id: "baru", published_at: "2026-11-24T05:00:00Z", kind: "feed" }),
    ]);
    expect(items.map((i) => i.id)).toEqual(["metricool:baru", "metricool:lama"]);
    expect(items[0].format).toBe("carousel");
  });
});

import { cekLinkPostingan } from "@/lib/content";

describe("cekLinkPostingan (Published wajib link postingan asli)", () => {
  it("Instagram: hanya link postingan /p/ /reel/ /tv/", () => {
    expect(cekLinkPostingan("instagram", "https://www.instagram.com/p/DgH59HCkse4/")).toBeNull();
    expect(cekLinkPostingan("instagram", "https://instagram.com/reel/DgCxP8HvBiN/?igsh=abc")).toBeNull();
    expect(cekLinkPostingan("instagram", "https://drive.google.com/file/d/abc")).not.toBeNull();
    expect(cekLinkPostingan("instagram", "https://www.instagram.com/mrbobkampunginggris/")).not.toBeNull();
    expect(cekLinkPostingan("instagram", "")).toBe("Link postingan belum diisi.");
  });
  it("TikTok: hanya link /video/<angka>", () => {
    expect(cekLinkPostingan("tiktok", "https://www.tiktok.com/@mrbob/video/7312345678901234567")).toBeNull();
    expect(cekLinkPostingan("tiktok", "https://vt.tiktok.com/ZSabc/")).not.toBeNull();
  });
  it("IG Story: link instagram.com apa pun; YouTube bebas", () => {
    expect(cekLinkPostingan("ig_story", "https://www.instagram.com/stories/mrbob/123/")).toBeNull();
    expect(cekLinkPostingan("ig_story", "https://example.com/x")).not.toBeNull();
    expect(cekLinkPostingan("youtube", "https://youtu.be/abc")).toBeNull();
  });
});

import { formatDate } from "@/lib/date";

describe("formatDate menerima tanggal+jam (publish_at)", () => {
  it("tidak crash dan memakai WIB", () => {
    expect(formatDate("2026-11-23T04:47:46+00:00")).toBe(formatDate("2026-11-23"));
    expect(formatDate("2026-11-22T20:00:00+00:00")).toBe(formatDate("2026-11-23")); // 03.00 WIB
    expect(formatDate("2026-11-23")).toBe("23 Nov");
  });
});

describe("canonical KPI linkage",()=>{const item={id:"c",platform:"instagram" as const,format:"reels_video" as const,pic_id:null,publish_at:"2026-12-05",post_url:"https://instagram.com/p/ABC/?x=1"};it("verifies actual identity and rejects missing/stale/duplicate links",()=>{expect(publicationKey(item.post_url)).toBe("ig:ABC");expect(resolveLinkedPosts([item],[post({content_item_id:"c"})]).size).toBe(1);expect(resolveLinkedPosts([item],[post()]).size).toBe(0);expect(resolveLinkedPosts([{...item,post_url:"https://instagram.com/p/XYZ"}],[post({content_item_id:"c"})]).size).toBe(0);expect(resolveLinkedPosts([item,{...item,id:"d"}],[post({content_item_id:"c"})]).size).toBe(0);});});
