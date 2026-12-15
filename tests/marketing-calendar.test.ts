import { describe,it,expect } from "vitest";
import { monthRange,actualQuantity,calendarPerformance,apiCalendarPerformance,comparablePerformance,publishingDetected,leadTrendFromSnapshots,type PlatformResults,type Plan,type PlanProject } from "@/lib/marketing-calendar";
describe("marketing calendar",()=>{
 it("handles December rollover and invalid month",()=>{
  expect(monthRange("2026-12","2026-12-15").next).toBe("2027-01-01");
  expect(monthRange("2027-13","2026-12-15").month).toBe("2026-12");
 });
 it("does not convert arbitrary project progress into completed assets",()=>{
  const p={kind:"production",quantity:4,asset_type:"video"} as Plan;
  const project={target_value:4,target_unit:"video",actual_value:2,progress:75} as PlanProject;
  expect(actualQuantity(p,project)).toBe(2);
  expect(actualQuantity(p,{...project,target_unit:"task"})).toBeNull();
  expect(actualQuantity(p,undefined)).toBeNull();
 });
 it("does not invent unavailable performance",()=>expect(calendarPerformance(null)).toBeNull());
});
