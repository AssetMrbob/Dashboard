import {describe,it,expect} from "vitest";
import {retainSuccessful,usageRefreshDue,isUsageStale} from "@/lib/ai/usage-snapshot";
import {estimateCredit} from "@/lib/ai/credit-balance";
type Result={ok:true;fetchedAt:string;data:number}|{ok:false;reason:"rate_limit"|"unavailable"|"unauthorized"};
const previous:Result={ok:true,fetchedAt:"2026-12-15T03:00:00Z",data:0.079413};
describe("official usage reliability",()=>{
 it("keeps actual data on temporary failure, not invented zero",()=>{
   expect(retainSuccessful<Result>({ok:false,reason:"rate_limit"},previous)).toEqual(previous);
   expect(retainSuccessful<Result>({ok:false,reason:"unavailable"},previous)).toEqual(previous);
   expect(retainSuccessful<Result>({ok:false,reason:"unauthorized"},previous)).toEqual({ok:false,reason:"unauthorized"});
 });
 it("never fabricates data on a cold cache",()=>expect(retainSuccessful<Result>({ok:false,reason:"rate_limit"},undefined)).toEqual({ok:false,reason:"rate_limit"}));
 it("replaces last data on success",()=>expect(retainSuccessful<Result>({ok:true,data:0.1,fetchedAt:"2026-12-15T03:15:00Z"},previous)).toMatchObject({data:0.1}));
 it("enforces the shared cooldown",()=>{
   expect(usageRefreshDue(previous.fetchedAt,Date.parse("2026-12-15T03:14:59Z"))).toBe(false);
   expect(usageRefreshDue(previous.fetchedAt,Date.parse("2026-12-15T03:15:00Z"))).toBe(true);
   expect(isUsageStale(previous.fetchedAt,Date.parse("2026-12-15T03:16:00Z"))).toBe(true);
 });
 it("does not calculate a balance without a confirmed cost baseline",()=>{
  expect(estimateCredit({balance_usd:5,baseline_cost_usd:null,anchor_start:1796083200,confirmed_at:previous.fetchedAt,costs_fetched_at:null},{total:0.08,start:1796083200,fetchedAt:previous.fetchedAt})).toBeNull();
 });
});
