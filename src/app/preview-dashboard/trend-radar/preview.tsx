"use client";

import { useRef, useState } from "react";
import { Radar, RefreshCw, ChevronDown, ExternalLink, Bookmark, Lightbulb, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import type { RadarResult } from "@/lib/trend-radar-contract";
import { runTrendRadar } from "./actions";

const tabs=[{key:"all",label:"Semua"},{key:"viral",label:"Viral Content"},{key:"moment",label:"Trending News"},{key:"other",label:"Phenomenon"},{key:"saved",label:"Disimpan"}] as const;
type Filter=typeof tabs[number]["key"];
const dateFormat=new Intl.DateTimeFormat("id-ID",{timeZone:"Asia/Jakarta",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const sourceDate=new Intl.DateTimeFormat("id-ID",{timeZone:"Asia/Jakarta",day:"numeric",month:"short",year:"numeric"});
export function TrendRadarPreview({enabled,aiEnabled,initial}:{enabled:boolean;aiEnabled:boolean;initial:RadarResult}){
  const [filter,setFilter]=useState<Filter>("all");
  const [result,setResult]=useState<Extract<RadarResult,{ok:true}>|null>(initial.ok?initial:null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(initial.ok?"":initial.error);
  const [saved,setSaved]=useState<string[]>([]);
  const running=useRef(false);
  const items=result?.items??[];
  const visible=items.filter(i=>filter==="all"||filter===i.kind||(filter==="saved"&&saved.includes(i.id)));
  async function refresh(){
    if(running.current||!enabled)return;
    running.current=true;setBusy(true);setError("");
    try{
      const next=await runTrendRadar();
      if(next.ok)setResult(next);else setError(next.error);
    }catch{setError("Scan gagal. Coba lagi.");}
    finally{running.current=false;setBusy(false);}
  }
  return <div className="min-w-0 space-y-3 pb-3">
    <PageHeader title="Trend Radar" indicator={<PreviewIndicator>PRATINJAU</PreviewIndicator>} action={<div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" size="sm" disabled={!enabled||busy} onClick={refresh}><RefreshCw className={busy?"size-4 animate-spin":"size-4"}/>{busy?"Memuat…":"Muat hasil"}</Button></div>}/>
    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[var(--s3-muted)]"><span>Indonesia · Riset harian 07.00 WIB</span><span>{result?"Scan: "+dateFormat.format(new Date(result.scannedAt))+" WIB":"Belum ada scan"}</span></div>
    <div className="s3-surface grid grid-cols-3 divide-x divide-[var(--s3-border)] p-3">
      {[{name:"Viral Content",count:items.filter(i=>i.kind==="viral").length},{name:"Trending News",count:items.filter(i=>i.kind==="moment").length},{name:"Phenomenon",count:items.filter(i=>i.kind==="other").length}].map(m=><div key={m.name} className="min-w-0 px-1 text-center"><p className="text-[11px] text-[var(--s3-muted)] sm:text-[12px]">{m.name}</p><strong className="s3-tnum text-[26px] font-semibold leading-tight text-[var(--s3-action-text)]">{result?m.count:"—"}</strong></div>)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Filter tren">{tabs.map(t=><button key={t.key} type="button" aria-pressed={filter===t.key} onClick={()=>setFilter(t.key)} className={"s3-focus rounded-lg px-3 py-2 text-[13px] font-medium "+(filter===t.key?"bg-[var(--s3-soft)] text-[var(--s3-action-text)]":"text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]")}>{t.label}</button>)}</div>
      <span className="text-[11px] text-[var(--s3-muted)]">Bukti 3 tanggal terakhir</span>
    </div>
    {error&&<div role="alert" className="s3-surface flex items-center gap-2 p-3 text-[13px] text-[var(--s3-warn)]"><CircleAlert className="size-4 shrink-0"/>{error}</div>}
    {result?.warnings.map(w=><p key={w} className="text-[12px] text-[var(--s3-warn)]">{w}</p>)}
    {!result&&<div className="s3-surface flex flex-col items-center gap-2 p-6 text-center"><Radar className="size-9 text-[var(--s3-action-text)]"/><h2 className="text-[16px] font-semibold">Riset pagi</h2><p className="text-[13px] text-[var(--s3-muted)]">{enabled?(aiEnabled?"Hasil muncul setelah worker pagi berhasil. Muat hasil tidak memanggil API.":"Aktifkan API key publik dan pasang scheduler lokal."):"Riset hanya tersedia di localhost."}</p></div>}
    {result&&<div className="flex flex-wrap justify-between gap-2 text-[12px] text-[var(--s3-muted)]"><span>{visible.length} tren · cek sumber</span><span>{result.aiStatus}</span></div>}
    {result&&!visible.length&&<div className="s3-surface p-4 text-center text-[13px] text-[var(--s3-muted)]">{items.length?"Belum ada tren pada filter ini.":"Belum menemukan tren yang memenuhi kriteria hari ini."}</div>}
    {visible.map(item=>{
      const idea=result?.ideas.find(i=>i.id===item.id);
      const bookmarked=saved.includes(item.id);
      return <details key={item.id} className="s3-surface group min-w-0 overflow-hidden">
        <summary className="s3-focus flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <span className="s3-nested grid size-10 shrink-0 place-items-center"><Radar className="size-5 text-[var(--s3-action-text)]"/></span>
          <span className="min-w-0 flex-1"><strong className="block break-words text-[15px] font-semibold">{item.title}</strong><span className="block text-[11px] text-[var(--s3-muted)]">{item.kind==="viral"?"Viral Content":item.kind==="moment"?"Trending News":"Viral Phenomenon"} · {sourceDate.format(new Date(item.publishedAt))}</span></span>
          <ChevronDown className="size-4 shrink-0 text-[var(--s3-muted)] transition-transform group-open:rotate-180"/>
        </summary>
        <div className="space-y-3 border-t border-[var(--s3-border)] p-3">
          <div className="s3-nested space-y-2 p-3"><h3 className="text-[14px] font-semibold">Apa trennya?</h3><p className="text-[13px] leading-relaxed">{item.context}</p><div className="border-t border-[var(--s3-border)] pt-2"><h3 className="text-[14px] font-semibold">Kenapa lagi ramai?</h3><p className="mt-1 text-[13px] leading-relaxed">{item.signal}</p></div></div><div className="s3-nested space-y-2 p-3"><h3 className="text-[14px] font-semibold">Referensi tren</h3>{item.evidence?.map((e,i)=><div key={e.url} className="space-y-1"><a href={e.url} target="_blank" rel="noopener noreferrer" className="s3-focus inline-flex items-center gap-1 text-[13px] font-medium text-[var(--s3-action-text)]">Referensi {i+1} · {new URL(e.url).hostname.replace(/^www\\./,"")} <ExternalLink className="size-3.5"/></a><p className="text-[12px] text-[var(--s3-muted)]">{sourceDate.format(new Date(e.publishedAt))} · {e.detail}</p></div>)}</div>
          {idea?<><div className="s3-nested space-y-2 p-3"><h3 className="flex items-center gap-2 text-[14px] font-semibold"><Lightbulb className="size-4 text-[var(--s3-action-text)]"/>Adaptasi Mr.BOB</h3><p className="text-[13px]">{idea.idea}</p><div className="border-t border-[var(--s3-border)] pt-2"><p className="text-[11px] text-[var(--s3-muted)]">Hook</p><p className="text-[13px] font-medium">{idea.hook}</p></div></div><div className="s3-nested space-y-1 p-3 text-[13px]"><p className="font-semibold">Arahan produksi</p><p>{idea.editing}</p><p className="text-[12px] text-[var(--s3-muted)]">{idea.format} · {idea.pic}</p></div></>:<p className="text-[12px] text-[var(--s3-muted)]">Belum ada adaptasi AI untuk kandidat ini. Periksa sumber dan cari referensi video asli sebelum produksi.</p>}
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[12px] text-[var(--s3-muted)]">Review referensi sebelum produksi</span><Button type="button" variant="secondary" size="sm" onClick={()=>setSaved(old=>bookmarked?old.filter(id=>id!==item.id):[...old,item.id])}><Bookmark className={"size-4 "+(bookmarked?"fill-current":"")}/>{bookmarked?"Disimpan":"Simpan kandidat"}</Button></div>
        </div>
      </details>;
    })}
    <div className="s3-surface flex flex-wrap gap-x-4 gap-y-2 p-3 text-[12px]"><span className="text-[var(--s3-muted)]">Cek sumber langsung</span><a href="https://trends.google.com/trending?geo=ID" target="_blank" rel="noopener noreferrer" className="text-[var(--s3-action-text)]">Google Trends</a><a href="https://ads.tiktok.com/business/creativecenter/inspiration/popular/pc/en" target="_blank" rel="noopener noreferrer" className="text-[var(--s3-action-text)]">TikTok Creative Center</a><a href="https://www.instagram.com/reels/" target="_blank" rel="noopener noreferrer" className="text-[var(--s3-action-text)]">Instagram Reels</a></div>
    <details className="px-1 text-[11px] text-[var(--s3-muted)]"><summary className="cursor-pointer">Cakupan & batasan</summary><p className="mt-2">Worker OpenAI GPT-5.4 mini + Web Search, satu percobaan per hari WIB, maksimal lima panggilan tool dalam satu respons. Scheduler Mac harus dipasang dan Mac aktif pukul 07.00–07.59 WIB. Minimal dua referensi berbeda dalam tiga tanggal kalender WIB terakhir, dengan URL yang muncul dalam hasil pencarian. Klasifikasi tren, isi bukti, tanggal, dan keamanan brand masih berdasarkan penilaian AI; cek sumber asli. Tidak ada akses langsung feed Reels/TikTok. Hasil kosong diperbolehkan. Hasil disimpan lokal; bookmark hanya selama halaman terbuka. Muat hasil tidak menggunakan saldo API. Verifikasi sumber sebelum produksi.</p></details>
  </div>;
}
