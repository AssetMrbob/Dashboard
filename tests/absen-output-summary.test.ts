import { describe, expect, it } from "vitest";
import { summarizeAbsenTodos } from "@/lib/absen-output-summary";

const task = (id: string, extra: Partial<Parameters<typeof summarizeAbsenTodos>[0][number]> = {}) => ({ id, title: id, category: "Copywriting / Naskah", output_type: null, done: true, ...extra });

describe("Absen output summary", () => {
  it("uses actual shared script metadata, not words in a title", () => {
    const tasks = [task("a"), task("b"), task("c"), task("d"), task("take", {category:"Take",output_type:"Video"}), task("pending",{done:false})];
    const result = summarizeAbsenTodos(tasks, [
      {todo_id:"a",script_kind:"content",platform:"instagram",format:"grafis"},
      {todo_id:"b",script_kind:"content",platform:"instagram",format:"carousel"},
      {todo_id:"c",script_kind:"content",platform:"tiktok",format:"reels_video"},
      {todo_id:"d",script_kind:"content",platform:"instagram",format:null},
    ]);
    expect(result.items).toEqual(expect.arrayContaining([{label:"Naskah Grafis",count:2},{label:"Naskah TikTok",count:1},{label:"Naskah IG (format belum diisi)",count:1},{label:"Take",count:1}]));
    expect(result.pending).toBe(1);
  });
  it("counts QC works once, separately from production activity", () => {
    const qc = {qc_activity_type:"video" as const,qc_activity_items:[{id:"one",title:"A",decision:"acc" as const,link:""},{id:"two",title:"B",decision:"revisi" as const,link:""}]};
    expect(summarizeAbsenTodos([task("a",qc),task("b",qc),task("c",{category:"Take",output_type:"Video"})]).items).toEqual([{label:"QC Video",count:2},{label:"Take",count:1}]);
  });
  it("does not invent a format when metadata is unavailable", () => {
    expect(summarizeAbsenTodos([task("a",{title:"Naskah TikTok?"})]).items).toEqual([{label:"Naskah (format belum teridentifikasi)",count:1}]);
  });
});
