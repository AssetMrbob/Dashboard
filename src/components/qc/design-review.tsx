"use client";
import {useEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,Maximize,ZoomIn,ZoomOut,FileText} from "lucide-react";
import {Button} from "@/components/ui/button";
import {QC_KATEGORI,type QcAnnotation,type QcRound} from "@/lib/qc";
import {designBundleId,type DesignAsset} from "@/lib/qc-design-assets";
import {DesignThumbnail,useDesignBundle,useDesignRead} from "./design-upload";
type Props={round:QcRound;rounds:QcRound[];annotations:QcAnnotation[];editable:boolean;authorName:string;onChange:(a:QcAnnotation[])=>void;selectedId:string|null;onSelect:(a:QcAnnotation|null)=>void};
export function QcDesignReview({round,rounds,annotations,editable,authorName,onChange,selectedId,onSelect}:Props){
 const bundle=useDesignBundle(designBundleId(round.file_url));
 const [chosen,setChosen]=useState<string|null>(null),[compare,setCompare]=useState(false),[checked,setChecked]=useState<string[]>([]);
 const previousRound=rounds[rounds.findIndex(r=>r.id===round.id)-1];
 const previousBundle=useDesignBundle(designBundleId(previousRound?.file_url));
 const selected=annotations.find(a=>a.id===selectedId);
 const current=bundle.assets.find(a=>a.assetId===selected?.assetId)||bundle.assets.find(a=>a.assetId===chosen)||bundle.assets[0];
 const [history,setHistory]=useState<DesignAsset[]>([]);
 const [historical,setHistorical]=useState<string|null>(null);
 useEffect(()=>{if(!current)return;const ctrl=new AbortController();const ids=[...new Set(rounds.map(r=>designBundleId(r.file_url)).filter((id):id is string=>!!id))];
 Promise.all(ids.map(async id=>{try{const r=await fetch("/api/qc/design-assets?bundle="+id,{signal:ctrl.signal});return r.ok?(await r.json()).assets as DesignAsset[]:[];}catch{return [] as DesignAsset[];}})).then(lists=>{if(!ctrl.signal.aborted)setHistory([...new Map(lists.flat().filter(a=>a.assetId===current.assetId).map(a=>[a.versionId,a])).values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)));});
 return()=>ctrl.abort();},[current?.assetId,rounds,current]);
 const displayed=selected?.versionId===current?.versionId&&selected?current:history.find(a=>a.versionId===historical&&a.assetId===current?.assetId)??current;
 const previous=history.filter(a=>a.assetId===current?.assetId&&a.created_at<(displayed?.created_at??"")).at(-1);
 const historyAnnotations=rounds.flatMap(r=>r.annotations??[]);
 const shownAnn=displayed?.versionId===current?.versionId?annotations:historyAnnotations;
 if(bundle.loading)return <p className="m-auto text-white">Memuat desain…</p>;
 if(bundle.error||!current||!displayed)return <div className="m-auto text-center text-white"><p>{bundle.error||"Aset tidak tersedia."}</p><Button onClick={bundle.retry}>Coba lagi</Button></div>;
 const index=bundle.assets.findIndex(a=>a.assetId===current.assetId);
 function choose(a:DesignAsset|undefined){if(!a)return;setChosen(a.assetId);setHistorical(null);setCompare(false);onSelect(null);}
 return <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto bg-[var(--s3-card)] p-3 pt-14 text-[var(--s3-text)]">
 <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold">{bundle.assets.length} file · 1 karya QC</span><div className="flex gap-1"><Button variant="secondary" size="sm" disabled={index<=0} onClick={()=>choose(bundle.assets[index-1])} aria-label="Desain sebelumnya"><ChevronLeft className="size-4"/></Button><Button variant="secondary" size="sm" disabled={index>=bundle.assets.length-1} onClick={()=>choose(bundle.assets[index+1])} aria-label="Desain berikutnya"><ChevronRight className="size-4"/></Button></div></div>
 <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">{bundle.assets.map((a,i)=>{const count=annotations.filter(n=>n.versionId===a.versionId&&n.assetId===a.assetId).length;return <button key={a.assetId} type="button" onClick={()=>choose(a)} aria-pressed={a.assetId===current.assetId} className={"s3-focus w-20 shrink-0 rounded-lg border p-1 text-left "+(a.assetId===current.assetId?"border-[var(--s3-action)] bg-[var(--s3-soft)]":"border-[var(--s3-border)]")}><DesignThumbnail asset={a}/><span className="block truncate text-[10px]">{i+1}. {a.name}</span><span className="text-[10px] text-[var(--s3-muted)]">{count?count+" catatan":round.decision==="acc"?"ACC karya":checked.includes(a.versionId)?"Diperiksa (sesi)":previousBundle.assets.some(p=>p.assetId===a.assetId&&p.versionId!==a.versionId)?"Versi baru":round.decision?"Tanpa catatan":"Belum diperiksa"}</span></button>;})}</div>
 <div className="flex flex-wrap items-center gap-2"><strong className="max-w-full truncate text-xs">{displayed.name}</strong><label className="text-xs">Versi <select className="rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-1" value={displayed.versionId} onChange={e=>{setHistorical(e.target.value);setCompare(false);onSelect(null);}}>{!history.some(a=>a.versionId===current.versionId)&&<option value={current.versionId}>Versi putaran ini</option>}{history.filter(a=>a.assetId===current.assetId).map((a,i)=><option key={a.versionId} value={a.versionId}>V{i+1} · {new Date(a.created_at).toLocaleDateString("id-ID")}</option>)}</select></label>{previous&&<Button variant="secondary" size="sm" onClick={()=>setCompare(v=>!v)}>{compare?"Tutup perbandingan":"Before / After"}</Button>}{editable&&<Button variant="secondary" size="sm" aria-pressed={checked.includes(current.versionId)} onClick={()=>setChecked(v=>v.includes(current.versionId)?v.filter(x=>x!==current.versionId):[...v,current.versionId])}>{checked.includes(current.versionId)?"Sudah diperiksa":"Tandai diperiksa"}</Button>}</div>
 <div className={compare&&previous?"grid min-h-0 flex-1 gap-2 lg:grid-cols-2":"flex min-h-0 flex-1 flex-col"}>
 {compare&&previous&&<AssetCanvas key={previous.versionId} asset={previous} annotations={historyAnnotations} editable={false} authorName={authorName} onChange={()=>{}} selectedId={null} onSelect={()=>{}}/>}
 <AssetCanvas key={displayed.versionId} asset={displayed} annotations={shownAnn} editable={editable&&displayed.versionId===current.versionId&&!compare} authorName={authorName} onChange={onChange} selectedId={selectedId} onSelect={onSelect}/>
 </div></div>;
}
function AssetCanvas({asset,annotations,editable,authorName,onChange,selectedId,onSelect}:{asset:DesignAsset;annotations:QcAnnotation[];editable:boolean;authorName:string;onChange:(a:QcAnnotation[])=>void;selectedId:string|null;onSelect:(a:QcAnnotation|null)=>void}){
 const read=useDesignRead(asset.available?asset.versionId:null);
 const frame=useRef<HTMLDivElement>(null),viewport=useRef<HTMLDivElement>(null);
 const [zoom,setZoom]=useState(1),[natural,setNatural]=useState({w:0,h:0}),[bounds,setBounds]=useState({w:0,h:0});
 const [pin,setPin]=useState<{x:number;y:number}|null>(null),[text,setText]=useState(""),[category,setCategory]=useState(QC_KATEGORI.desain[0]),[page,setPage]=useState(1),[failure,setFailure]=useState(false);
 useEffect(()=>{const el=viewport.current;if(!el)return;const ro=new ResizeObserver(()=>setBounds({w:el.clientWidth-12,h:el.clientHeight-12}));ro.observe(el);return()=>ro.disconnect();},[]);
 const scale=natural.w&&natural.h&&bounds.w>0&&bounds.h>0?Math.min(bounds.w/natural.w,bounds.h/natural.h,1)*zoom:0;
 const notes=annotations.filter(n=>n.assetId===asset.assetId&&n.versionId===asset.versionId&&(asset.mime!=="application/pdf"||n.page===page));
 function add(){if(!editable||!text.trim()||annotations.length>=100||(!pin&&asset.mime!=="application/pdf"))return;
 const a:QcAnnotation={id:crypto.randomUUID(),tool:"comment",x:pin?.x??-1,y:pin?.y??-1,text:text.trim(),color:"#2563eb",author:authorName,createdAt:new Date().toISOString(),resolved:false,assetId:asset.assetId,versionId:asset.versionId,category,...(asset.mime==="application/pdf"?{page}:{})};
 onChange([...annotations,a]);onSelect(a);setPin(null);setText("");
 }
 return <section ref={frame} className="flex min-h-[340px] min-w-0 flex-1 flex-col gap-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-2">
 <div className="flex flex-wrap gap-1"><Button variant="secondary" size="sm" onClick={()=>setZoom(z=>Math.max(1,z-.25))} disabled={zoom===1||asset.mime==="application/pdf"} aria-label="Perkecil"><ZoomOut className="size-4"/></Button><Button variant="secondary" size="sm" onClick={()=>setZoom(z=>Math.min(3,z+.25))} disabled={zoom===3||asset.mime==="application/pdf"} aria-label="Perbesar"><ZoomIn className="size-4"/></Button><Button variant="secondary" size="sm" onClick={()=>setZoom(1)}>Fit</Button><Button variant="secondary" size="sm" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen?.();else void frame.current?.requestFullscreen?.().catch(()=>{});}}><Maximize className="size-4"/></Button>{read.url&&<a href={read.url} target="_blank" rel="noreferrer" className="self-center text-xs text-[var(--s3-action-text)]">Buka file</a>}</div>
 <div ref={viewport} className="relative flex min-h-[240px] flex-1 items-start justify-start overflow-auto rounded-lg bg-[var(--s3-nested)] p-1.5">
 {!asset.available||read.error||failure?<div className="m-auto text-center text-xs"><FileText className="mx-auto size-6"/><p>File tidak tersedia.</p>{asset.available&&<Button size="sm" onClick={()=>{setFailure(false);read.retry();}}>Muat ulang</Button>}</div>:!read.url?<p className="m-auto text-xs">Memuat file…</p>:asset.mime==="application/pdf"?<iframe title={asset.name} src={read.url+"#page="+page} referrerPolicy="no-referrer" className="min-h-[300px] w-full flex-1 self-stretch"/>:<div className="relative m-auto shrink-0" style={scale?{width:natural.w*scale,height:natural.h*scale}:{maxWidth:"100%"}}>
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={read.url} alt={asset.name} referrerPolicy="no-referrer" onLoad={e=>setNatural({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})} onError={()=>setFailure(true)} className="block h-auto max-w-full select-none" style={scale?{width:"100%",height:"100%"}:{}}/>
 {editable&&<button type="button" aria-label="Tambahkan titik revisi pada desain" className="absolute inset-0 cursor-crosshair" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();setPin({x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))});}}/>}
 {notes.filter(n=>n.x>=0&&n.y>=0).map((n,i)=><button key={n.id} type="button" aria-label={n.text??"Titik revisi"} onClick={()=>onSelect(n)} className={"absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-blue-600 text-[10px] font-bold text-white "+(selectedId===n.id?"ring-2 ring-[var(--s3-action)]":"")} style={{left:n.x+"%",top:n.y+"%"}}>{i+1}</button>)}
 {pin&&<span className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-500" style={{left:pin.x+"%",top:pin.y+"%"}}/>}
 </div>}</div>
 {asset.mime==="application/pdf"&&<label className="flex items-center gap-2 text-xs">Halaman catatan <input type="number" min={1} max={999} value={page} onChange={e=>setPage(Math.max(1,Math.min(999,Number(e.target.value)||1)))} className="w-16 rounded border border-[var(--s3-border)] bg-[var(--s3-card)] p-1"/><span className="text-[var(--s3-muted)]">Catatan halaman, bukan marker PDF.</span></label>}
 {editable&&<div className="space-y-1"><p className="text-[11px] text-[var(--s3-muted)]">{asset.mime==="application/pdf"?"Pilih halaman untuk memberi catatan.":pin?"Isi catatan titik terpilih.":"Klik titik pada gambar untuk menandai revisi."}</p><div className="flex flex-wrap gap-1"><select aria-label="Kategori revisi" value={category} onChange={e=>setCategory(e.target.value)} className="rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-xs">{QC_KATEGORI.desain.map(k=><option key={k}>{k}</option>)}</select><input aria-label="Catatan revisi" value={text} maxLength={500} onChange={e=>setText(e.target.value)} className="min-w-[120px] flex-1 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-xs" placeholder="Tulis catatan…"/><Button size="sm" disabled={!text.trim()||(!pin&&asset.mime!=="application/pdf")||annotations.length>=100} onClick={add}>Tambah</Button></div></div>}
 </section>;
}
