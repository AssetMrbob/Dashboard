import { describe, it, expect } from "vitest";
import { newOutput, validOutputs, aspectRatio, allOutputQcDone, uniqueOutputs } from "../src/lib/project-brief";

describe("smart project brief", () => {
  it("uses print defaults but requires positive dimensions", () => {
    const p = newOutput("print");
    expect(p.color).toBe("CMYK");
    expect(p.format).toBe("PDF Print");
    expect(validOutputs([p])).toBe(false);
    expect(validOutputs([{...p,width:200,height:100}])).toBe(true);
  });
  it("presets story and feed with correct ratios", () => {
    const story = newOutput("story"), feed = newOutput("feed");
    expect([story.width,story.height,aspectRatio(story.width,story.height)]).toEqual([1080,1920,"9:16"]);
    expect(aspectRatio(feed.width,feed.height)).toBe("4:5");
    expect(validOutputs([story,feed])).toBe(true);
    expect(aspectRatio(200,100)).toBe("2:1");
  });
  it("requires all QC across outputs", () => {
    const done = {...newOutput("story"),qc:[true,true,true,true]};
    expect(allOutputQcDone([done])).toBe(true);
    expect(allOutputQcDone([done,newOutput("feed")])).toBe(false);
  });
  it("shows an identical specification once without collapsing distinct QC states", () => {
    const output = {...newOutput("print"), width:10, height:15};
    expect(uniqueOutputs([output, {...output}, {...output, qc:[true,false,false,false]}])).toHaveLength(2);
  });
});
