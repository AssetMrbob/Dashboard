"use client";
import {useRef,useState,type RefObject,type KeyboardEvent} from "react";
import {Avatar} from "@/components/ui/avatar";
import type {Person} from "@/lib/content";

type Props={value:string;onChange:(v:string,ids:string[])=>void;mentions:string[];people:Person[];enabled:boolean;label:string;placeholder:string;className?:string;rows?:number;textareaRef?:RefObject<HTMLTextAreaElement|null>;id?:string;/** Daftar anggota dibuka ke atas (kolom di dasar layar). */up?:boolean;/** Enter mengirim, Shift+Enter baris baru. */onEnter?:()=>void};
type Field=HTMLInputElement|HTMLTextAreaElement;
const token=(p:Person)=>"@"+p.nickname.trim();
function activeQuery(value:string,caret:number){
 const match=/(?:^|\s)@([^@\n]{0,60})$/.exec(value.slice(0,caret));
 return match?{start:caret-match[1].length-1,end:caret,query:match[1].trim().toLowerCase()}:null;
}
function present(value:string,p:Person){
 const name=token(p);let start=value.indexOf(name);
 while(start>=0){
  const prev=value[start-1],next=value[start+name.length];
  if((start===0||/\s/.test(prev))&&(!next||/[\s.,!?;:)]/.test(next)))return true;
  start=value.indexOf(name,start+name.length);
 }
 return false;
}
/** Di layar sentuh Enter tetap baris baru, sama seperti aplikasi chat. */
export const enterMengirim=(e:KeyboardEvent<Field>)=>e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing&&window.matchMedia("(pointer: fine)").matches;
export function MentionField({value,onChange,mentions,people,enabled,label,placeholder,className,rows,textareaRef,id,up,onEnter}:Props){
 const field=useRef<Field|null>(null);
 const [query,setQuery]=useState<ReturnType<typeof activeQuery>>(null);
 const [selected,setSelected]=useState(0);
 const candidates=enabled&&query?people.filter(p=>p.nickname.toLowerCase().includes(query.query)||p.job_title.toLowerCase().includes(query.query)).slice(0,8):[];
 const shown=!!query&&enabled;
 function update(el:Field){
  const next=el.value;
  onChange(next,mentions.filter(i=>people.some(p=>p.id===i&&present(next,p))));
  setQuery(enabled?activeQuery(next,el.selectionStart??next.length):null);setSelected(0);
 }
 function pick(p:Person){
  if(!query)return;
  const next=value.slice(0,query.start)+token(p)+" "+value.slice(query.end);
  const caret=query.start+token(p).length+1;
  onChange(next,[...new Set([...mentions.filter(i=>people.some(x=>x.id===i&&present(next,x))),p.id])]);
  setQuery(null);setSelected(0);
  requestAnimationFrame(()=>{field.current?.focus();field.current?.setSelectionRange(caret,caret);setQuery(null);});
 }
 function key(e:KeyboardEvent<Field>){
  if(!shown){if(onEnter&&enterMengirim(e)){e.preventDefault();onEnter();}return;}
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();setQuery(null);}
  else if(e.key==="ArrowDown"&&candidates.length){e.preventDefault();setSelected(i=>(i+1)%candidates.length);}
  else if(e.key==="ArrowUp"&&candidates.length){e.preventDefault();setSelected(i=>(i+candidates.length-1)%candidates.length);}
  else if((e.key==="Enter"||e.key==="Tab")&&candidates.length){e.preventDefault();pick(candidates[selected%candidates.length]);}
 }
 function focus(el:Field){setQuery(enabled?activeQuery(el.value,el.selectionStart??el.value.length):null);setSelected(0);}
 const common={id,value,placeholder,"aria-label":label,className,onKeyDown:key,onFocus:(e:React.FocusEvent<Field>)=>focus(e.currentTarget),onBlur:()=>setQuery(null),onChange:(e:React.ChangeEvent<Field>)=>update(e.currentTarget)};
 return <div className="relative min-w-0 flex-1">
 {rows?<textarea {...common} rows={rows} ref={el=>{field.current=el;if(textareaRef)textareaRef.current=el;}}/>:<input {...common} type="text" ref={el=>{field.current=el;}}/>}
 {shown&&<div className={(up?"bottom-full mb-1":"top-full mt-1")+" absolute left-0 z-[70] max-h-56 w-[min(280px,90vw)] overflow-y-auto rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-1 shadow-lg"} aria-label="Pilih anggota untuk ditag">
 <p className="px-2 py-1 text-[11px] text-[var(--s3-muted)]">Tag anggota · pilih nama</p>
 {candidates.length?candidates.map((p,i)=><button key={p.id} type="button" onMouseDown={e=>e.preventDefault()} onClick={()=>pick(p)} className={"s3-focus flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left "+(i===selected?"bg-[var(--s3-soft)]":"hover:bg-[var(--s3-nested)]")}><Avatar name={p.nickname} src={p.avatar_url} size={26}/><span className="min-w-0"><span className="block truncate text-xs font-semibold">{p.nickname}</span><span className="block truncate text-[11px] text-[var(--s3-muted)]">{p.job_title}</span></span></button>):<p className="px-2 py-2 text-xs text-[var(--s3-muted)]">Tidak ada anggota yang cocok.</p>}
 </div>}
 </div>;
}
