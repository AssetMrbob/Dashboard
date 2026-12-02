import { describe, expect, it } from "vitest";
import { followerBaseline, previousYearDate, isFollowerTarget, effectiveFollowerTarget } from "./follower-target-yoy";
import type { KpiIndicator, Period } from "./types";

const period:Period={id:"p",start_date:"2026-11-10",end_date:"2026-11-12",status:"berjalan"};
const history=[{recorded_date:"2025-11-10",net_growth:200,sumber:"api"},{recorded_date:"2025-11-11",net_growth:-10,sumber:"api"},{recorded_date:"2025-11-12",net_growth:810,sumber:"api"}];
const indicator:KpiIndicator={id:"i",user_id:"u",period_id:"p",sort_order:1,name:"Pertumbuhan follower bersih ≥10%",weight:20,target:990,unit:"angka",source:"semi_otomatis",direction:"max",rule:"Instagram"};

describe("Instagram follower YoY target",()=>{
  it("uses net growth of matching dates plus ten percent",()=>{
    const b=followerBaseline(period,history);
    expect(b).toEqual({start:"2025-11-10",end:"2025-11-12",net:1000,target:1100});
    expect(effectiveFollowerTarget(indicator,b).target).toBe(1100);
    expect(indicator.target).toBe(990);
  });
  it("retains manual target when synchronized history is incomplete or missing",()=>{
    expect(followerBaseline(period,[])).toBeNull();
    expect(followerBaseline(period,history.slice(0,2))).toBeNull();
    expect(followerBaseline(period,[...history.slice(0,2),{...history[2],sumber:"manual"}])).toBeNull();
    expect(followerBaseline(period,[...history.slice(0,2),{...history[2],net_growth:null}])).toBeNull();
    expect(effectiveFollowerTarget(indicator,null).target).toBe(990);
  });
  it("rejects duplicate dates and nonpositive baselines",()=>{
    expect(followerBaseline(period,[...history,history[0]])).toBeNull();
    expect(followerBaseline(period,history.map(r=>({...r,net_growth:0})))).toBeNull();
    expect(followerBaseline(period,history.map(r=>({...r,net_growth:-2})))).toBeNull();
  });
  it("does not retroactively change archived periods or other metrics",()=>{
    expect(followerBaseline({...period,status:"arsip"},history)).toBeNull();
    expect(isFollowerTarget({...indicator,name:"Pertumbuhan follower TikTok"})).toBe(false);
    expect(effectiveFollowerTarget({...indicator,name:"Views"},followerBaseline(period,history)).target).toBe(990);
  });
  it("handles leap dates and rounds fractional targets upward",()=>{
    expect(previousYearDate("2028-02-29")).toBe("2027-02-28");
    expect(followerBaseline({...period,end_date:period.start_date},[{...history[0],net_growth:101}])?.target).toBe(112);
  });
});
