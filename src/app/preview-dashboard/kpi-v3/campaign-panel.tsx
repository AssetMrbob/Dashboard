"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { KpiCampaign } from "@/lib/kpi-campaign";
type Person={id:string;nickname:string};
export function CampaignPanel({periodId,rows,people}:{periodId:string;rows:KpiCampaign[]|null;people:Person[]}){
 const router=useRouter();
 const [id,setId]=useState<string|null>(null);const [title,setTitle]=useState("");const [creator,setCreator]=useState("");const [approved,setApproved]=useState(false);const [executed,setExecuted]=useState(false);const [cross,setCross]=useState(false);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 const save=async()=>{if(!title.trim()||busy)return;setBusy(true);setMessage("");try{
   const db=createClient();const row={title:title.trim(),creator_id:creator||null,approved,executed,cross_division:cross};
   const res=id?await db.from("kpi_campaigns").update(row).eq("id",id).eq("period_id",periodId).select("id").single():await db.from("kpi_campaigns").insert({...row,period_id:periodId}).select("id").single();
   if(res.error||!res.data){setMessage("Campaign gagal disimpan. Cek duplikat, izin dan periode.");return;}
   setId(null);setTitle("");setCreator("");setApproved(false);setExecuted(false);setCross(false);setMessage("Campaign tersimpan.");router.refresh();
 }catch{setMessage("Campaign gagal disimpan.");}finally{setBusy(false);}};
 return <section className="card space-y-3 p-4">
  <h2 className="text-sm font-bold">Campaign Sosmed — sumber KPI</h2>
  <p className="text-xs text-muted">Dicatat sekali oleh Leader Sosmed. KPI Cindy, Dewi dan SPV mengambil dari catatan yang sama.</p>
  {rows===null?<p className="text-xs text-amber-600">Penyimpanan campaign belum siap.</p>:<>
  <div className="grid gap-2 sm:grid-cols-2">
   <label className="text-xs">Nama campaign<input className="input mt-1 block w-full" maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></label>
   <label className="text-xs">PIC pengusul<select className="input mt-1 block w-full" value={creator} onChange={e=>setCreator(e.target.value)}><option value="">—</option>{people.map(p=><option key={p.id} value={p.id}>{p.nickname}</option>)}</select></label>
   <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={approved} onChange={e=>{setApproved(e.target.checked);if(!e.target.checked)setExecuted(false);}}/>Disetujui Leader</label>
   <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={executed} disabled={!approved} onChange={e=>setExecuted(e.target.checked)}/>Sudah dieksekusi</label>
   <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={cross} onChange={e=>setCross(e.target.checked)}/>Lintas divisi</label>
   <button type="button" disabled={busy||!title.trim()} onClick={save} className="rounded-full bg-kobalt px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy?"Menyimpan…":id?"Simpan koreksi":"Tambah campaign"}</button>
  </div>
  {message&&<p role="status" className="text-xs">{message}</p>}
  {rows.map(r=><div key={r.id} className="flex items-center justify-between gap-2 rounded border border-line p-2 text-xs"><div><p className="font-bold">{r.title}</p><p className="text-muted">{people.find(p=>p.id===r.creator_id)?.nickname??"Tanpa PIC"} · {r.executed?"Dieksekusi":r.approved?"ACC":"Ide"}{r.cross_division?" · Lintas divisi":""}</p></div><button type="button" onClick={()=>{setId(r.id);setTitle(r.title);setCreator(r.creator_id??"");setApproved(r.approved);setExecuted(r.executed);setCross(r.cross_division);setMessage("");}} className="font-bold">Koreksi</button></div>)}
  </>}
 </section>;
}
