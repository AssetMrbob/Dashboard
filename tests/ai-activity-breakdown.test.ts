import { describe,expect,it } from "vitest";
import { summarizeAiActivity } from "@/lib/ai/activity-breakdown";

describe("AI activity breakdown",()=>{
  it("aggregates by account and feature without double-counting errors",()=>{
    const result=summarizeAiActivity([
      {feature:"meeting_ai",user_id:"a",nickname:"A",paid_requests:4,cache_hits:1},
      {feature:"deep_insight",user_id:"a",nickname:"A",paid_requests:1,cache_hits:0},
      {feature:"meeting_ai",user_id:"b",nickname:"B",paid_requests:2,cache_hits:0},
      {feature:"meeting_ai",user_id:"c",nickname:"C",paid_requests:0,cache_hits:0},
    ]);
    expect(result.total).toBe(8);
    expect(result.features.map(r=>[r.label,r.total])).toEqual([["Meeting AI",7],["Deep Insight",1]]);
    expect(result.users.map(r=>[r.label,r.total])).toEqual([["A",6],["B",2]]);
  });
  it("includes cache-only use and keeps distinct accounts with the same nickname",()=>{
    const result=summarizeAiActivity([
      {feature:"meeting_ai",user_id:"a",nickname:"A",paid_requests:0,cache_hits:2},
      {feature:"meeting_ai",user_id:"b",nickname:"A",paid_requests:1,cache_hits:0},
    ]);
    expect(result.users.map(r=>r.label)).toEqual(["A (1)","A (2)"]);
    expect(result.total).toBe(3);
  });
  it("handles empty logs without inventing activity",()=>expect(summarizeAiActivity([])).toEqual({features:[],users:[],total:0}));
});
