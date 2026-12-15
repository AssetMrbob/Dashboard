import { describe,it,expect } from "vitest";
import { apiCalendarPerformance,comparablePerformance,publishingDetected,leadTrendFromSnapshots,type PlatformResults,type Plan } from "@/lib/marketing-calendar";
import type { AdsSnapshot } from "@/lib/ads-creative";
import type { ApiAdRow } from "@/lib/integrasi/ads-api";

describe("marketing calendar overview",()=>{
 it("does not fabricate trend points",()=>expect(leadTrendFromSnapshots([],"2026-12-01","2026-12-15")).toEqual([]));
 it("keeps conversion totals including unnamed campaigns separate from leads",()=>{
 const google=apiCalendarPerformance("google",[{campaign:"",adName:"Unnamed",impressions:10,clicks:2,ctr:20,conversions:3}] as ApiAdRow[],"2026-12-01","2026-12-14");
 const sources:PlatformResults={google:{data:google,status:"ready"},meta:{data:null,status:"missing"},tiktok:{data:null,status:"error"}};
 expect(google.conversions).toBe(3);expect(google.leads).toBeNull();expect(comparablePerformance(sources,"all")).toMatchObject({served:1,partial:true});expect(publishingDetected({ads_platform:"meta",ads_campaign:"Holiday"} as Plan,sources)).toBe(false);
 });
 it("selects the latest comparable snapshot for each date",()=>{
 const row=(id:number,start:string,end:string,leads:string,imported:string)=>({id,period_start:start,period_end:end,row_count:1,imported_at:imported,rows:[{ADVERTISER:"RYANT",PRODUK:"HOLIDAY",CAMPAIGN:"Holiday",IMPRESSION:"100",LEADS:leads,"NAMA IKLAN":"A","LINK CLICKS":"2","CTR %":"2"}]} as AdsSnapshot);
 expect(leadTrendFromSnapshots([row(1,"2026-12-01","2026-12-05","3","2026-12-06"),row(2,"2026-12-01","2026-12-05","4","2026-12-07"),row(3,"2026-12-01","2026-12-10","8","2026-12-11"),row(4,"2026-12-02","2026-12-12","99","2026-12-13")],"2026-12-01","2026-12-15")).toEqual([{date:"2026-12-05",value:4},{date:"2026-12-10",value:8}]);
 });
});
