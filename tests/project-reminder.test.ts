import { describe,it,expect } from "vitest";
import { reminderCards,reminderDeadline,reminderHref,reminderStorageKey,type ReminderProject } from "@/lib/project-reminder";
const p=(id:string,patch:Partial<ReminderProject>={}):ReminderProject=>({id,title:id,user_id:"me",team_id:"marketing",deadline:"2026-12-09",status:"berjalan",archived:false,progress:30,...patch});
const viewer={id:"me",role:"member" as const,team_id:"marketing"};
const today="2026-12-09";
describe("Project reminder",()=>{
 it("orders overdue, today, tomorrow, upcoming and no deadline",()=>{expect(reminderCards([p("none",{deadline:null}),p("future",{deadline:"2026-12-15"}),p("tomorrow",{deadline:"2026-12-10"}),p("today"),p("late",{deadline:"2026-12-01"})],[],[],viewer,today).map(x=>x.id)).toEqual(["late","today","tomorrow","future","none"]);});
 it("excludes finished, archived and canceled parents and deduplicates linked requests",()=>{
  const rows=[p("done",{status:"selesai"}),p("archived",{archived:true}),p("cancel",{request_id:"r1"}),p("a",{request_id:"r2"}),p("b",{request_id:"r2"}),p("unknown",{request_id:"r3"})];
  expect(reminderCards(rows,[],[{id:"r1",status:"dikerjakan",review_status:"ditolak"},{id:"r2",status:"dikerjakan",review_status:"disetujui"}],viewer,today).map(x=>x.requestId)).toEqual(["r2"]);
 });
 it("scopes staff to own/roster, leader to team/roster, and SPV to visible rows",()=>{
  const rows=[p("own"),p("team",{user_id:"other"}),p("outside",{user_id:"outside",team_id:"sosmed"}),p("member",{user_id:"other",team_id:"sosmed"})];
  const roster=[{project_id:"member",user_id:"me"}];
  expect(reminderCards(rows,roster,[],viewer,today).map(x=>x.id).sort()).toEqual(["member","own"]);
  expect(reminderCards(rows,roster,[],{...viewer,role:"leader"},today).map(x=>x.id).sort()).toEqual(["member","own","team"]);
  expect(reminderCards(rows,roster,[],{...viewer,role:"super_admin"},today)).toHaveLength(4);
 });
 it("breaks equal deadlines with request priority, then revision status",()=>{
  expect(reminderCards([p("normal"),p("rev",{status:"revisi"}),p("urgent",{request_id:"r"})],[],[{id:"r",status:"dikerjakan",review_status:"disetujui",priority:"mendesak"}],viewer,today).map(x=>x.id)).toEqual(["urgent","rev","normal"]);
 });
 it("links to canonical Project or Request detail without promoting write mode",()=>{
  expect(reminderHref({id:"a",requestId:null},"dark","live")).toBe("/preview-dashboard/project-v3?p=a&tema=gelap&mode=live");
  expect(reminderHref({id:"a",requestId:"r"},"light",null)).toBe("/preview-dashboard/request-v3/r?asal=project&tema=terang");
  expect(reminderStorageKey("a")).not.toBe(reminderStorageKey("b"));
 });
 it("formats short countdown labels",()=>{expect([-2,0,1,4,null].map(reminderDeadline)).toEqual(["Terlambat 2 hari","Deadline hari ini","Besok","4 hari lagi","Tanpa deadline"]);});
});
