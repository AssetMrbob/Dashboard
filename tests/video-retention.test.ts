import {describe,it,expect} from "vitest";
import {videoRetention} from "@/lib/video-retention";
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
