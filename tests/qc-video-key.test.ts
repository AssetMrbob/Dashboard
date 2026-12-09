import { describe, expect, it } from "vitest";
import { isVideoKey, safeVideoName, videoExt, videoKeyFromUrl, withVideoKey } from "@/lib/qc-video-key";

const U = "123e4567-e89b-12d3-a456-426614174000";
const KEY = `qc/${U}/${U}-video.mp4`;

describe("qc-video-key", () => {
  it("validates keys", () => {
    expect(isVideoKey(KEY)).toBe(true);
    expect(isVideoKey(`qc/${U}/../x.mp4`)).toBe(false);
    expect(isVideoKey("qc/a/b")).toBe(false);
  });
  it("round-trips the key through a Drive link", () => {
    const url = withVideoKey("https://drive.google.com/file/d/ABC/view?usp=sharing", KEY);
    expect(url).toContain("usp=sharing");
    expect(videoKeyFromUrl(url)).toBe(KEY);
  });
  it("ignores invalid or missing keys", () => {
    expect(withVideoKey("https://x.com/a", null)).toBe("https://x.com/a");
    expect(withVideoKey("https://x.com/a", "bad")).toBe("https://x.com/a");
    expect(videoKeyFromUrl("https://x.com/a?qcv=bad")).toBeNull();
    expect(videoKeyFromUrl("not a url")).toBeNull();
  });
  it("detects extensions and sanitizes names", () => {
    expect(videoExt("A.MP4")).toBe("mp4");
    expect(videoExt("a.exe")).toBeNull();
    expect(safeVideoName("../my video (1).mp4")).toBe("my_video_1_.mp4");
  });
});
