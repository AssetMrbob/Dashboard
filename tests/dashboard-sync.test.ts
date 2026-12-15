import {describe,it,expect} from "vitest";
import {isNewerVersion,isSyncSignal,shouldRefreshRoute,type SyncSignal} from "@/lib/dashboard-sync";
describe("dashboard invalidation",()=>{
  const scopes=(...values:SyncSignal[])=>new Set(values);
  it("refreshes script, QC and related work",()=>{
    expect(shouldRefreshRoute("/preview-dashboard/scripts-v3/123",scopes("workflow"))).toBe(true);
    expect(shouldRefreshRoute("/preview-dashboard/qc-v3",scopes("workflow"))).toBe(true);
    expect(shouldRefreshRoute("/preview-dashboard/request-v3/123",scopes("workflow"))).toBe(true);
  });
  it("keeps unrelated routes quiet, but refreshes all after recovery",()=>{
    expect(shouldRefreshRoute("/preview-dashboard/booking-v3",scopes("metrics"))).toBe(false);
    expect(shouldRefreshRoute("/preview-dashboard/booking-v3",scopes("all"))).toBe(true);
    expect(shouldRefreshRoute("/preview-dashboard/staff-v3",scopes("work"))).toBe(true);
  });
  it("rejects unrecognized signal payloads",()=>{
    expect(isSyncSignal("workflow")).toBe(true);
    expect(isSyncSignal({id:"private"})).toBe(false);
    expect(isSyncSignal("unknown")).toBe(false);
  });
  it("orders PostgreSQL microsecond versions without rolling backwards",()=>{
    expect(isNewerVersion("2026-12-15T00:00:00.000002+00:00","2026-12-15T00:00:00.000001Z")).toBe(true);
    expect(isNewerVersion("2026-12-15T00:00:00.000001Z","2026-12-15T00:00:00.000002Z")).toBe(false);
    expect(isNewerVersion("2026-12-15T00:00:00.000001Z","2026-12-15T00:00:00.000001+00:00")).toBe(false);
  });
});
