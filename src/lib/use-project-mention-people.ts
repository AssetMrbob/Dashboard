"use client";
import {useEffect,useState} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {Person} from "@/lib/content";
export function useProjectMentionPeople(db:SupabaseClient,id:string,enabled:boolean){
 const [result,setResult]=useState<{id:string;people:Person[];error:boolean}|null>(null);
 useEffect(()=>{
  if(!enabled)return;
  let alive=true;
  db.rpc("project_mention_people",{p_project:id}).then(r=>{if(alive)setResult({id,people:(r.data??[]) as Person[],error:!!r.error});},()=>{if(alive)setResult({id,people:[],error:true});});
  return()=>{alive=false;};
 },[db,id,enabled]);
 return {people:enabled&&result?.id===id&&!result.error?result.people:undefined,error:enabled&&result?.id===id&&result.error};
}
