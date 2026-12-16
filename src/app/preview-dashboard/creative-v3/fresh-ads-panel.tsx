"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Period } from "@/lib/types";
import type { FreshAdReview } from "@/lib/kpi-fresh-ads";
import { saveFreshAdReview } from "./fresh-ads-action";

type Person={id:string;nickname:string};
export function FreshAdsPanel({period,rows,people,canEdit,ready}:{period:Period;rows:FreshAdReview[];people:Person[];canEdit:boolean;ready:boolean}){
  const router=useRouter();
  const [url,setUrl]=useState("");const [date,setDate]=useState("");const [creatorId,setCreator]=useState("");const [editorId,setEditor]=useState("");
  const [fresh,setFresh]=useState(false);const [winning,setWinning]=useState(false);const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
  const [edit,setEdit]=useState<string|null>(null);
  // HP: form validasi disembunyikan di balik tombol supaya halaman ringkas.
  const [formOpen,setFormOpen]=useState(false);
  const save=async()=>{setBusy(true);setMessage("");try{const result=await saveFreshAdReview({periodId:period.id,url,date,creatorId,editorId,fresh,winning});setMessage(result.message);if(result.ok){setUrl("");setDate("");setCreator("");setEditor("");setFresh(false);setWinning(false);setEdit(null);router.refresh();}}catch{setMessage("Validasi gagal disimpan.");}finally{setBusy(false);}};
  return <section className="card space-y-3 p-4">
    <h2 className="text-lg font-bold text-main">Validasi Winning Creative</h2>
    <p className="hidden text-xs text-muted md:block">Periode {period.start_date} – {period.end_date}. Creative baru hasil tim dari periode ini atau satu periode sebelumnya, bukan tanggal iklan mulai berjalan. Link karya yang sama dihitung sekali.</p>
    {!ready?<p role="alert" className="text-xs text-amber-600">Penyimpanan review belum siap. KPI winning tidak dihitung dari data ini sampai schema tersedia.</p>:<>
      {canEdit&&<button type="button" onClick={()=>setFormOpen(v=>!v)} aria-expanded={formOpen} className="w-full rounded-full border border-line px-4 py-2.5 text-xs font-bold text-main md:hidden">{formOpen?"Tutup form validasi":"+ Validasi creative"}</button>}
      {canEdit&&<div className={`${formOpen?"grid":"hidden"} gap-2 sm:grid-cols-2 md:grid`}>
        <label className="text-xs text-muted">Link konten asli<input className="input mt-1 block w-full" type="url" value={url} readOnly={!!edit} onChange={e=>setUrl(e.target.value)} placeholder="https://..." /></label>
        <label className="text-xs text-muted">Tanggal upload asli (jika tidak ditemukan sistem)<input className="input mt-1 block w-full" type="date" value={date} onChange={e=>setDate(e.target.value)} /></label>
        <label className="text-xs text-muted">Creator<select className="input mt-1 block w-full" value={creatorId} onChange={e=>setCreator(e.target.value)}><option value="">–</option>{people.map(p=><option key={p.id} value={p.id}>{p.nickname}</option>)}</select></label>
        <label className="text-xs text-muted">Editor<select className="input mt-1 block w-full" value={editorId} onChange={e=>setEditor(e.target.value)}><option value="">–</option>{people.map(p=><option key={p.id} value={p.id}>{p.nickname}</option>)}</select></label>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={fresh} onChange={e=>{setFresh(e.target.checked);if(!e.target.checked)setWinning(false);}}/>Saya konfirmasi ini creative baru produksi tim</label>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" disabled={!fresh} checked={winning} onChange={e=>setWinning(e.target.checked)}/>Tandai sebagai winning</label>
        <button type="button" disabled={busy||!url||(!creatorId&&!editorId)} onClick={save} className="rounded-full bg-kobalt px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy?"Menyimpan…":edit?"Simpan perubahan":"Simpan validasi"}</button>
        {message&&<p role="status" className="text-xs">{message}</p>}
      </div>}
      <div className="space-y-2">
        {!rows.length&&<p className="text-xs text-muted">Belum ada creative direview.</p>}
        {rows.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-line p-2 text-xs">
          <div className="min-w-0"><a href={r.content_url} target="_blank" rel="noreferrer" className="break-all font-semibold text-main">{r.content_url}</a><p className="text-muted">{r.original_published_date} · {r.date_source==="social"?"Tanggal sistem":"Tanggal manual tervalidasi"}</p></div>
          <span>{r.leader_marked_winning?"Winning fresh":r.leader_confirmed_fresh?"Fresh, bukan winning":"Bukan fresh"}</span>
          {canEdit&&<button type="button" className="font-bold" onClick={()=>{setFormOpen(true);setEdit(r.id);setUrl(r.content_url);setDate(r.original_published_date);setCreator(r.creator_id??"");setEditor(r.editor_id??"");setFresh(r.leader_confirmed_fresh);setWinning(r.leader_marked_winning);setMessage("");}}>Koreksi</button>}
        </div>)}
      </div>
    </>}
  </section>;
}
