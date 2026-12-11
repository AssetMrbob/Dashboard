import { describe, expect, it } from "vitest";
import { engagementPassRate, socialWinning, freshWinningAds, meanScore, type SocialKpiPost } from "@/lib/linked-kpi-rules";
import { usulanOtomatis, type Data, type ContentItemMetric } from "@/lib/kpi-otomatis";

const p = (platform: string, views: number, er: number, extra: Partial<SocialKpiPost> = {}): SocialKpiPost => ({ platform, views, engagement_rate: er, format:"reels_video", pic_id:null, ...extra });
describe("Linked KPI decisions", () => {
  it("uses measured percentage of posts at ER >= 4%, not average ER", () => {
    expect(engagementPassRate([p("instagram", 1, 4),p("instagram", 2, 2)])).toBe(50);
    expect(engagementPassRate([p("instagram", 1, 0)])).toBe(0);
    expect(engagementPassRate([p("instagram", 1, 0,{engagementAvailable:false})])).toBeNull();
  });
  it("wins by 2x platform mean OR strict view threshold and counts once", () => {
    const rows=[p("instagram",10,12),p("instagram",30001,1),p("instagram",30000,1),p("tiktok",100001,2),p("tiktok",100000,2)];
    expect(socialWinning(rows,rows)).toEqual([rows[0],rows[1],rows[3]]);
    expect(socialWinning(rows,[rows[0]])).toEqual([rows[0]]);
  });
  it("does not call zero ER winning or missing metrics zero", () => {
    expect(socialWinning([p("instagram",30,0)],[p("instagram",30,0)])).toEqual([]);
    const missing=p("instagram",0,0,{viewsAvailable:false,engagementAvailable:false});
    expect(socialWinning([missing],[missing])).toBeNull();
  });
  it("deduplicates approved new creatives and excludes recycled ads or unverified upload dates", () => {
    const fresh={contentId:"A",originalPublishedDate:"2026-12-03",leaderConfirmedFresh:true,leaderMarkedWinning:true,creatorId:"c",editorId:"e"};
    const rows=[fresh,{...fresh},{...fresh,contentId:"B",originalPublishedDate:"2026-11-30"},{...fresh,contentId:"C",originalPublishedDate:null},{...fresh,contentId:"D",leaderMarkedWinning:false},{...fresh,contentId:"E",leaderConfirmedFresh:false}];
    expect(freshWinningAds(rows,"2026-12-01","2026-12-28")).toBe(1);
    expect(freshWinningAds(rows,"2026-12-01","2026-12-28","e")).toBe(1);
    expect(freshWinningAds(rows,"2026-12-01","2026-12-28","other")).toBe(0);
  });
  it("does not assume missing member scores are zero",()=>{
    expect(meanScore([90,80,100])).toBe(90);
    expect(meanScore([90,null])).toBeNull();
  });
  it("keeps old rules and restricts active-period video views to credited editor",()=>{
    const post=(views:number,pic_id:string):ContentItemMetric=>({...p("instagram",views,2,{pic_id}),publish_at:"2026-12-02T00:00:00Z",reach:0,likes:0,comments:0,shares:0,saves:0,watch_time_seconds:0,retention_rate_3s:null,is_viral:false});
    const d:Data={start:"2026-12-08",end:"2027-01-04",todos:[],projects:[],laporanTanggal:[],outputTypes:[],contentMetrics:[post(34000,"a"),post(1000,"b")],userId:"a",socialScope:"video"};
    expect(usulanOtomatis({id:"x",name:"Avg views Instagram ≥17k",unit:"%",source:"otomatis"},d)?.nilai).toBe(200);
  });
});
