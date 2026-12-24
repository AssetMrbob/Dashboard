import { describe, expect, it } from "vitest";
import type { ContentItem } from "@/lib/content";
import { kandidatKalender } from "@/lib/social-posts";

const item = (id: string, over: Partial<ContentItem> = {}) => ({ id, title: id, platform: "instagram", post_url: null, publish_at: null, ...over }) as ContentItem;

describe("kandidatKalender", () => {
  it("hanya konten kalender platform sama tanpa link valid, urut tanggal terdekat", () => {
    const items = [
      item("jauh", { publish_at: "2026-12-01T03:00:00Z" }),
      item("dekat", { publish_at: "2026-12-10T03:00:00Z" }),
      item("sudah-link", { publish_at: "2026-12-10T03:00:00Z", post_url: "https://www.instagram.com/reel/XYZ/" }),
      item("link-rusak", { publish_at: "2026-12-09T03:00:00Z", post_url: "belum ada" }),
      item("tiktok", { platform: "tiktok", publish_at: "2026-12-10T03:00:00Z" } as Partial<ContentItem>),
      item("story", { platform: "ig_story", publish_at: "2026-12-10T03:00:00Z" } as Partial<ContentItem>),
      item("metricool:p9", { publish_at: "2026-12-10T03:00:00Z" }),
      item("tanpa-tanggal"),
    ];
    expect(kandidatKalender(items, "instagram", "2026-12-10T05:00:00Z").map((i) => i.id)).toEqual(["dekat", "link-rusak", "jauh", "tanpa-tanggal"]);
  });
});
