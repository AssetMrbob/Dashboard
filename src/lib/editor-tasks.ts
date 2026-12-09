import type { ProjectTask } from "@/lib/types";
export type TaskNode={id:string;title:string;progress:number;children:TaskNode[]};
export const MAX_TASK_DEPTH=12;
export function clampProgress(n:number){return Math.max(0,Math.min(100,Number.isFinite(n)?Math.round(n):0));}
export function taskValue(t:TaskNode):number{return t.children.length?t.children.reduce((sum,c)=>sum+taskValue(c),0)/t.children.length:clampProgress(t.progress);}
export function totalTaskProgress(nodes:TaskNode[]):number|null{return nodes.length?Math.round(nodes.reduce((s,t)=>s+taskValue(t),0)/nodes.length):null;}
export function parseTaskNodes(raw:string):TaskNode[]{
 try{
  const seen=new Set<string>();
  const walk=(v:unknown,depth:number):TaskNode[]=>!Array.isArray(v)||depth>MAX_TASK_DEPTH?[]:v.flatMap((x:unknown)=>{
   if(!x||typeof x!=="object")return [];
   const t=x as Partial<TaskNode>;
   if(typeof t.id!=="string"||!t.id||seen.has(t.id)||typeof t.title!=="string")return [];
   seen.add(t.id);
   return [{id:t.id,title:t.title.slice(0,300),progress:clampProgress(Number(t.progress)),children:walk(t.children,depth+1)}];
  });
  return walk(JSON.parse(raw),1);
 }catch{return [];}
}
export function fromProjectTasks(tasks:ProjectTask[]):TaskNode[]{
 const seen=new Set<string>();
 const walk=(parent:string|null,depth:number):TaskNode[]=>depth>MAX_TASK_DEPTH?[]:tasks.filter(t=>t.parent_id===parent).sort((a,b)=>a.sort_order-b.sort_order||a.id.localeCompare(b.id)).flatMap(t=>{
  if(seen.has(t.id))return [];seen.add(t.id);
  return [{id:t.id,title:t.title,progress:t.progress,children:walk(t.id,depth+1)}];
 });
 return walk(null,1);
}
export function changeTask(nodes:TaskNode[],id:string,fn:(t:TaskNode)=>TaskNode|null):TaskNode[]{
 return nodes.flatMap(t=>t.id===id?(fn(t)??[]):[{...t,children:changeTask(t.children,id,fn)}]);
}
export function reorderTask(nodes:TaskNode[],id:string,target:string):TaskNode[]{
 const at=nodes.findIndex(t=>t.id===id),to=nodes.findIndex(t=>t.id===target);
 if(at>=0&&to>=0&&at!==to){const next=[...nodes];const [item]=next.splice(at,1);next.splice(to,0,item);return next;}
 return nodes.map(t=>({...t,children:reorderTask(t.children,id,target)}));
}
export function taskLines(nodes:TaskNode[],depth=0):string[]{return nodes.flatMap(t=>["  ".repeat(depth)+"- "+(t.title||"Tugas")+" ("+Math.round(taskValue(t))+"%)",...taskLines(t.children,depth+1)]);}
