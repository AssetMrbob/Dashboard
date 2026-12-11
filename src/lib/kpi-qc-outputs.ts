import { todayWib } from "@/lib/date";
import { workLinkKey } from "@/lib/work-link";

export type QcVideoOutput={id:string;creator_id:string;format:string;type:string;status:string;layer:number;acc_at:string|null;spv_acc_at:string|null;qa_only?:boolean;qc_rounds?:{layer:number;round_no:number;decision:string|null;file_url:string|null}[]};
export type RombonganRequest={request_type?:string;status:string;review_status:string;requested_deadline:string|null;completed_at:string|null};

/** One final ACC per QC item and unique final file, never one per revision. */
export function countFinalVideos(rows:QcVideoOutput[]|undefined,format:string,start:string,end:string,owners:ReadonlySet<string>):number|null{
 if(!rows)return null;
 const keys=new Set<string>();
 for(const row of rows){
  if(row.qa_only||row.type!=="video"||row.format.toLowerCase()!==format.toLowerCase()||row.status!=="acc"||!owners.has(row.creator_id))continue;
  const finalAt=row.layer===2?row.spv_acc_at:row.acc_at;
  if(!finalAt)continue;
  const date=todayWib(new Date(finalAt));if(date<start||date>end)continue;
  const round=(row.qc_rounds??[]).filter(r=>r.layer===row.layer).sort((a,b)=>b.round_no-a.round_no)[0];
  if(!round||round.decision!=="acc")return null;
  const key=workLinkKey(round.file_url);if(!key)return null;
  keys.add(key);
 }
 return keys.size;
}

/** Only explicitly classified, approved parent requests are in the denominator. */
export function rombonganProgress(rows:RombonganRequest[]|undefined,start:string,end:string):{done:number;total:number;percent:number}|null{
 if(!rows)return null;
 const due=rows.filter(r=>r.request_type?.trim().toLowerCase()==="video rombongan"&&r.review_status==="disetujui"&&r.status!=="dibatalkan"&&r.requested_deadline&&r.requested_deadline>=start&&r.requested_deadline<=end);
 if(!due.length)return null;
 const done=due.filter(r=>r.status==="selesai"&&r.completed_at&&todayWib(new Date(r.completed_at))<=end).length;
 return {done,total:due.length,percent:Math.round(done/due.length*1000)/10};
}
