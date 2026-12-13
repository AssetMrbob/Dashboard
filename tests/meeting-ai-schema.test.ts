import { describe, expect, it } from "vitest";
import { AnalysisSchema } from "../src/lib/meeting-ai/schema";
const valid = {
  executive_summary:"Ringkasan", detailed_summary:"Pembahasan", discussions:[], decisions:[], pending_decisions:[],
  actions:[{title:"Susun materi",description:"",pic:null,deadline:null,priority:"normal",source_reference:null}],
  risks:[],open_issues:[],ideas:[],recommendations:[],next_agenda:[],follow_up:[],
};
describe("Meeting AI structured output",()=>{
  it("accepts unassigned actions without fabricating PIC or deadline",()=>expect(AnalysisSchema.parse(valid).actions[0].pic).toBeNull());
  it("rejects malformed priority and excessive action lists",()=>{
    expect(AnalysisSchema.safeParse({...valid,actions:[{...valid.actions[0],priority:"urgent"}]}).success).toBe(false);
    expect(AnalysisSchema.safeParse({...valid,actions:Array(51).fill(valid.actions[0])}).success).toBe(false);
  });
});
