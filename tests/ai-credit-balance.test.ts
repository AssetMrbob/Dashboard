import { describe, expect, it } from "vitest";
import { estimateCredit, type CreditSnapshot } from "@/lib/ai/credit-balance";
const snapshot:CreditSnapshot={balance_usd:5,baseline_cost_usd:0.08,anchor_start:1796083200,confirmed_at:"2026-12-15T03:00:00Z",costs_fetched_at:"2026-12-15T03:00:00Z"};
const current={start:snapshot.anchor_start,total:0.28,fetchedAt:"2027-01-01T03:00:00Z"};
describe("manual OpenAI credit balance",()=>{
  it("subtracts only newly reported costs, including across months",()=>expect(estimateCredit(snapshot,current)).toBeCloseTo(4.8));
  it("does not pretend costs before the snapshot were paid from the new balance",()=>expect(estimateCredit(snapshot,{...current,total:0.08})).toBe(5));
  it("does not show a balance when provider data is stale, missing or incompatible",()=>{
    expect(estimateCredit(snapshot,null)).toBeNull();
    expect(estimateCredit(snapshot,{...current,start:1})).toBeNull();
    expect(estimateCredit(snapshot,{...current,total:0.01})).toBeNull();
    expect(estimateCredit(snapshot,{...current,fetchedAt:"2026-12-14T03:00:00Z"})).toBeNull();
  });
  it("does not show a negative prepaid balance",()=>expect(estimateCredit(snapshot,{...current,total:10})).toBe(0));
});
