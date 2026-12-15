"use client";
import { useEffect,useState } from "react";
import { Check,X,ChevronRight,ChevronDown,ShieldCheck,RotateCcw,Building2,Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accessFeatures,permissionKey,effectiveDraft,mergeDraft,toggleDraft,leaderboardCeiling,type AccessSubject,type AccessScope,type AccessMode,type DraftPermissions,type DraftChanges } from "@/lib/access-registry";

import {fromLeaderboardRules,toLeaderboardRules,withoutLeaderboardRules,leaderboardRuleKey,type LeaderboardConfig} from "@/lib/leaderboard-access-config";
import {saveLeaderboardRules} from "./actions";

const roles:AccessSubject[]=[{id:"super_admin",label:"SPV",role:"super_admin"},{id:"leader",label:"Leader",role:"leader"},{id:"member",label:"Staff",role:"member"}];
const pill=(active:boolean)=>"s3-focus rounded-full px-3 py-1.5 text-sm font-medium "+(active?"bg-[var(--s3-nested)] text-[var(--s3-action-text)]":"text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]");
export function AccessMatrix({divisions,members,userId,leaderboardConfig}:{divisions:AccessSubject[];members:AccessSubject[];userId:string;leaderboardConfig:LeaderboardConfig|null}) {
 const [scope,setScope]=useState<AccessScope>("member");
 const [mode,setMode]=useState<AccessMode>("view");
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 const [saved,setSaved]=useState<DraftPermissions>({});
 const [edits,setEdits]=useState<DraftChanges>({});
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [live,setLive]=useState(leaderboardConfig);
 const [notice,setNotice]=useState("");
 const storageKey="access-matrix-draft-v1:"+userId;
 useEffect(()=>{try{const raw=localStorage.getItem(storageKey);if(raw){const parsed=JSON.parse(raw);if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))setSaved(Object.fromEntries(Object.entries(parsed).filter(([,v])=>typeof v==="boolean")) as DraftPermissions);}}catch{setNotice("Draft lokal tidak dapat dimuat.");}finally{setReady(true);}},[storageKey]);
 const base=live?{...withoutLeaderboardRules(saved),...fromLeaderboardRules(live.rules)}:saved;
 const merged=mergeDraft(base,edits);
 const liveChanged=!!live&&Object.keys(edits).some(k=>leaderboardRuleKey(k)!==null);
 const subjects=scope==="division"?divisions:scope==="role"?roles:members;
 const count=Object.keys(edits).length;
 function toggle(f:typeof accessFeatures[number],s:AccessSubject,child=""){
   setEdits(old=>toggleDraft(base,old,scope,s,mode,f,child));
   setNotice("");
 }
 async function save(){
   if(busy)return;setBusy(true);setNotice("");
   let liveSaved=false;
   try{
     if(live&&liveChanged){const result=await saveLeaderboardRules(toLeaderboardRules(merged),live.revision);if(!result.ok){setNotice(result.message);return;}setLive(result.config);liveSaved=true;}
     const local=live?withoutLeaderboardRules(merged):merged;
     localStorage.setItem(storageKey,JSON.stringify(local));setSaved(local);setEdits({});
     setNotice(liveSaved?"Aturan View Leaderboard tersimpan di server. Modul lain hanya draft lokal.":"Draft tersimpan di browser ini. Akses akun tidak berubah.");
   }catch{setNotice(liveSaved?"Leaderboard tersimpan di server; draft lokal gagal disimpan. Muat ulang.":"Perubahan tidak dapat dikonfirmasi.");}
   finally{setBusy(false);}
 }
 function cell(f:typeof accessFeatures[number],s:AccessSubject,child=""){
   const locked=s.role==="super_admin"||f.id==="access-management";
   const blocked=locked||leaderboardCeiling(merged,scope,s,mode,f)||(!!child&&!effectiveDraft(merged,scope,s,mode,f))||(mode==="edit"&&!effectiveDraft(merged,scope,s,"view",f,child));
   const allowed=effectiveDraft(merged,scope,s,mode,f,child);
   const override=scope==="member"&&Object.hasOwn(merged,permissionKey(scope,s.id,mode,f.id,child));
   const label=[f.label,child?f.children?.find(c=>c.id===child)?.label:"",s.label,mode,allowed?"Allowed":"Denied"].filter(Boolean).join(" · ");
   return <td key={s.id} className="min-w-[86px] border-b border-[var(--s3-border)] px-2 py-1.5 text-center"><button type="button" title={label+(locked?" · Protected":scope==="member"?(override?" · Individual override":" · Inherited"):"")} aria-label={label} aria-pressed={allowed} disabled={blocked||!ready||busy} onClick={()=>toggle(f,s,child)} className={"s3-focus relative inline-flex size-8 items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-50 "+(allowed?"bg-emerald-500/10 text-emerald-600 dark:text-emerald-400":"bg-red-500/10 text-red-600 dark:text-red-400")}>{locked?<Lock size={14}/>:allowed?<Check size={17}/>:<X size={17}/>} {override&&!locked&&<span aria-hidden className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-[var(--s3-brand)]"/>}</button></td>;
 }
 return <div className="mx-auto w-full min-w-0 max-w-[1280px] space-y-3 pb-4">
   <section className="s3-surface min-w-0 space-y-4 p-3 sm:p-5">
    <header className="flex items-center gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--s3-soft)] text-[var(--s3-action-text)]"><ShieldCheck size={24}/></div><div className="min-w-0 flex-1"><h1 className="text-xl font-semibold">Access Management</h1><p className="text-xs text-[var(--s3-muted)]">Permissions</p></div><button type="button" className="s3-focus rounded-lg p-2 text-[var(--s3-muted)]" title="Batalkan perubahan" aria-label="Batalkan perubahan" disabled={busy} onClick={()=>{setEdits({});setNotice("");}}><RotateCcw size={18}/></button></header>
    <div role="group" aria-label="Scope" className="flex gap-1">{(["division","role","member"] as const).map(v=><button key={v} type="button" aria-pressed={scope===v} className={pill(scope===v)} onClick={()=>setScope(v)}>{v[0].toUpperCase()+v.slice(1)}</button>)}</div>
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-sm font-medium"><Building2 size={15}/>Creative Marketing</span><div role="group" aria-label="Permission" className="flex gap-1">{(["view","edit"] as const).map(v=><button key={v} type="button" aria-pressed={mode===v} className={pill(mode===v)} onClick={()=>setMode(v)}>{v==="view"?"View":"Edit"}</button>)}</div></div>
    <div className="max-h-[65vh] min-w-0 overflow-auto rounded-lg"><table className="w-full border-separate border-spacing-0 text-sm"><thead className="sticky top-0 z-20 bg-[var(--s3-card)]"><tr><th scope="col" className="sticky left-0 z-30 min-w-[210px] border-b border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-left text-xs font-medium text-[var(--s3-muted)]">Features</th>{subjects.map(s=><th scope="col" key={s.id} className="min-w-[86px] border-b border-[var(--s3-border)] px-2 py-3 text-center text-xs font-medium">{s.label}</th>)}</tr></thead><tbody>{accessFeatures.flatMap(f=>[
      <tr key={f.id}><th scope="row" className="sticky left-0 z-10 border-b border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-left font-medium">{f.children?.length?<button type="button" className="s3-focus flex items-center gap-2 text-left" aria-expanded={!!expanded[f.id]} onClick={()=>setExpanded(o=>({...o,[f.id]:!o[f.id]}))}>{expanded[f.id]?<ChevronDown size={15}/>:<ChevronRight size={15}/>}<span>{f.label}</span></button>:<span className="pl-[23px]">{f.label}</span>}</th>{subjects.map(s=>cell(f,s))}</tr>,
      ...(expanded[f.id]?(f.children??[]).map(c=><tr key={f.id+"/"+c.id}><th scope="row" className="sticky left-0 z-10 border-b border-[var(--s3-border)] bg-[var(--s3-card)] py-2 pl-9 pr-2 text-left text-xs font-normal text-[var(--s3-muted)]">{c.label}</th>{subjects.map(s=>cell(f,s,c.id))}</tr>):[])
    ])}</tbody></table></div>
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3 text-xs text-[var(--s3-muted)]"><span className="flex items-center gap-1"><Check size={14} className="text-emerald-500"/>Allowed</span><span className="flex items-center gap-1"><X size={14} className="text-red-500"/>Denied</span><span>{accessFeatures.length} Pages</span></div><div className="flex items-center gap-2"><span className="text-xs text-[var(--s3-muted)]">{count?count+" perubahan":"Tidak ada perubahan"}</span><Button variant="ghost" size="sm" disabled={!count||busy} onClick={()=>setEdits({})}>Cancel</Button><Button size="sm" disabled={!ready||!count||busy} onClick={()=>void save()}>{busy?"Saving…":liveChanged?"Save Changes":"Save Draft"}</Button></div></div>
    <p className="text-xs text-[var(--s3-muted)]" role="status">{notice||(live?"Hanya View Leaderboard terhubung ke server. Permission lainnya masih draft.":"Draft konfigurasi · Backend belum diaktifkan. Akses akun tidak berubah.")}</p>
   </section>
 </div>;
}
