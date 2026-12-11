import { describe,expect,it } from "vitest";
import { campaignProposal,type KpiCampaign } from "@/lib/kpi-campaign";
import { youtubeVideoId } from "@/lib/youtube-kpi";
import { usulanOtomatis,type ContentItemMetric,type Data } from "@/lib/kpi-otomatis";
import type { Period } from "@/lib/types";
import { countFinalVideos,rombonganProgress,type QcVideoOutput } from "@/lib/kpi-qc-outputs";
const period:Period={id:"p",start_date:"2026-12-08",end_date:"2027-01-04",status:"berjalan"};
const campaign:KpiCampaign={id:"a",period_id:"p",title:"Campaign A",creator_id:"c",approved:true,executed:true,cross_division:true};
describe("Phase 2 shared sources",()=>{
 it("one campaign feeds Cindy, Dewi and SPV with different predicates",()=>{
  const rows=[campaign,{...campaign,id:"b",approved:false,executed:false,cross_division:false}];
  expect(campaignProposal({name:"Creative campaign lolos approval"},{id:"c",role:"member"},period,rows)?.nilai).toBe(1);
  expect(campaignProposal({name:"Ide kreatif tim"},{id:"d",role:"leader"},period,rows)?.nilai).toBe(2);
  expect(campaignProposal({name:"Ide campaign lintas divisi dieksekusi"},{id:"b",role:"super_admin"},period,rows)?.nilai).toBe(1);
  expect(campaignProposal({name:"Ide kreatif tim"},{id:"d",role:"leader"},period,rows.map(r=>({...r,executed:false})))?.nilai).toBe(1);
  expect(campaignProposal({name:"Ide kreatif tim"},{id:"d",role:"leader"},period,null)).toBeNull();
 });
 it("canonical YouTube ID and scope, strict views threshold",()=>{
  expect(youtubeVideoId("https://youtu.be/AbCdEf12345?t=1")).toBe("AbCdEf12345");
  expect(youtubeVideoId("https://www.youtube.com/watch?v=AbCdEf12345")).toBe("AbCdEf12345");
  expect(youtubeVideoId("https://evil.example/watch?v=AbCdEf12345")).toBeNull();
  const p=(views:number,pic_id:string):ContentItemMetric=>({platform:"youtube",format:"reels_video",pic_id,publish_at:"2026-12-03T00:00:00Z",views,reach:0,likes:0,comments:0,shares:0,saves:0,watch_time_seconds:0,retention_rate_3s:null,engagement_rate:0,is_viral:false});
  const d:Data={start:period.start_date,end:period.end_date,todos:[],projects:[],laporanTanggal:[],outputTypes:[],userId:"ajib",contentMetrics:[p(1001,"ajib"),p(1000,"ajib"),p(5000,"other")]};
  expect(usulanOtomatis({id:"y",name:"Winning content (YouTube >1.000 views)",source:"otomatis"},d)?.nilai).toBe(1);
 });
});

describe("Final QC and explicit rombongan denominator",()=>{
 it("counts final ACC once, does not count pending SPV or duplicate final link",()=>{
  const row:QcVideoOutput={id:"1",creator_id:"a",format:"Iklan",type:"video",status:"acc",layer:1,acc_at:"2026-12-09T05:00:00Z",spv_acc_at:null,qc_rounds:[{layer:1,round_no:1,decision:"revisi",file_url:"https://drive.google.com/file/d/old/view"},{layer:1,round_no:2,decision:"acc",file_url:"https://drive.google.com/file/d/one/view"}]};
  expect(countFinalVideos([row,{...row,id:"2"},{...row,id:"3",layer:2,status:"menunggu"}],"Iklan",period.start_date,period.end_date,new Set(["a"]))).toBe(1);
  expect(countFinalVideos(undefined,"Iklan",period.start_date,period.end_date,new Set(["a"]))).toBeNull();
  expect(countFinalVideos([{...row,qc_rounds:[]}],"Iklan",period.start_date,period.end_date,new Set(["a"]))).toBeNull();
 });
 it("uses approved explicitly classified requests, missing denominator is null",()=>{
  const row={request_type:"Video Rombongan",status:"selesai",review_status:"disetujui",requested_deadline:"2026-12-15",completed_at:"2026-12-14T05:00:00Z"};
  expect(rombonganProgress([row,{...row,status:"proses",completed_at:null},{...row,request_type:"Video"}],period.start_date,period.end_date)?.percent).toBe(50);
  expect(rombonganProgress([{...row,request_type:"Video"}],period.start_date,period.end_date)).toBeNull();
 });
});
