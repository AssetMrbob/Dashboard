import { describe, it, expect } from "vitest";
import { canWriteKpi, isSubmittableKpi, canReviewStoredKpi } from "@/lib/kpi-operational";
describe("KPI operational guards", () => {
  it("requires operational mode and active period", () => {
    expect(canWriteKpi(true,false,"berjalan")).toBe(true);
    expect(canWriteKpi(false,false,"berjalan")).toBe(false);
    expect(canWriteKpi(true,true,"berjalan")).toBe(false);
    expect(canWriteKpi(true,false,"arsip")).toBe(false);
    expect(canWriteKpi(true,false,"akan_datang")).toBe(false);
    expect(canWriteKpi(true,false,undefined)).toBe(false);
  });
  it("never resubmits validated rows",()=> {
    expect(isSubmittableKpi("valid",true,12,true)).toBe(false);
    expect(isSubmittableKpi("valid",false,12,true)).toBe(false);
  });
  it("allows new drafts including zero but not empty values",()=>{
    expect(isSubmittableKpi("kosong",false,0,true)).toBe(true);
    expect(isSubmittableKpi("draft",false,null,true)).toBe(false);
  });
  it("requires edits or rejection before resubmitting existing rows",()=>{
    expect(isSubmittableKpi("diajukan",false,12,true)).toBe(false);
    expect(isSubmittableKpi("diajukan",true,12,true)).toBe(true);
    expect(isSubmittableKpi("ditolak",false,12,true)).toBe(true);
  });
  it("reviews persisted, unchanged submitted versions only",()=>{
    expect(canReviewStoredKpi("diajukan","version",false)).toBe(true);
    expect(canReviewStoredKpi("diajukan",undefined,false)).toBe(false);
    expect(canReviewStoredKpi("diajukan","version",true)).toBe(false);
    expect(canReviewStoredKpi("valid","version",false)).toBe(false);
  });
});
