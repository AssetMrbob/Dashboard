import { describe, expect, it } from "vitest";
import { reportBlockRows } from "@/lib/meeting-ai/report-blocks";

describe("Meeting AI edited report",()=>{
  it("reads only document text and keeps action data separate",()=>{
    expect(reportBlockRows([
      {type:"heading",content:[{type:"text",text:"Ringkasan"}]},
      {type:"paragraph",content:[{type:"text",text:"Keputusan "},{type:"text",text:"tim"}]},
      {type:"bulletListItem",content:"Tindak lanjut"},
    ])).toEqual([
      {kind:"heading",text:"Ringkasan"},
      {kind:"paragraph",text:"Keputusan tim"},
      {kind:"bullet",text:"Tindak lanjut"},
    ]);
  });
});
