import type { Usulan } from "@/lib/kpi-otomatis";
export type ProductionTodo={todo_id:string;title:string;work_url:string;output_type:string;bucket:string;completed_on:string;duplicate_count:number;fingerprint:string;decision:"counted"|"verified"|"pending"|"excluded";ownerLabel?:string;matches?:{title:string;work_url:string;output_type:string;completed_on:string;owner:string}[]};
export type RombonganRequest={id?:string;title?:string;result_url?:string|null;request_type?:string;status:string;review_status:string;requested_deadline:string|null;completed_at:string|null};
export const productionBucket=(name:string):string|null=>{
 const n=name.toLowerCase();
 if(!n.includes("dealdone"))return null;
 if(n.includes("naskah ig"))return "script_ig";if(n.includes("naskah tiktok"))return "script_tt";
 if(n.includes("naskah iklan"))return "script_ads";if(n.includes("naskah youtube"))return "script_yt";
 if(n.includes("video ig"))return "video_ig";if(n.includes("video tiktok"))return "video_tt";
 if(n.includes("video iklan"))return "video_ads";if(n.includes("video youtube"))return "video_yt";if(n.includes("video rombongan"))return "video_group";
 if(n.includes("thumbnail ig"))return "thumb_ig";if(n.includes("thumbnail youtube"))return "thumb_yt";
 if(n.includes("konten grafis"))return "graphic_ig";if(n.includes("desain request"))return "graphic_request";return null;
};
export function productionCount(rows:ProductionTodo[]|undefined,bucket:string):{count:number;pending:number}|null{
 if(!rows)return null;
 const own=rows.filter(x=>x.bucket===bucket);
 return {count:own.filter(x=>x.decision==="counted"||x.decision==="verified").length,pending:own.filter(x=>x.decision==="pending").length};
}
export function todoProductionProposal(name:string,rows:ProductionTodo[]|undefined,requests:RombonganRequest[]|undefined,start:string,end:string):Usulan|null{
 const bucket=productionBucket(name);if(!bucket)return null;
 const r=productionCount(rows,bucket);if(!r)return null;
 let nilai=r.count;let info=r.count+" To-do 100% dengan link karya";
 const ambiguous=rows?.filter(x=>x.bucket===bucket.split("_")[0]+"_unclassified").length??0;if(ambiguous)info+="; "+ambiguous+" output perlu klasifikasi platform";
 if(bucket==="video_group"){
  if(!requests)return null;
  const total=requests.filter(x=>x.request_type?.trim().toLowerCase()==="video rombongan"&&x.review_status==="disetujui"&&x.status!=="dibatalkan"&&x.requested_deadline&&x.requested_deadline>=start&&x.requested_deadline<=end).length;
  if(!total)return null;nilai=Math.round(Math.min(1,r.count/total)*1000)/10;info+="; target dari "+total+" request Video Rombongan";
 }
 return {nilai,info};
}
