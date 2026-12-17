"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {Button} from "@/components/ui/button";
import {canCheckPage,canRefresh,nextCheckDelay,shouldShowUpdate,type Version} from "@/lib/open-page-version";

type Kind="qc"|"content"|"ad";
const OWN_CHANGE="dashboard:open-page-own-change";
export function notifyOpenPageOwnChange(kind:Kind,id:string,version?:string){if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent(OWN_CHANGE,{detail:{kind,id,version}}));}

export function useOpenPageVersion({kind,id,qcId,enabled,watchComments=true,initialVersion,initialQcVersion,isDirty,getDraftText}:{kind:Kind;id:string|null;qcId?:string|null;enabled:boolean;watchComments?:boolean;initialVersion?:string;initialQcVersion?:string|null;isDirty:()=>boolean;getDraftText:()=>string}){
  const pageKey=`${kind}:${id??""}:${qcId??""}`;
  const [prompt,setPrompt]=useState({key:pageKey,stale:false,copied:false,dirty:false,fallback:""});
  const stale=prompt.key===pageKey&&prompt.stale;
  const latest=useRef({isDirty,getDraftText});
  useEffect(()=>{latest.current={isDirty,getDraftText};},[isDirty,getDraftText]);
  const baseline=useRef<Version|null>(null);
  const initialDoc=useRef(initialVersion);
  const initialVersionRef=useRef(initialVersion);
  useEffect(()=>{initialVersionRef.current=initialVersion;},[initialVersion]);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const controller=useRef<AbortController|null>(null);
  const active=useRef(false);
  const generation=useRef(0);
  const pendingAdopt=useRef(false);
  const lastFailure=useRef(0);
  const checkRef=useRef<(adopt?:boolean)=>Promise<void>>(async()=>{});
  const db=useMemo(()=>createClient(),[]);
  const check=useCallback(async(adopt=false)=>{
    if(!canCheckPage(enabled,id,document.visibilityState==="visible",stale,adopt))return;
    if(!adopt&&Date.now()-lastFailure.current<15000)return;
    if(active.current){if(adopt)pendingAdopt.current=true;return;}
    active.current=true;
    const started=generation.current;
    const abort=new AbortController();controller.current=abort;
    const timeout=window.setTimeout(()=>abort.abort(),8000);
    try{
      const {data,error}=await db.rpc("dashboard_open_page_versions",{p_kind:kind,p_id:id,p_qc_id:qcId??null}).abortSignal(abort.signal).single<Version>();
      if(error||!data||abort.signal.aborted){lastFailure.current=Date.now();return;}
      if(started!==generation.current||!data.document_version)return;
      if(adopt){baseline.current=data;return;}
      if(!baseline.current){
        baseline.current={...data,document_version:initialDoc.current??data.document_version,qc_version:initialQcVersion??data.qc_version};
      }
      const compared=watchComments?data:{...data,comment_revision:baseline.current.comment_revision};
      if(shouldShowUpdate(baseline.current,compared,false))setPrompt({key:pageKey,stale:true,copied:false,dirty:latest.current.isDirty(),fallback:""});
    }catch{lastFailure.current=Date.now();/* Kegagalan jaringan tidak memblokir halaman. */}
    finally{window.clearTimeout(timeout);if(controller.current===abort)controller.current=null;active.current=false;if(pendingAdopt.current){pendingAdopt.current=false;queueMicrotask(()=>void checkRef.current(true));}}
  },[enabled,id,kind,qcId,initialQcVersion,stale,pageKey,watchComments,db]);
  useEffect(()=>{checkRef.current=check;},[check]);
  useEffect(()=>{generation.current++;baseline.current=null;initialDoc.current=initialVersionRef.current;},[pageKey]);
  const adoptOwnChange=useCallback(async()=>{await check(true);},[check]);
  useEffect(()=>{const own=(event:Event)=>{const detail=(event as CustomEvent<{kind:Kind;id:string;version?:string}>).detail;if(detail?.kind!==kind||detail.id!==id)return;generation.current++;if(detail.version){initialDoc.current=detail.version;if(baseline.current)baseline.current.document_version=detail.version;}else void adoptOwnChange();};window.addEventListener(OWN_CHANGE,own);return()=>window.removeEventListener(OWN_CHANGE,own);},[kind,id,adoptOwnChange]);
  useEffect(()=>{
    if(!enabled||!id||stale)return;
    let stopped=false;
    const schedule=()=>{if(timer.current)clearTimeout(timer.current);if(!stopped&&document.visibilityState==="visible")timer.current=setTimeout(async()=>{await check();schedule();},nextCheckDelay());};
    const visible=()=>{if(document.visibilityState==="visible"){void check();schedule();}else{if(timer.current)clearTimeout(timer.current);timer.current=null;controller.current?.abort();}};
    visible();document.addEventListener("visibilitychange",visible);
    window.addEventListener("focus",visible);
    return()=>{stopped=true;if(timer.current)clearTimeout(timer.current);controller.current?.abort();document.removeEventListener("visibilitychange",visible);window.removeEventListener("focus",visible);};
  },[enabled,id,stale,check]);
  const overlay=stale?<div role="presentation" className="fixed inset-0 z-[200] flex items-center justify-center bg-zinc-500/65 p-4 backdrop-grayscale">
    <div role="alertdialog" aria-modal="true" aria-labelledby="page-update-title" className="s3-surface w-full max-w-sm space-y-4 p-5 text-center shadow-2xl">
      <h2 id="page-update-title" className="text-lg font-semibold text-[var(--s3-text)]">Ada update baru. Refresh dulu untuk melanjutkan.</h2>
      {prompt.dirty&&<p className="text-sm text-[var(--s3-muted)]">Ada tulisan yang belum tersimpan. Salin dulu sebelum refresh.</p>}
      {prompt.fallback&&<><textarea readOnly aria-label="Teks yang belum tersimpan" value={prompt.fallback} onFocus={e=>e.currentTarget.select()} className="h-32 w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-left text-xs"/><Button variant="secondary" onClick={()=>setPrompt(p=>({...p,copied:true}))}>Saya sudah salin</Button></>}
      <div className="flex justify-center gap-2">
        {prompt.dirty&&<Button variant="secondary" onClick={async()=>{const draft=latest.current.getDraftText();try{await navigator.clipboard.writeText(draft);setPrompt(p=>({...p,copied:true}));}catch{setPrompt(p=>({...p,fallback:draft}));}}}>{prompt.copied?"Tersalin":"Salin perubahan"}</Button>}
        <Button disabled={!canRefresh(prompt.dirty,prompt.copied)} onClick={()=>window.location.reload()}>Refresh</Button>
      </div>
    </div>
  </div>:null;
  return {overlay,adoptOwnChange,stale};
}
