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

// Mention labels must survive copying and revision text comparison, including nested blocks.
it("preserves inline mention labels",()=>{
 const mark={type:"scriptMention",props:{userId:"00000000-0000-0000-0000-000000000001",label:"Dewi"}};
 expect(blocksToText([{type:"paragraph",content:[{type:"text",text:"Cek "},mark,{type:"text",text:" ya"}]}])).toBe("Cek @Dewi ya");
 expect(blocksToText([{type:"columnList",children:[{type:"column",children:[{type:"paragraph",content:[mark]}]}]}])).toBe("@Dewi");
});
