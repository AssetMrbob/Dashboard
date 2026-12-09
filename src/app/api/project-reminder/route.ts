import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { todayWib } from "@/lib/date";
import { reminderCards, type ReminderProject, type ReminderRequest } from "@/lib/project-reminder";
import type { Profile, ProjectRosterRow } from "@/lib/types";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
export async function GET(){
 const db=await createClient();
 const {data:{user},error:authError}=await db.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"Silakan masuk kembali"},{status:401,headers});
 const {data:viewer,error:profileError}=await db.from("profiles").select("id,role,team_id,active").eq("id",user.id).maybeSingle<Pick<Profile,"id"|"role"|"team_id"|"active">>();
 if(profileError||!viewer?.active)return NextResponse.json({error:"Akses tidak tersedia"},{status:403,headers});
 try{
  const projects:ReminderProject[]=[];
  const pageSize=100;
  // Same project RLS as the Project board. Only fetch card fields, not document bodies.
  for(let offset=0;;offset+=pageSize){
   const {data,error}=await db.from("projects").select("id,request_id,user_id,team_id,title,deadline,status,progress,archived").eq("archived",false).neq("status","selesai").order("id").range(offset,offset+pageSize-1).returns<ReminderProject[]>();
   if(error)throw error;
   projects.push(...(data??[]));if((data??[]).length<pageSize)break;
  }
  const roster=await db.rpc("project_rosters");
  if(roster.error)throw roster.error;
  const ids=[...new Set(projects.flatMap(p=>p.request_id?[p.request_id]:[]))];
  const requests:ReminderRequest[]=[];
  for(let i=0;i<ids.length;i+=100){
   const chunk=ids.slice(i,i+100);
   // Existing tracking view exposes workflow status for cross-team collaborators.
   // Private priority is read separately under existing marketing_requests RLS.
   const [tracking,priority]=await Promise.all([
    db.from("marketing_request_tracking").select("id,status,review_status").in("id",chunk).returns<ReminderRequest[]>(),
    db.from("marketing_requests").select("id,priority").in("id",chunk).returns<Pick<ReminderRequest,"id"|"priority">[]>(),
   ]);
   if(tracking.error||priority.error)throw tracking.error??priority.error;
   const rank=new Map((priority.data??[]).map(p=>[p.id,p.priority]));
   requests.push(...(tracking.data??[]).map(p=>({...p,priority:rank.get(p.id)})));
  }
  const today=todayWib();
  return NextResponse.json({userId:user.id,today,cards:reminderCards(projects,(roster.data??[]) as ProjectRosterRow[],requests,viewer,today)},{headers});
 }catch{
  return NextResponse.json({error:"Project Reminder belum dapat dimuat"},{status:503,headers});
 }
}
