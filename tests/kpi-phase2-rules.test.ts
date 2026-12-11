import { describe,expect,it } from "vitest";
import { campaignProposal,type KpiCampaign } from "@/lib/kpi-campaign";
import { youtubeVideoId } from "@/lib/youtube-kpi";
import { usulanOtomatis,type ContentItemMetric,type Data } from "@/lib/kpi-otomatis";
import type { Period } from "@/lib/types";
import { todoProductionProposal,productionCount,type ProductionTodo } from "@/lib/kpi-todo-production";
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

describe("To-do production",()=>{
 const row:ProductionTodo={todo_id:"1",title:"Ad A",work_url:"https://example.com/a",output_type:"Video Iklan",bucket:"video_ads",completed_on:"2026-12-09",duplicate_count:0,fingerprint:"fp",decision:"counted"};
 it("counts only verified or unique rows; pending and excluded duplicates do not count",()=>{
  expect(productionCount([row,{...row,todo_id:"2",decision:"pending"},{...row,todo_id:"3",decision:"excluded"},{...row,todo_id:"4",decision:"verified"}],"video_ads")).toEqual({count:2,pending:1});
  expect(productionCount(undefined,"video_ads")).toBeNull();
  expect(todoProductionProposal("Video iklan dealdone",[row],undefined,period.start_date,period.end_date)).toEqual({nilai:1,info:"1 To-do 100% dengan link karya"});
 });
 it("uses classified To-do outputs, not request completion, for group video numerator",()=>{
  const req={request_type:"Video Rombongan",status:"proses",review_status:"disetujui",requested_deadline:"2026-12-15",completed_at:null};
  expect(todoProductionProposal("Video rombongan dealdone",[{...row,bucket:"video_group"}],[req,req],period.start_date,period.end_date)?.nilai).toBe(50);
  expect(todoProductionProposal("Video rombongan dealdone",[],[],period.start_date,period.end_date)).toBeNull();
 });
});
