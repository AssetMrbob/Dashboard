"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {ChevronDown,ChevronRight,Plus,Trash2,GripVertical,Copy} from "lucide-react";
import {MAX_TASK_DEPTH,changeTask,clampProgress,parseTaskNodes,reorderTask,taskValue,type TaskNode} from "@/lib/editor-tasks";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
export type TaskControls={nodes:TaskNode[];busy?:boolean;canAdd:(parent:string|null)=>boolean;canEdit:(id:string)=>boolean;canRename:(id:string)=>boolean;canDelete:(id:string)=>boolean;add:(parent:string|null,title:string)=>void;patch:(id:string,patch:{title?:string;progress?:number})=>void;remove:(id:string)=>void;duplicate?:(id:string)=>void;reorder?:(id:string,target:string)=>void;error?:string};
export const ProjectTaskContext=createContext<TaskControls|null>(null);
const TaskPlacementContext=createContext<{activeId:string|null;register:(id:string)=>()=>void}|null>(null);

/** One project task tree, one visible placement. The document takes priority
 * while it contains a project task block; otherwise the fallback stays available. */
export function ProjectTaskPlacement({model,children}:{model:TaskControls;children:ReactNode}){
 const [ids,setIds]=useState<string[]>([]);
 const register=useCallback((id:string)=>{
  setIds(old=>old.includes(id)?old:[...old,id]);
  return ()=>setIds(old=>old.filter(value=>value!==id));
 },[]);
 const activeId=ids[0]??null;
 return <ProjectTaskContext.Provider value={model}>
  <TaskPlacementContext.Provider value={{activeId,register}}>
   {activeId===null&&<section className="mt-8" aria-label="Tugas project"><ProjectTaskCards model={model} showError={false}/></section>}
   {children}
  </TaskPlacementContext.Provider>
 </ProjectTaskContext.Provider>;
}
/** Leaf progress is edited locally first, then persisted on blur or Enter.
 * Parent progress remains derived from its subtasks. */
function TaskCardProgress({ task, model }: { task: TaskNode; model: TaskControls }) {
  const value = Math.round(taskValue(task));
  const editable = task.children.length === 0 && model.canEdit(task.id);
  const [draft, setDraft] = useState(String(value));
  const shown = editable && draft !== "" ? clampProgress(Number(draft)) : value;
  function commit() {
    if (model.busy || !editable) return;
    if (draft === "") { setDraft(String(value)); return; }
    const next = clampProgress(Number(draft));
    setDraft(String(next));
    if (next !== value) model.patch(task.id, { progress: next });
  }
  return <div className="flex min-w-0 items-center gap-3">
    <div role="progressbar" aria-label={`Progress ${task.title}`} aria-valuenow={shown} aria-valuemin={0} aria-valuemax={100} className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--s3-track)]">
      <div className="h-full rounded-full bg-[var(--s3-brand)] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${shown}%` }} />
    </div>
    {editable ? <div className="flex w-[72px] shrink-0 items-center gap-1 rounded-md border border-[var(--s3-border)] px-2 py-1 focus-within:border-[var(--s3-action)]">
      <input aria-label={`Progress ${task.title}`} inputMode="numeric" type="text" maxLength={3} value={draft} disabled={model.busy} onChange={(e) => { if (/^\d{0,3}$/.test(e.target.value)) setDraft(e.target.value); }} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} className="w-full min-w-0 !border-0 !bg-transparent text-right text-[13px] tabular-nums outline-none" />
      <span className="text-[13px]">%</span>
    </div> : <span className="w-[72px] shrink-0 text-right text-[13px] tabular-nums">{value}%</span>}
  </div>;
}

