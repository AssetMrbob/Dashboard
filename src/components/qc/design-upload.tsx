"use client";
import {useRef,useState,useEffect} from "react";
import {CloudUpload,FileText,ChevronUp,ChevronDown,Trash2,RotateCcw} from "lucide-react";
import {Button} from "@/components/ui/button";
import {DESIGN_ACCEPT,DESIGN_MAX_BYTES,DESIGN_MAX_FILES,designMime,type DesignAsset} from "@/lib/qc-design-assets";
export async function designRequest(body:object){
 const step="action" in body&&body.action==="complete"?"verifikasi":"persiapan";
 let r:Response;
 try{r=await fetch("/api/qc/design-assets",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});}
 catch{throw Error("Koneksi terputus saat "+step+" unggahan.");}
 const data=await r.json().catch(()=>null);
 if(!r.ok||!data||typeof data!=="object")throw Error(typeof data?.error==="string"?data.error:"Server gagal pada tahap "+step+" (HTTP "+r.status+"). Coba lagi.");
 return data;
}
export function useDesignBundle(id:string|null){
 const [result,setResult]=useState<{id:string;assets:DesignAsset[];error:string}|null>(null);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{if(!id)return;const c=new AbortController();
 fetch("/api/qc/design-assets?bundle="+encodeURIComponent(id),{signal:c.signal,cache:"no-store"})
 .then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.error??"Aset tidak tersedia.");return j.assets as DesignAsset[];})
 .then(assets=>{if(!c.signal.aborted)setResult({id,assets,error:""});})
 .catch(e=>{if(!c.signal.aborted)setResult({id,assets:[],error:e instanceof Error?e.message:"Aset tidak tersedia."});});
 return()=>c.abort();},[id,retry]);
 return {assets:result?.id===id?result.assets:[],loading:!!id&&result?.id!==id,error:result?.id===id?result.error:"",retry:()=>setRetry(n=>n+1)};
}
export function useDesignRead(id:string|null){
 const [result,setResult]=useState<{id:string;url:string;error:string}|null>(null);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{if(!id)return;const c=new AbortController();
 fetch("/api/qc/design-assets?version="+encodeURIComponent(id),{signal:c.signal,cache:"no-store"})
 .then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.error??"File tidak tersedia.");return j.url as string;})
 .then(url=>{if(!c.signal.aborted)setResult({id,url,error:""});})
 .catch(e=>{if(!c.signal.aborted)setResult({id,url:"",error:e instanceof Error?e.message:"File tidak tersedia."});});
 return()=>c.abort();},[id,retry]);
 return {url:result?.id===id?result.url:"",error:result?.id===id?result.error:"",retry:()=>setRetry(n=>n+1)};
}
export function DesignThumbnail({asset}:{asset:DesignAsset}){
 const {url}=useDesignRead(asset.available&&asset.mime!=="application/pdf"?asset.versionId:null);
 const [failedUrl,setFailedUrl]=useState("");
 return <div className="grid aspect-square w-full place-items-center overflow-hidden rounded-lg bg-[var(--s3-nested)] text-[var(--s3-muted)]">
 {url&&failedUrl!==url?/* eslint-disable-next-line @next/next/no-img-element */
 <img src={url} onError={()=>setFailedUrl(url)} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain"/>:<FileText className="size-5" aria-hidden/>}
 </div>;
}
type Job={file:File;assetId:string;replace:boolean};
export function QcDesignUpload({value,onChange,onBusyChange,disabled=false,replaceOnly=false}:{value:DesignAsset[];onChange:(a:DesignAsset[])=>void;onBusyChange:(b:boolean)=>void;disabled?:boolean;replaceOnly?:boolean}){
 const input=useRef<HTMLInputElement>(null),replacement=useRef<string|null>(null),running=useRef(false);
 const [busy,setBusy]=useState(false),[progress,setProgress]=useState<{name:string;percent:number;index:number;total:number}|null>(null),[failed,setFailed]=useState<Job[]>([]),[error,setError]=useState("");
 const blocked=disabled||busy;
 async function upload(jobs:Job[]){
  if(running.current||disabled||!jobs.length)return;
  running.current=true;setBusy(true);onBusyChange(true);setError("");setFailed([]);
  let next=[...value];const errors:Job[]=[];
  try{
   for(let i=0;i<jobs.length;i++){
    const job=jobs[i],f=job.file,mime=designMime(f.name);setProgress({name:f.name,percent:0,index:i+1,total:jobs.length});
    try{
     if(!mime||f.size<1||f.size>DESIGN_MAX_BYTES|| (f.type&&f.type!==mime))throw Error("Format atau ukuran file tidak valid.");
     const p=await designRequest({action:"prepare",name:f.name,size:f.size,mime});
     if(typeof p.id!=="string"||typeof p.url!=="string"||p.mime!==mime)throw Error("Respons persiapan upload tidak lengkap.");
     let uploadUrl:URL;try{uploadUrl=new URL(p.url);}catch{throw Error("URL unggahan tidak valid.");}
     if(uploadUrl.protocol!=="https:"||!uploadUrl.hostname.endsWith(".r2.cloudflarestorage.com"))throw Error("URL penyimpanan tidak valid.");
     await new Promise<void>((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open("PUT",p.url);xhr.setRequestHeader("Content-Type",p.mime);xhr.timeout=180000;
      xhr.upload.onprogress=e=>{if(e.lengthComputable)setProgress({name:f.name,percent:Math.round(e.loaded/e.total*100),index:i+1,total:jobs.length});};
      xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error("R2 menolak unggahan (HTTP "+xhr.status+")."));
      xhr.onerror=()=>reject(Error("Koneksi unggah terputus."));xhr.ontimeout=()=>reject(Error("Unggahan kedaluwarsa."));xhr.send(f);});
     const completed=await designRequest({action:"complete",id:p.id});
     if(completed.id!==p.id)throw Error("Respons verifikasi upload tidak valid.");
     const a:DesignAsset={assetId:job.assetId,versionId:p.id,name:f.name,mime,size:f.size,created_at:new Date().toISOString(),available:true};
     next=job.replace?next.map(x=>x.assetId===job.assetId?a:x):[...next,a];onChange(next);
    }catch(e){errors.push(job);setError(e instanceof Error?e.message:"Upload gagal.");}
   }
  }finally{running.current=false;setBusy(false);setProgress(null);setFailed(errors);onBusyChange(errors.length>0);}
 }
 function pick(files:FileList|null,replace:string|null=null){
  if(!files||blocked||failed.length)return;
  const selected=Array.from(files);
  if(!selected.length)return;
  if((replace&&selected.length!==1)||(!replace&&(replaceOnly||value.length+selected.length>DESIGN_MAX_FILES))){setError("Maksimal 20 file per pengajuan.");return;}
  void upload(selected.map(f=>({file:f,assetId:replace??crypto.randomUUID(),replace:!!replace})));
 }
 function move(i:number,delta:number){const next=[...value];const target=i+delta;if(target<0||target>=next.length)return;[next[i],next[target]]=[next[target],next[i]];onChange(next);}
 function openPicker(id:string|null){replacement.current=id;if(input.current){input.current.multiple=!id;input.current.click();}}
 return <div className="space-y-3">
 <input ref={input} type="file" accept={DESIGN_ACCEPT} className="hidden" disabled={blocked} onChange={e=>{pick(e.target.files,replacement.current);e.target.value="";replacement.current=null;}}/>
 {!replaceOnly&&<button type="button" disabled={blocked||failed.length>0||value.length>=DESIGN_MAX_FILES} onClick={()=>openPicker(null)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();pick(e.dataTransfer.files);}} className="s3-focus flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-[var(--s3-brand-border)] bg-[var(--s3-soft)] p-5 text-center disabled:opacity-60">
 <CloudUpload className="size-7 text-[var(--s3-action-text)]"/><strong>Tarik & lepas atau pilih file desain</strong><span className="text-[11px] text-[var(--s3-muted)]">JPG, PNG, WEBP, PDF · 20 MB/file · maks. 20 file</span></button>}
 {value.length>0&&<><div className="flex justify-between text-[12px] font-semibold"><span>{value.length} file · 1 karya QC</span><span className="text-[var(--s3-muted)]">{replaceOnly?"Ganti file yang perlu revisi":"Urutkan sesuai kebutuhan"}</span></div>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{value.map((a,i)=><div key={a.assetId} className="min-w-0 rounded-xl border border-[var(--s3-border)] p-2">
 <DesignThumbnail asset={a}/><p className="mt-1 truncate text-[12px] font-medium" title={a.name}>{i+1}. {a.name}</p><p className="text-[10px] text-[var(--s3-muted)]">{(a.size/1048576).toFixed(1)} MB</p>
 <div className="mt-1 flex flex-wrap gap-1"><Button type="button" size="sm" variant="secondary" disabled={blocked||failed.length>0} onClick={()=>openPicker(a.assetId)}>Ganti</Button>
 {!replaceOnly&&<><button type="button" className="s3-focus rounded-md p-1" disabled={blocked||i===0} onClick={()=>move(i,-1)} aria-label="Naikkan urutan"><ChevronUp className="size-4"/></button><button type="button" className="s3-focus rounded-md p-1" disabled={blocked||i===value.length-1} onClick={()=>move(i,1)} aria-label="Turunkan urutan"><ChevronDown className="size-4"/></button><button type="button" className="s3-focus rounded-md p-1 text-[var(--s3-bad)]" disabled={blocked} aria-label="Hapus file" onClick={()=>onChange(value.filter(x=>x.assetId!==a.assetId))}><Trash2 className="size-4"/></button></>}</div>
 </div>)}</div></>}
 {progress&&<div role="status" className="space-y-1 rounded-xl border border-[var(--s3-border)] p-3"><div className="flex justify-between gap-2"><span className="truncate">{progress.index}/{progress.total} · {progress.name}</span><strong>{progress.percent===100?"Verifikasi":progress.percent+"%"}</strong></div><progress max={100} value={progress.percent} className="h-2 w-full accent-[var(--s3-action)]"/></div>}
 {error&&<p role="alert" className="text-[12px] text-[var(--s3-bad)]">{error}</p>}
 {failed.length>0&&<div className="space-y-1"><p className="text-[12px]">{failed.map(x=>x.file.name).join(", ")}</p><div className="flex gap-2"><Button type="button" variant="secondary" size="sm" disabled={blocked} onClick={()=>void upload(failed)}><RotateCcw className="size-4"/>Coba lagi</Button><Button type="button" variant="ghost" size="sm" onClick={()=>{setFailed([]);setError("");onBusyChange(false);}}>Abaikan file gagal</Button></div></div>}
 </div>;
}
