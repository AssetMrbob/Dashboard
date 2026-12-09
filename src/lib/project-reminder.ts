import { diffDays } from "@/lib/date";
import type { Project, Profile, ProjectRosterRow } from "@/lib/types";
import type { MarketingRequest, RequestTracking } from "@/lib/requests";
import { requestStage } from "@/lib/requests";

export type ReminderProject=Pick<Project,"id"|"request_id"|"user_id"|"team_id"|"title"|"deadline"|"status"|"progress"|"archived">;
export type ReminderRequest=Pick<RequestTracking,"id"|"status"|"review_status">&Partial<Pick<MarketingRequest,"priority">>;
export type ReminderCard={id:string;title:string;deadline:string|null;days:number|null;status:Project["status"];progress:number;requestId:string|null};
type Viewer=Pick<Profile,"id"|"role"|"team_id">;
const priorityRank={mendesak:0,tinggi:1,normal:2};
const statusRank={revisi:0,berjalan:1,belum_mulai:2,selesai:3};
export function reminderCards(projects:ReminderProject[],roster:Pick<ProjectRosterRow,"project_id"|"user_id">[],requests:ReminderRequest[],viewer:Viewer,today:string):ReminderCard[]{
 const own=new Set(roster.filter(r=>r.user_id===viewer.id).map(r=>r.project_id));
 const parents=new Map(requests.map(r=>[r.id,r]));
 const unique=new Map<string,ReminderProject>();
 for(const p of projects){
  if(p.archived||p.status==="selesai")continue;
  if(!(p.user_id===viewer.id||own.has(p.id)||viewer.role==="super_admin"||(viewer.role==="leader"&&!!viewer.team_id&&p.team_id===viewer.team_id)))continue;
  const parent=p.request_id?parents.get(p.request_id):undefined;
  if(parent&&["canceled","dealdone"].includes(requestStage(parent)))continue;
  // Unknown parent is not assumed active: avoid reminding a canceled/removed request.
  if(p.request_id&&!parent)continue;
  unique.set(p.request_id?"request:"+p.request_id:p.id,p);
 }
 return [...unique.values()].map(p=>{
  const parent=p.request_id?parents.get(p.request_id):undefined;
  const delta=p.deadline?diffDays(today,p.deadline.slice(0,10)):null;
  const days=delta!==null&&Number.isFinite(delta)?delta:null;
  const card:ReminderCard={id:p.id,title:p.title||"Tanpa judul",deadline:p.deadline,days,status:p.status,progress:Math.max(0,Math.min(100,Number.isFinite(p.progress)?p.progress:0)),requestId:p.request_id??null};
  return {card,rank:priorityRank[parent?.priority??"normal"]};
 }).sort((a,b)=>(a.card.days??Infinity)-(b.card.days??Infinity)||a.rank-b.rank||statusRank[a.card.status]-statusRank[b.card.status]||a.card.title.localeCompare(b.card.title,"id")||a.card.id.localeCompare(b.card.id)).map(x=>x.card);
}
export function reminderDeadline(days:number|null):string{
 if(days===null)return "Tanpa deadline";
 if(days<0)return "Terlambat "+Math.abs(days)+" hari";
 if(days===0)return "Deadline hari ini";
 if(days===1)return "Besok";
 return days+" hari lagi";
}
export function reminderHref(card:Pick<ReminderCard,"id"|"requestId">,theme:"light"|"dark",mode:string|null):string{
 const q=new URLSearchParams(card.requestId?{asal:"project"}:{p:card.id});
 q.set("tema",theme==="dark"?"gelap":"terang");
 if(mode==="operasional"||mode==="live")q.set("mode",mode);
 return "/preview-dashboard/"+(card.requestId?"request-v3/"+encodeURIComponent(card.requestId):"project-v3")+"?"+q;
}
export function reminderStorageKey(userId:string){return "mrbob:project-reminder:v1:"+userId;}
