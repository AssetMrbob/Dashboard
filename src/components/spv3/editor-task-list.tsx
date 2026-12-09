"use client";
import {createContext,useContext,useState} from "react";
import {ChevronDown,ChevronRight,Plus,Trash2,GripVertical,Copy} from "lucide-react";
import {MAX_TASK_DEPTH,changeTask,clampProgress,parseTaskNodes,reorderTask,taskValue,type TaskNode} from "@/lib/editor-tasks";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
export type TaskControls={nodes:TaskNode[];busy?:boolean;canAdd:(parent:string|null)=>boolean;canEdit:(id:string)=>boolean;canRename:(id:string)=>boolean;canDelete:(id:string)=>boolean;add:(parent:string|null,title:string)=>void;patch:(id:string,patch:{title?:string;progress?:number})=>void;remove:(id:string)=>void;duplicate?:(id:string)=>void;reorder?:(id:string,target:string)=>void;error?:string};
export const ProjectTaskContext=createContext<TaskControls|null>(null);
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

export function ProjectTaskCards({ model, showError = true }: { model: TaskControls; showError?: boolean }) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const openAdd = (parent: string) => { setAdding(parent); setDraft(""); setCollapsed(old => ({ ...old, [parent]: false })); };
  const submit = () => {
    if (!draft.trim() || model.busy || adding === null || !model.canAdd(adding === "root" ? null : adding)) return;
    model.add(adding === "root" ? null : adding, draft.trim());
    setAdding(null); setDraft("");
  };
  const addForm = <div className="flex flex-wrap items-center gap-2">
    <Input autoFocus aria-label="Judul tugas baru" placeholder="Nama tugas" maxLength={300} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } if (e.key === "Escape") setAdding(null); }} className="min-w-0 flex-1" />
    <Button type="button" size="sm" disabled={model.busy || !draft.trim()} onClick={submit}>Tambah</Button>
    <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(null)}>Batal</Button>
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
    {adding === "root" ? addForm : model.canAdd(null) && <button type="button" disabled={model.busy} onClick={() => openAdd("root")} className="flex items-center gap-1 rounded px-1 py-2 text-xs text-[var(--s3-muted)] hover:text-[var(--s3-action-text)]"><Plus className="size-3.5" /> Tambah tugas</button>}
    {showError && model.error && <p role="alert" className="text-xs text-[var(--s3-bad)]">{model.error}</p>}
  </div>;
}

/** Keep the legacy export as a compatibility alias, not a separate layout. */
export const CompactTaskGrid = ProjectTaskCards;

function EditorTaskListContent({scope,raw,editable,onChange}:{scope:string;raw:string;editable:boolean;onChange:(raw:string)=>void}){
 const shared=useContext(ProjectTaskContext);
 if(scope==="project"){
  return shared?<ProjectTaskCards model={editable?shared:{...shared,canAdd:()=>false,canEdit:()=>false,canRename:()=>false,canDelete:()=>false,duplicate:undefined,reorder:undefined}}/>:<p contentEditable={false} className="rounded-md border border-[var(--s3-border)] p-3 text-xs text-[var(--s3-muted)]">Daftar tugas tersedia setelah Request terhubung dengan Project.</p>;
 }
 const nodes=parseTaskNodes(raw);
 const save=(next:TaskNode[])=>{if(editable)onChange(JSON.stringify(next));};
 const make=(title:string):TaskNode=>({id:crypto.randomUUID(),title,progress:0,children:[]});
 const copy=(t:TaskNode):TaskNode=>({...t,id:crypto.randomUUID(),children:t.children.map(copy)});
 const duplicate=(list:TaskNode[],id:string):TaskNode[]=>list.flatMap(t=>t.id===id?[t,copy(t)]:[{...t,children:duplicate(t.children,id)}]);
 return <ProjectTaskCards model={{nodes,canAdd:()=>editable,canEdit:()=>editable,canRename:()=>editable,canDelete:()=>editable,add:(parent,title)=>save(parent?changeTask(nodes,parent,t=>({...t,children:[...t.children,make(title)]})):[...nodes,make(title)]),patch:(id,patch)=>save(changeTask(nodes,id,t=>({...t,...patch}))),remove:id=>{if(window.confirm("Hapus tugas dan seluruh subtugasnya?"))save(changeTask(nodes,id,()=>null));},duplicate:editable?id=>save(duplicate(nodes,id)):undefined,reorder:editable?(id,target)=>save(reorderTask(nodes,id,target)):undefined}}/>;
}

/** Isolate native input events from the surrounding BlockNote contenteditable. */
export function EditorTaskList(props: {scope:string;raw:string;editable:boolean;onChange:(raw:string)=>void}) {
 return <div contentEditable={false} className="my-2 w-full min-w-0" onKeyDown={event=>{if((event.target as HTMLElement).closest("input,button"))event.stopPropagation();}} onMouseDown={event=>event.stopPropagation()}>
  <EditorTaskListContent {...props} />
 </div>;
}
