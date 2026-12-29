import { describe, expect, it } from "vitest";
import { qcSeekTarget, qcVideoShortcut } from "@/lib/qc-video-shortcut";

const key = (k: string, extra = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...extra });

describe("pintasan keyboard video QC", () => {
  it("memetakan spasi dan panah", () => {
    expect(qcVideoShortcut(key(" "))).toBe("toggle");
    expect(qcVideoShortcut(key("ArrowLeft"))).toBe("back");
    expect(qcVideoShortcut(key("ArrowRight"))).toBe("forward");
    expect(qcVideoShortcut(key("Enter"))).toBeNull();
  });
  it("membiarkan pintasan browser", () => {
    expect(qcVideoShortcut(key("ArrowLeft", { altKey: true }))).toBeNull();
    expect(qcVideoShortcut(key("ArrowRight", { metaKey: true }))).toBeNull();
  });
  it("lompat 5 detik dan berhenti di batas video", () => {
    expect(qcSeekTarget(20, 55, "back")).toBe(15);
    expect(qcSeekTarget(20, 55, "forward")).toBe(25);
    expect(qcSeekTarget(3, 55, "back")).toBe(0);
    expect(qcSeekTarget(53, 55, "forward")).toBe(55);
  });
});
