import {describe,it,expect} from "vitest";
import {analyticsFormat,videoRetention} from "@/lib/video-retention";
describe("retention display without fabricated measurements",()=>{
  it("keeps absent values unavailable",()=>expect(videoRetention(true,true)).toEqual({hookRate:null,watchSeconds:null,skipRate:null}));
  it("ignores zero defaults in synchronized legacy metric rows",()=>expect(videoRetention(true,true,undefined,{sumber:"api",watch_time_seconds:0,retention_rate_3s:0})).toEqual({hookRate:null,watchSeconds:null,skipRate:null}));
  it("preserves explicit measured zero and full skip",()=>expect(videoRetention(true,true,{watchSeconds:0,skipRate:100})).toEqual({hookRate:0,watchSeconds:0,skipRate:100}));
  it("prioritizes synchronized post values",()=>expect(videoRetention(true,true,{watchSeconds:7,skipRate:25},{sumber:"api",watch_time_seconds:9,retention_rate_3s:50})).toEqual({hookRate:75,watchSeconds:7,skipRate:25}));
  it("does not interpret TikTok skip as Instagram hook",()=>expect(videoRetention(true,false,{watchSeconds:4,skipRate:20})).toEqual({hookRate:null,watchSeconds:4,skipRate:null}));
  it("rejects invalid, manual and non-video measurements",()=>{
    expect(videoRetention(true,true,{watchSeconds:-1,skipRate:101},{sumber:"manual",watch_time_seconds:8,retention_rate_3s:80})).toEqual({hookRate:null,watchSeconds:null,skipRate:null});
    expect(videoRetention(false,true,{watchSeconds:5,skipRate:20})).toEqual({hookRate:null,watchSeconds:null,skipRate:null});
  });
  it("accepts positive synchronized legacy values when post data is absent",()=>expect(videoRetention(true,false,undefined,{sumber:"api",watch_time_seconds:5,retention_rate_3s:70})).toEqual({hookRate:70,watchSeconds:5,skipRate:null}));
});

describe("native publication format for retention",()=>{
  it("shows retention for a native Reel even if calendar format is missing or wrong",()=>{
    for(const format of [null,"grafis","carousel"] as const){
      expect(analyticsFormat(format,"reel")).toBe("reels_video");
      const result=videoRetention(analyticsFormat(format,"reel")==="reels_video",true,{skipRate:70.9,watchSeconds:6.074});
      expect(result.hookRate).toBeCloseTo(29.1);expect(result.watchSeconds).toBe(6.074);
    }
  });
  it("does not treat native feed posts as videos",()=>{
    expect(analyticsFormat("reels_video","feed")).toBe("carousel");
    expect(analyticsFormat("grafis","feed")).toBe("grafis");
    expect(videoRetention(analyticsFormat(null,"feed")==="reels_video",true,{skipRate:20,watchSeconds:5})).toEqual({hookRate:null,watchSeconds:null,skipRate:null});
  });
  it("keeps the existing format when native kind is absent, and supports TikTok video",()=>{
    expect(analyticsFormat("reels_video")).toBe("reels_video");
    expect(analyticsFormat(null)).toBeNull();
    expect(analyticsFormat(null,"video")).toBe("reels_video");
  });
});