export function ProjectTaskCards({ model, showError = true, autoFirst = false }: { model: TaskControls; showError?: boolean; autoFirst?: boolean }) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const submitted = useRef(false);
  const activeAdding = adding ?? (autoFirst && model.nodes.length === 0 && model.canAdd(null) ? "root" : null);
  const openAdd = (parent: string) => { submitted.current=false; setAdding(parent); setDraft(""); setCollapsed(old => ({ ...old, [parent]: false })); };
  const submit = () => {
    const title=draft.trim();
    if (!title || submitted.current || model.busy || activeAdding === null || !model.canAdd(activeAdding === "root" ? null : activeAdding)) return;
    submitted.current=true;
    model.add(activeAdding === "root" ? null : activeAdding, title);
    setAdding(null); setDraft("");
  };
  const addForm = <div className="space-y-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3">
    <div className="flex min-w-0 items-center gap-2">
      <Input autoFocus aria-label="Judul tugas baru" placeholder="Nama tugas" maxLength={300} disabled={model.busy} value={draft} onChange={(e) => { submitted.current=false; setDraft(e.target.value); }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); if(!e.repeat&&!e.nativeEvent.isComposing)submit(); } if (e.key === "Escape") { e.preventDefault(); setAdding(null); setDraft(""); } }} className="min-w-0 flex-1 !border-0 !bg-transparent px-0 text-[13px] font-semibold" />
      {draft.trim()&&<Button type="button" size="sm" disabled={model.busy} onClick={submit} aria-label="Simpan tugas">Simpan</Button>}
      {adding!==null&&<Button type="button" size="sm" variant="ghost" onClick={()=>{setAdding(null);setDraft("");}}>Batal</Button>}
    </div>
    <div className="flex min-w-0 items-center gap-3" aria-hidden="true"><div className="h-1.5 min-w-0 flex-1 rounded-full bg-[var(--s3-track)]"/><span className="w-[72px] shrink-0 rounded-md border border-[var(--s3-border)] px-2 py-1 text-right text-[13px] tabular-nums">0 %</span></div>
  </div>;
  const render = (nodes: TaskNode[], depth = 1): React.ReactNode => nodes.map((task) => <div key={task.id} className="space-y-2">
    <div className="space-y-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3" onDragOver={event => { if (model.reorder && !model.busy && event.dataTransfer.types.includes("application/x-mrbob-task")) { event.preventDefault(); event.stopPropagation(); } }} onDrop={event => { const source = event.dataTransfer.getData("application/x-mrbob-task"); if (source && model.reorder && !model.busy) { event.preventDefault(); event.stopPropagation(); model.reorder(source, task.id); } }}>
      <div className="flex min-w-0 items-center gap-1">
        {model.reorder && <span draggable={!model.busy} title="Geser tugas" className="shrink-0 cursor-grab text-[var(--s3-muted)]" onDragStart={event => { event.stopPropagation(); event.dataTransfer.setData("application/x-mrbob-task", task.id); event.dataTransfer.effectAllowed = "move"; }}><GripVertical className="size-3.5" /></span>}
        {model.reorder && task.children.length > 0 && <button type="button" aria-label={collapsed[task.id] ? "Buka subtugas" : "Lipat subtugas"} aria-expanded={!collapsed[task.id]} onClick={() => setCollapsed(old => ({ ...old, [task.id]: !old[task.id] }))} className="shrink-0 p-1 text-[var(--s3-muted)]">{collapsed[task.id] ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}</button>}
        {model.canRename(task.id) ? <input key={task.title} aria-label={`Nama tugas ${task.title}`} defaultValue={task.title} maxLength={300} readOnly={model.busy} onBlur={(e) => { const title = e.target.value.trim(); if (title && title !== task.title) model.patch(task.id, { title }); else if (!title) e.target.value = task.title; }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} className="w-full min-w-0 flex-1 !border-0 !bg-transparent text-[13px] font-semibold outline-none" /> : <strong className="min-w-0 flex-1 break-words text-[13px]">{task.title}</strong>}
        {depth < MAX_TASK_DEPTH && model.canAdd(task.id) && <Button type="button" variant="ghost" size="sm" className="size-7 shrink-0 px-0 text-[var(--s3-muted)]" aria-label={`Tambah subtugas ${task.title}`} title="Tambah subtugas" disabled={model.busy} onClick={() => openAdd(task.id)}><Plus className="size-3.5" /></Button>}
        {model.duplicate && model.canRename(task.id) && <Button type="button" variant="ghost" size="sm" className="size-7 shrink-0 px-0 text-[var(--s3-muted)]" aria-label={`Duplikat ${task.title}`} title="Duplikat tugas" disabled={model.busy} onClick={() => model.duplicate?.(task.id)}><Copy className="size-3.5" /></Button>}
        {model.canDelete(task.id) && <Button type="button" variant="ghost" size="sm" className="size-7 shrink-0 px-0 text-[var(--s3-muted)]" aria-label={`Hapus ${task.title}`} title="Hapus tugas" disabled={model.busy} onClick={() => model.remove(task.id)}><Trash2 className="size-3.5" /></Button>}
      </div>
      <TaskCardProgress key={`${task.id}-${Math.round(taskValue(task))}-${task.children.length}`} task={task} model={model} />
    </div>
    {(task.children.length > 0 || adding === task.id) && <div className="space-y-2 border-l border-[var(--s3-border)] pl-2">
      {!collapsed[task.id] && render(task.children, depth + 1)}
      {adding === task.id && addForm}
    </div>}
  </div>);
  return <div className="space-y-2">
    <h3 className="text-[13px] font-semibold">Tugas</h3>
    {render(model.nodes)}
    {model.nodes.length === 0 && !model.canAdd(null) && <p className="text-xs text-[var(--s3-muted)]">Belum ada tugas.</p>}
    {activeAdding === "root" ? addForm : model.canAdd(null) && <button type="button" disabled={model.busy} onClick={() => openAdd("root")} className="flex items-center gap-1 rounded px-1 py-2 text-xs text-[var(--s3-muted)] hover:text-[var(--s3-action-text)]"><Plus className="size-3.5" /> Tambah tugas</button>}
    {showError && model.error && <p role="alert" className="text-xs text-[var(--s3-bad)]">{model.error}</p>}
  </div>;
}

