import { describe, expect, it } from "vitest";
import { blocksToText } from "@/lib/block-text";

describe("blocksToText", () => {
  it("copies the actual nested script content and table cells", () => {
    const blocks = [
      { type: "heading", content: [{ type: "text", text: "Hook" }] },
      { type: "paragraph", content: [{ type: "text", text: "Kalimat pertama " }, { type: "text", text: "penting" }] },
      { type: "bulletListItem", content: [{ type: "text", text: "Scene 1" }], children: [
        { type: "paragraph", content: [{ type: "text", text: "Detail visual" }] },
      ] },
      { type: "table", content: { type: "tableContent", rows: [{ cells: [[{ type: "text", text: "Kolom A" }], [{ type: "text", text: "Kolom B" }]] }] } },
    ];
    expect(blocksToText(blocks)).toContain("# Hook\n\nKalimat pertama penting\n\n- Scene 1\n\nDetail visual");
    expect(blocksToText(blocks)).toContain("Kolom A\tKolom B");
  });
});
