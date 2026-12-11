"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { ProductionTodo } from "@/lib/kpi-todo-production";
export function TodoProductionPanel({periodId,rows,canReview}:{periodId:string;rows:ProductionTodo[];canReview:boolean}){
 const [busy,setBusy]=useState<string|null>(null),[message,setMessage]=useState("");
 const router=useRouter();
 const flagged=rows.filter(r=>r.duplicate_count>0||r.bucket.includes("unclassified"));
 if(!flagged.length)return null;
 const review=async(r:ProductionTodo,count:boolean)=>{
  if(!canReview||busy)return;setBusy(r.todo_id);setMessage("");
  try{const result=await createClient().rpc("kpi_review_todo_production",{p_period:periodId,p_todo:r.todo_id,p_fingerprint:r.fingerprint,p_count:count});
   if(result.error){setMessage("Verifikasi gagal. Muat ulang data dan periksa izin.");return;}
   setMessage(count?"Output diverifikasi sebagai konten berbeda.":"Output tidak dihitung.");router.refresh();
  }catch{setMessage("Verifikasi gagal.");}finally{setBusy(null);}
 };
 return <section className="card mb-4 space-y-3 p-4">
  <h2 className="text-sm font-bold">Verifikasi produksi To-do</h2>
  <p className="text-xs text-muted">100% + link karya = 1 output. Judul atau link berulang perlu verifikasi atasan; platform ambigu perlu diperjelas di To-do.</p>
  {message&&<p role="status" className="text-xs">{message}</p>}
  {flagged.map(r=><div key={r.todo_id} className="space-y-2 rounded border border-line p-3 text-xs">
   <div className="font-semibold">{r.ownerLabel?`${r.ownerLabel} · `:""}{r.title}</div><p className="text-muted">{r.output_type} · {r.completed_on} · {r.bucket.includes("unclassified")?"Perjelas jenis output/platform":r.decision==="pending"?"Menunggu verifikasi":r.decision==="verified"?"Diverifikasi":"Tidak dihitung"}</p>
   <a className="underline" href={r.work_url} target="_blank" rel="noopener noreferrer">Buka link karya</a>
   {r.duplicate_count>0&&<p className="text-muted">{r.duplicate_count} To-do lain memiliki judul atau link sama.</p>}
   {r.matches?.map((m,i)=><div key={i} className="rounded bg-[var(--s3-nested)] p-2"><p>{m.owner} · {m.title}</p><p className="text-muted">{m.output_type} · {m.completed_on}</p><a href={m.work_url} target="_blank" rel="noopener noreferrer" className="underline">Bandingkan link</a></div>)}
   {canReview&&r.duplicate_count>0&&<div className="flex flex-wrap gap-2"><button className="rounded border px-3 py-2 font-bold" disabled={busy!==null} onClick={()=>review(r,true)}>Konten berbeda / hitung</button><button className="rounded border px-3 py-2" disabled={busy!==null} onClick={()=>review(r,false)}>Duplikat / jangan hitung</button></div>}
  </div>)}
 </section>;
}
