import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProductionTodo } from "@/lib/kpi-todo-production";
export async function loadProductionTodos(db:SupabaseClient,periodId:string,userId:string):Promise<ProductionTodo[]|undefined>{
 const rows:ProductionTodo[]=[];
 for(let offset=0;;offset+=200){
  const r=await db.rpc("kpi_todo_production",{p_period:periodId,p_user:userId}).range(offset,offset+199).returns<ProductionTodo[]>();
  if(r.error)return undefined;
  rows.push(...(r.data??[]));if(!r.data||r.data.length<200)return rows;
 }
}
