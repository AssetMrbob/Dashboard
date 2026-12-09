"use client";
import {createContext,useContext,useState} from "react";
import {ChevronDown,ChevronRight,Plus,Trash2,GripVertical,Copy} from "lucide-react";
import {MAX_TASK_DEPTH,changeTask,clampProgress,parseTaskNodes,reorderTask,taskValue,totalTaskProgress,type TaskNode} from "@/lib/editor-tasks";
export type TaskControls={nodes:TaskNode[];busy?:boolean;canAdd:(parent:string|null)=>boolean;canEdit:(id:string)=>boolean;canRename:(id:string)=>boolean;canDelete:(id:string)=>boolean;add:(parent:string|null,title:string)=>void;patch:(id:string,patch:{title?:string;progress?:number})=>void;remove:(id:string)=>void;duplicate?:(id:string)=>void;reorder?:(id:string,target:string)=>void;error?:string};
export const ProjectTaskContext=createContext<TaskControls|null>(null);
export function CompactTaskGrid({model}:{model:TaskControls}){
 const [collapsed,setCollapsed]=useState<Record<string,boolean>>({});
 const [adding,setAdding]=useState<string|null>(null);
 const [draft,setDraft]=useState("");
 const submit=()=>{if(!draft.trim())return;model.add(adding==="root"?null:adding,draft.trim());setAdding(null);setDraft("");};
 const addForm=<div className="flex items-center gap-1 border-t border-[var(--s3-border)] px-2 py-1"><input autoFocus maxLength={300} aria-label="Judul tugas baru" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();submit();}if(e.key==="Escape")setAdding(null);}} className="min-w-0 flex-1 bg-transparent p-1 text-xs outline-none" placeholder="Tugas baru"/><button type="button" disabled={!draft.trim()||model.busy} onClick={submit} className="rounded px-2 py-1 text-xs font-medium text-[var(--s3-action-text)]">Tambah</button><button type="button" onClick={()=>setAdding(null)} className="px-1 text-xs">Batal</button></div>;
 const render=(nodes:TaskNode[],depth=1):React.ReactNode=>nodes.map(t=>{
  const value=Math.round(taskValue(t));const parent=t.children.length>0;
  return <div key={t.id}>
   <div className="group grid min-w-0 grid-cols-[minmax(0,1fr)_58px_minmax(36px,22%)] items-center gap-2 border-t border-[var(--s3-border)] px-2 py-1.5" draggable={!!model.reorder&&!model.busy} onDragStart={e=>{if(!model.reorder)return;e.stopPropagation();e.dataTransfer.setData("application/x-mrbob-task",t.id);e.dataTransfer.effectAllowed="move";}} onDragOver={e=>{if(model.reorder&&e.dataTransfer.types.includes("application/x-mrbob-task")){e.preventDefault();e.stopPropagation();}}} onDrop={e=>{const source=e.dataTransfer.getData("application/x-mrbob-task");if(source&&model.reorder){e.preventDefault();e.stopPropagation();model.reorder(source,t.id);}}}>
    <div className="flex min-w-0 items-center gap-0.5" style={{paddingLeft:Math.min(6,depth-1)*10}}>
     {model.reorder&&<GripVertical className="size-3 shrink-0 cursor-grab text-[var(--s3-muted)]"/>}
     {parent?<button type="button" aria-label={collapsed[t.id]?"Buka subtugas":"Lipat subtugas"} onClick={()=>setCollapsed(v=>({...v,[t.id]:!v[t.id]}))} className="shrink-0 p-1">{collapsed[t.id]?<ChevronRight className="size-3"/>:<ChevronDown className="size-3"/>}</button>:<span className="w-3 shrink-0"/>}
     <input key={t.title} defaultValue={t.title} aria-label={"Tugas "+t.title} maxLength={300} readOnly={model.busy||!model.canRename(t.id)} onBlur={e=>{const title=e.target.value.trim();if(title&&title!==t.title)model.patch(t.id,{title});else if(!title)e.target.value=t.title;}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}}} className="w-full min-w-0 !border-0 !bg-transparent px-0.5 py-1 text-xs outline-none"/>
     {depth<MAX_TASK_DEPTH&&model.canAdd(t.id)&&<button type="button" title="Tambah subtugas" aria-label={"Tambah subtugas "+t.title} disabled={model.busy} onClick={()=>{setAdding(t.id);setDraft("");setCollapsed(v=>({...v,[t.id]:false}));}} className="shrink-0 rounded p-1 text-[var(--s3-muted)] hover:text-[var(--s3-action-text)]"><Plus className="size-3"/></button>}
     {model.duplicate&&model.canRename(t.id)&&<button type="button" title="Duplikat" aria-label={"Duplikat "+t.title} disabled={model.busy} onClick={()=>model.duplicate?.(t.id)} className="shrink-0 p-1 text-[var(--s3-muted)]"><Copy className="size-3"/></button>}
     {model.canDelete(t.id)&&<button type="button" title="Hapus tugas beserta subtugas" aria-label={"Hapus "+t.title} disabled={model.busy} onClick={()=>model.remove(t.id)} className="shrink-0 p-1 text-[var(--s3-muted)] hover:text-[var(--s3-bad)]"><Trash2 className="size-3"/></button>}
    </div>
    <div className="flex items-center justify-end text-xs tabular-nums">{parent||!model.canEdit(t.id)?<span>{value}%</span>:<><input key={value} aria-label={"Progress "+t.title} type="number" inputMode="numeric" min={0} max={100} step={1} defaultValue={value} disabled={model.busy} onBlur={e=>{const n=clampProgress(Number(e.target.value));e.target.value=String(n);if(n!==value)model.patch(t.id,{progress:n});}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}}} className="w-10 min-w-0 !border-0 !bg-transparent text-right outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"/>%</>}</div>
    <div role="progressbar" aria-label={"Progress "+t.title} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-[var(--s3-track,#7774)]"><div className="h-full rounded-full" style={{width:value+"%",background:value===100?"var(--s3-ok,#36a269)":"var(--s3-action,#13c4e9)"}}/></div>
   </div>
   {adding===t.id&&addForm}
   {!collapsed[t.id]&&render(t.children,depth+1)}
  </div>;
 });
 const total=totalTaskProgress(model.nodes);
 return <div contentEditable={false} className="my-2 w-full min-w-0 rounded-lg border border-[var(--s3-border,#8884)] text-[var(--s3-text,inherit)]" onKeyDown={e=>{if((e.target as HTMLElement).closest("input,button"))e.stopPropagation();}} onMouseDown={e=>e.stopPropagation()}>
  <div className="grid grid-cols-[minmax(0,1fr)_58px_minmax(36px,22%)] gap-2 px-2 py-2 text-[11px] font-medium text-[var(--s3-muted)]"><span>Tugas</span><span className="text-right">Progress</span><span className="text-right">{total===null?"":total+"%"}</span></div>
  {render(model.nodes)}
  {adding==="root"&&addForm}
  {model.canAdd(null)&&adding!=="root"&&<button type="button" onClick={()=>{setAdding("root");setDraft("");}} disabled={model.busy} className="flex w-full items-center gap-1 border-t border-[var(--s3-border)] px-2 py-2 text-xs text-[var(--s3-muted)] hover:text-[var(--s3-action-text)]"><Plus className="size-3"/> Tambah tugas</button>}
  {model.error&&<p role="alert" className="px-2 py-1 text-xs text-[var(--s3-bad)]">{model.error}</p>}
 </div>;
}
export function EditorTaskList({scope,raw,editable,onChange}:{scope:string;raw:string;editable:boolean;onChange:(raw:string)=>void}){
 const shared=useContext(ProjectTaskContext);
 if(scope==="project"){
  return shared?<CompactTaskGrid model={editable?shared:{...shared,canAdd:()=>false,canEdit:()=>false,canRename:()=>false,canDelete:()=>false,duplicate:undefined,reorder:undefined}}/>:<p contentEditable={false} className="rounded-md border border-[var(--s3-border)] p-3 text-xs text-[var(--s3-muted)]">Daftar tugas tersedia setelah Request terhubung dengan Project.</p>;
 }
 const nodes=parseTaskNodes(raw);
 const save=(next:TaskNode[])=>{if(editable)onChange(JSON.stringify(next));};
 const make=(title:string):TaskNode=>({id:crypto.randomUUID(),title,progress:0,children:[]});
 const copy=(t:TaskNode):TaskNode=>({...t,id:crypto.randomUUID(),children:t.children.map(copy)});
 const duplicate=(list:TaskNode[],id:string):TaskNode[]=>list.flatMap(t=>t.id===id?[t,copy(t)]:[{...t,children:duplicate(t.children,id)}]);
 return <CompactTaskGrid model={{nodes,canAdd:()=>editable,canEdit:()=>editable,canRename:()=>editable,canDelete:()=>editable,add:(parent,title)=>save(parent?changeTask(nodes,parent,t=>({...t,children:[...t.children,make(title)]})):[...nodes,make(title)]),patch:(id,patch)=>save(changeTask(nodes,id,t=>({...t,...patch}))),remove:id=>{if(window.confirm("Hapus tugas dan seluruh subtugasnya?"))save(changeTask(nodes,id,()=>null));},duplicate:editable?id=>save(duplicate(nodes,id)):undefined,reorder:editable?(id,target)=>save(reorderTask(nodes,id,target)):undefined}}/>;
}
