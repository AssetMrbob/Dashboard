"use client";
import { sessionUser } from "@/lib/supabase/session-user";
import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, CalendarClock, Clock, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { todayWib } from "@/lib/date";
import { STATUS_LABEL } from "@/lib/types";
import { reminderDeadline, reminderHref, reminderStorageKey, type ReminderCard } from "@/lib/project-reminder";

type Payload={userId:string;today:string;cards:ReminderCard[]};
// Non-persistent fallback when storage is blocked. Never store project details here.
const seenInTab=new Map<string,string>();
function hasSeen(id:string,day:string){
 const key=reminderStorageKey(id);
 try{return localStorage.getItem(key)===day||seenInTab.get(key)===day;}catch{return seenInTab.get(key)===day;}
}
function markSeen(id:string,day:string){
 const key=reminderStorageKey(id);seenInTab.set(key,day);
 try{localStorage.setItem(key,day);}catch{/* tab-only fallback */}
}
function urgency(days:number|null){
 if(days===null)return "var(--s3-muted)";
 if(days<0)return "var(--s3-bad)";
 if(days===0)return "var(--s3-warn)";
 if(days<=2)return "#c79a35";
 return "var(--s3-action-text)";
}
export function ProjectReminder({theme}:{theme:"light"|"dark"}){
 const pathname=usePathname();
 const mode=useSearchParams().get("mode");
 const [open,setOpen]=useState(false);
 const [cards,setCards]=useState<ReminderCard[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const requestRef=useRef<AbortController|null>(null);
 const openRef=useRef(false);
 const setDialog=useCallback((value:boolean)=>{openRef.current=value;setOpen(value);},[]);
 const load=useCallback(async(manual:boolean)=>{
  if(!manual&&(openRef.current||document.visibilityState!=="visible"||document.querySelector('[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]')))return;
  // A manual request supersedes an automatic request; avoid parallel auto loads.
  if(requestRef.current&&!manual)return;
  requestRef.current?.abort();
  const controller=new AbortController();requestRef.current=controller;
  if(manual){setCards([]);setError("");setLoading(true);setDialog(true);}
  try{
   const {data:{user}}=await sessionUser(createClient());
   if(controller.signal.aborted)return;
   if(!user){if(manual)setError("Silakan masuk kembali.");return;}
   if(!manual&&hasSeen(user.id,todayWib()))return;
   const res=await fetch("/api/project-reminder",{credentials:"same-origin",cache:"no-store",signal:controller.signal});
   if(!res.ok)throw Error("Project Reminder belum dapat dimuat.");
   const data=await res.json() as Payload;
   if(controller.signal.aborted||data.userId!==user.id)return;
   if(!manual&&(hasSeen(data.userId,data.today)||document.visibilityState!=="visible"||document.querySelector('[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]')))return;
   if(manual&&!openRef.current)return;
   markSeen(data.userId,data.today);
   setCards(data.cards);setError("");
   if(data.cards.length||manual)setDialog(true);
  }catch{
   if(!controller.signal.aborted&&manual)setError("Project Reminder belum dapat dimuat.");
  }finally{
   if(requestRef.current===controller){requestRef.current=null;if(manual)setLoading(false);}
  }
 },[setDialog]);
 useEffect(()=>{
  // On an actual dashboard entry and when returning to the app the next day.
  const check=()=>void load(false);
  check();window.addEventListener("focus",check);document.addEventListener("visibilitychange",check);
  return()=>{window.removeEventListener("focus",check);document.removeEventListener("visibilitychange",check);requestRef.current?.abort();requestRef.current=null;};
 },[load,pathname]);
 const close=(value:boolean)=>{if(!value){requestRef.current?.abort();requestRef.current=null;setLoading(false);}setDialog(value);};
 return <Dialog.Root open={open} onOpenChange={close}>
  <button type="button" aria-label="Project Reminder" title="Project Reminder" onClick={()=>void load(true)} className="s3-focus s3-preview-icon grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[var(--s3-text)]"><CalendarClock className="size-[18px]" strokeWidth={1.8}/></button>
  <Dialog.Portal>
   <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[3px]"/>
   <Dialog.Content data-spv3={theme} className="fixed left-1/2 top-1/2 z-50 flex max-h-[min(88dvh,720px)] w-[min(480px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-text)] shadow-2xl outline-none">
    <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5">
     <Dialog.Title className="text-lg font-bold tracking-tight">Project Reminder</Dialog.Title>
     <Dialog.Description className="sr-only">Project aktif diurutkan dari deadline paling mendesak.</Dialog.Description>
     <Dialog.Close aria-label="Tutup" className="s3-focus grid size-8 place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]"><X className="size-4"/></Dialog.Close>
    </div>
    <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 py-2 sm:px-5">
     {loading?<p role="status" className="py-6 text-center text-sm text-[var(--s3-muted)]">Memuat project…</p>:error?<div className="py-4 text-center text-sm"><p role="alert">{error}</p><button type="button" className="mt-2 text-[var(--s3-action-text)] underline" onClick={()=>void load(true)}>Coba lagi</button></div>:cards.length===0?<p className="py-6 text-center text-sm text-[var(--s3-muted)]">Tidak ada project aktif.</p>:cards.map(card=>{
      const color=urgency(card.days);
      return <Link key={card.id} href={reminderHref(card,theme,mode)} onClick={()=>close(false)} className="s3-focus block min-w-0 space-y-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-3 text-left transition-colors hover:border-[var(--s3-action)]">
       <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs"><span className="flex items-center gap-1 font-semibold" style={{color}}><Clock className="size-3.5"/>{reminderDeadline(card.days)}</span><span className="text-[var(--s3-muted)]">{card.status==="revisi"?"Perlu revisi":STATUS_LABEL[card.status]}</span></div>
       <div className="flex items-center justify-between gap-3"><h3 className="min-w-0 break-words text-[14px] font-semibold leading-snug">{card.title}</h3><ArrowUpRight aria-hidden className="size-4 shrink-0 text-[var(--s3-action-text)]"/></div>
       <div className="flex items-center gap-3"><div role="progressbar" aria-label={"Progress "+card.title} aria-valuenow={card.progress} aria-valuemin={0} aria-valuemax={100} className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--s3-border)]"><div className="h-full rounded-full" style={{width:card.progress+"%",background:color}}/></div><span className="shrink-0 text-xs tabular-nums text-[var(--s3-muted)]">{card.progress}%</span></div>
      </Link>;
     })}
    </div>
    <div className="shrink-0 px-4 pb-4 pt-2 sm:px-5"><Dialog.Close className="s3-focus h-10 w-full rounded-lg bg-[var(--s3-action)] text-sm font-semibold text-[#10232b] hover:brightness-95">Tutup</Dialog.Close></div>
   </Dialog.Content>
  </Dialog.Portal>
 </Dialog.Root>;
}
