"use client";
import {useEffect,useRef,useState} from "react";
import {Trash2} from "lucide-react";
import {Button} from "@/components/ui/button";

export const HOLD_DELETE_MS=1500;

/** A click alone never deletes; release, leave, scroll, blur or Escape cancels. */
export function HoldDeleteButton({title,disabled,onDelete}:{title:string;disabled:boolean;onDelete:()=>void}){
  const [holding,setHolding]=useState(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const clear=()=>{if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}};
  const cancel=()=>{clear();setHolding(false);};
  useEffect(()=>{const reset=()=>{if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}setHolding(false);};window.addEventListener("blur",reset);document.addEventListener("visibilitychange",reset);return()=>{window.removeEventListener("blur",reset);document.removeEventListener("visibilitychange",reset);if(timer.current!==null)clearTimeout(timer.current);};},[]);
  useEffect(()=>{if(disabled&&timer.current!==null){clearTimeout(timer.current);timer.current=null;const id=setTimeout(()=>setHolding(false),0);return()=>clearTimeout(id);}},[disabled]);
  const begin=()=>{
    if(disabled||timer.current!==null)return;
    setHolding(true);
    timer.current=setTimeout(()=>{timer.current=null;setHolding(false);onDelete();},HOLD_DELETE_MS);
  };
  return <Button type="button" size="sm" variant="danger" disabled={disabled}
    aria-label={`Tahan 1,5 detik untuk menghapus pengajuan QC ${title}`}
    title="Tahan 1,5 detik untuk menghapus"
    className="relative overflow-hidden touch-none select-none"
    onClick={e=>{e.stopPropagation();e.preventDefault();}}
    onPointerDown={e=>{if(e.button!==0||!e.isPrimary)return;e.stopPropagation();begin();}}
    onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)cancel();}}
    onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
    onLostPointerCapture={cancel} onBlur={cancel}
    onContextMenu={e=>e.preventDefault()}
    onKeyDown={e=>{if(e.key==="Escape"){cancel();return;}if(e.key===" "||e.key==="Enter"){e.preventDefault();e.stopPropagation();if(!e.repeat)begin();}}}
    onKeyUp={e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();e.stopPropagation();cancel();}}}>
    <span aria-hidden className="absolute inset-y-0 left-0 bg-rose-500/25 pointer-events-none" style={{width:holding&&!disabled?"100%":"0%",transition:holding&&!disabled?`width ${HOLD_DELETE_MS}ms linear`:"none"}}/>
    <span className="relative inline-flex items-center gap-1.5"><Trash2 className="size-3.5" aria-hidden/>{holding&&!disabled?"Tahan…":"Tahan hapus"}</span>
  </Button>;
}
