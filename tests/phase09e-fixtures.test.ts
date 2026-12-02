import { describe, expect, it } from "vitest";
import { fixtureItem, fixtureItems, fixturePeople } from "@/app/preview-dashboard/scripts-v3/fixtures";

describe("Phase 09E fixture", () => {
  it("provides December content across platforms and workflow stages", () => {
    expect(new Set(fixtureItems.map((item) => item.platform))).toEqual(new Set(["instagram", "tiktok", "ig_story", "youtube"]));
    expect(new Set(fixtureItems.map((item) => item.content_status))).toContain("published");
    expect(fixtureItems.some((item) => item.publish_at === null)).toBe(true);
    expect(fixtureItems.filter((item) => item.publish_at).every((item) => item.publish_at?.startsWith("2026-12"))).toBe(true);
    expect(fixtureItems.every((item) => item.id.startsWith("fixture-") && fixturePeople.some((person) => person.id === item.pic_id))).toBe(true);
  });

  it("provides editor blocks with a stable comment anchor", () => {
    const item = fixtureItem("fixture-ig-reels");
    expect(item?.content.length).toBeGreaterThan(3);
    expect(item?.content).toContainEqual(expect.objectContaining({ id: "fixture-ig-reels-opening", type: "paragraph" }));
    expect(fixtureItem("unknown")).toBeUndefined();
  });
});