/** Keep the legacy export as a compatibility alias, not a separate layout. */
export const CompactTaskGrid = ProjectTaskCards;

type EditorTaskListProps={blockId:string;scope:string;raw:string;editable:boolean;onChange:(raw:string)=>void};
function ProjectTaskBlock({blockId,editable}:{blockId:string;editable:boolean}){
 const shared=useContext(ProjectTaskContext);
 const placement=useContext(TaskPlacementContext);
 const register=placement?.register;
 useEffect(()=>register?.(blockId),[register,blockId]);
 if(!shared)return <p className="rounded-md border border-[var(--s3-border)] p-3 text-xs text-[var(--s3-muted)]">Daftar tugas tersedia setelah Request terhubung dengan Project.</p>;
 if(placement&&placement.activeId!==blockId)return placement.activeId===null?null:<p className="text-xs text-[var(--s3-muted)]">Daftar tugas project sudah ditampilkan pada block Tugas lainnya.</p>;
 // Task-level permissions are independent of document edit permission.
 const model=placement||editable?shared:{...shared,canAdd:()=>false,canEdit:()=>false,canRename:()=>false,canDelete:()=>false,duplicate:undefined,reorder:undefined};
 return <ProjectTaskCards model={model} autoFirst={editable}/>;
}
function EditorTaskListContent({blockId,scope,raw,editable,onChange}:EditorTaskListProps){
 if(scope==="project")return <ProjectTaskBlock blockId={blockId} editable={editable}/>;

 const nodes=parseTaskNodes(raw);
 const save=(next:TaskNode[])=>{if(editable)onChange(JSON.stringify(next));};
 const make=(title:string):TaskNode=>({id:crypto.randomUUID(),title,progress:0,children:[]});
 const copy=(t:TaskNode):TaskNode=>({...t,id:crypto.randomUUID(),children:t.children.map(copy)});
 const duplicate=(list:TaskNode[],id:string):TaskNode[]=>list.flatMap(t=>t.id===id?[t,copy(t)]:[{...t,children:duplicate(t.children,id)}]);
 return <ProjectTaskCards autoFirst={editable} model={{nodes,canAdd:()=>editable,canEdit:()=>editable,canRename:()=>editable,canDelete:()=>editable,add:(parent,title)=>save(parent?changeTask(nodes,parent,t=>({...t,children:[...t.children,make(title)]})):[...nodes,make(title)]),patch:(id,patch)=>save(changeTask(nodes,id,t=>({...t,...patch}))),remove:id=>{if(window.confirm("Hapus tugas dan seluruh subtugasnya?"))save(changeTask(nodes,id,()=>null));},duplicate:editable?id=>save(duplicate(nodes,id)):undefined,reorder:editable?(id,target)=>save(reorderTask(nodes,id,target)):undefined}}/>;
}

/** Isolate native input events from the surrounding BlockNote contenteditable. */
export function EditorTaskList(props: EditorTaskListProps) {
 return <div contentEditable={false} data-task-block-id={props.blockId} tabIndex={-1} className="my-2 w-full min-w-0" onKeyDown={event=>{if((event.target as HTMLElement).closest("input,button"))event.stopPropagation();}} onMouseDown={event=>event.stopPropagation()}>
  <EditorTaskListContent {...props} />
 </div>;
}
