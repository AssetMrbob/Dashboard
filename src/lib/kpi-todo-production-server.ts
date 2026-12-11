import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProductionTodo } from "@/lib/kpi-todo-production";
export async function loadProductionTodos(db:SupabaseClient,periodId:string,userId:string):Promise<ProductionTodo[]|undefined>{
 const rows:ProductionTodo[]=[];
 for(let offset=0;;offset+=200){
  const r=await db.rpc("kpi_todo_production",{p_period:periodId,p_user:userId}).range(offset,offset+199);
  if(r.error||!Array.isArray(r.data))return undefined;
  const batch=r.data as ProductionTodo[];
  rows.push(...batch);if(batch.length<200)return rows;
 }
}
