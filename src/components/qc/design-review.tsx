"use client";
import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from "react";
import {ChevronLeft,ChevronRight,Maximize,ZoomIn,ZoomOut,FileText,MousePointer2,MessageSquare,Square,Undo2,X} from "lucide-react";
import {Button} from "@/components/ui/button";
import {QC_KATEGORI,type QcAnnotation,type QcRound} from "@/lib/qc";
import {designBundleId,type DesignAsset} from "@/lib/qc-design-assets";
import {useDesignBundle,useDesignRead} from "./design-upload";
type Props={round:QcRound;rounds:QcRound[];annotations:QcAnnotation[];editable:boolean;authorName:string;onChange:(a:QcAnnotation[])=>void;selectedId:string|null;onSelect:(a:QcAnnotation|null)=>void};
export function QcDesignReview({round,rounds,annotations,editable,authorName,onChange,selectedId,onSelect}:Props){
 const bundle=useDesignBundle(designBundleId(round.file_url));
 const [chosen,setChosen]=useState<string|null>(null),[compare,setCompare]=useState(false),[checked,setChecked]=useState<string[]>([]);
 const selected=annotations.find(a=>a.id===selectedId);
 const current=bundle.assets.find(a=>a.assetId===selected?.assetId)||bundle.assets.find(a=>a.assetId===chosen)||bundle.assets[0];
 const [history,setHistory]=useState<DesignAsset[]>([]);
 const [historical,setHistorical]=useState<string|null>(null);
 useEffect(()=>{if(!current)return;const ctrl=new AbortController();const ids=[...new Set(rounds.map(r=>designBundleId(r.file_url)).filter((id):id is string=>!!id))];
 Promise.all(ids.map(async id=>{try{const r=await fetch("/api/qc/design-assets?bundle="+id,{signal:ctrl.signal});return r.ok?(await r.json()).assets as DesignAsset[]:[];}catch{return [] as DesignAsset[];}})).then(lists=>{if(!ctrl.signal.aborted)setHistory([...new Map(lists.flat().filter(a=>a.assetId===current.assetId).map(a=>[a.versionId,a])).values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)));});
 return()=>ctrl.abort();},[current?.assetId,rounds,current]);
 const displayed=selected?.versionId===current?.versionId&&selected?current:history.find(a=>a.versionId===(selected?.versionId??historical)&&a.assetId===current?.assetId)??current;
 const previous=history.filter(a=>a.assetId===current?.assetId&&a.created_at<(displayed?.created_at??"")).at(-1);
 const historyAnnotations=rounds.flatMap(r=>r.annotations??[]);
 const shownAnn=displayed?.versionId===current?.versionId?annotations:historyAnnotations;
 if(bundle.loading)return <p className="m-auto text-white">Memuat desain…</p>;
 if(bundle.error||!current||!displayed)return <div className="m-auto text-center text-white"><p>{bundle.error||"Aset tidak tersedia."}</p><Button onClick={bundle.retry}>Coba lagi</Button></div>;
 const index=bundle.assets.findIndex(a=>a.assetId===current.assetId);
 function choose(a:DesignAsset|undefined){if(!a)return;setChosen(a.assetId);setHistorical(null);setCompare(false);onSelect(null);}
 return <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto bg-[var(--s3-card)] p-3 pt-14 text-[var(--s3-text)]">
 <div className="flex shrink-0 flex-wrap items-center gap-2"><span className="s3-tnum rounded-lg bg-[var(--s3-nested)] px-2 py-1 text-xs font-semibold">{index+1} / {bundle.assets.length}</span><strong title={displayed.name} className="max-w-[min(100%,320px)] truncate text-xs">{displayed.name}</strong><span className="text-xs text-[var(--s3-muted)]">{annotations.filter(n=>n.assetId===current.assetId&&n.versionId===displayed.versionId).length} catatan</span><label className="text-xs">Versi <select className="rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-1" value={displayed.versionId} onChange={e=>{setHistorical(e.target.value);setCompare(false);onSelect(null);}}>{!history.some(a=>a.versionId===current.versionId)&&<option value={current.versionId}>Versi putaran ini</option>}{history.filter(a=>a.assetId===current.assetId).map((a,i)=><option key={a.versionId} value={a.versionId}>V{i+1} · {new Date(a.created_at).toLocaleDateString("id-ID")}</option>)}</select></label>{previous&&<Button variant="secondary" size="sm" onClick={()=>setCompare(v=>!v)}>{compare?"Tutup perbandingan":"Before / After"}</Button>}{editable&&<Button variant="secondary" size="sm" aria-pressed={checked.includes(current.versionId)} onClick={()=>setChecked(v=>v.includes(current.versionId)?v.filter(x=>x!==current.versionId):[...v,current.versionId])}>{checked.includes(current.versionId)?"Sudah diperiksa":"Tandai diperiksa"}</Button>}</div>
 <div className="flex min-h-0 flex-1 items-stretch gap-1 sm:gap-2">
 {bundle.assets.length>1&&<div className="flex shrink-0 items-center"><Button variant="secondary" size="icon" className="size-10 rounded-full" type="button" disabled={index<=0} onClick={()=>choose(bundle.assets[index-1])} aria-label="Desain sebelumnya" title="Desain sebelumnya"><ChevronLeft className="size-5"/></Button></div>}
 <div className={compare&&previous?"grid min-h-0 min-w-0 flex-1 gap-2 lg:grid-cols-2":"flex min-h-0 min-w-0 flex-1 flex-col"}>
 {compare&&previous&&<AssetCanvas key={previous.versionId} asset={previous} annotations={historyAnnotations} editable={false} authorName={authorName} onChange={()=>{}} selectedId={null} onSelect={()=>{}}/>}
 <AssetCanvas key={displayed.versionId} asset={displayed} annotations={shownAnn} editable={editable&&displayed.versionId===current.versionId&&!compare} authorName={authorName} onChange={onChange} selectedId={selectedId} onSelect={onSelect}/>
 </div>
 {bundle.assets.length>1&&<div className="flex shrink-0 items-center"><Button variant="secondary" size="icon" className="size-10 rounded-full" type="button" disabled={index>=bundle.assets.length-1} onClick={()=>choose(bundle.assets[index+1])} aria-label="Desain berikutnya" title="Desain berikutnya"><ChevronRight className="size-5"/></Button></div>}
 </div></div>;
}
type Point={x:number;y:number};
type DraftShape=Point&{width?:number;height?:number};
type Tool="pointer"|"comment"|"rect";
const COLORS=["#2563eb","#e53935","#f59e0b","#16a34a","#ffffff"];
function point(e:ReactPointerEvent<HTMLButtonElement>):Point{
 const r=e.currentTarget.getBoundingClientRect();
 return {x:Math.max(0,Math.min(100,(e.clientX-r.left)/Math.max(1,r.width)*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/Math.max(1,r.height)*100))};
}
function rectangle(a:Point,b:Point):DraftShape{
 return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)};
}
function AssetCanvas({asset,annotations,editable,authorName,onChange,selectedId,onSelect}:{asset:DesignAsset;annotations:QcAnnotation[];editable:boolean;authorName:string;onChange:(a:QcAnnotation[])=>void;selectedId:string|null;onSelect:(a:QcAnnotation|null)=>void}){
 const read=useDesignRead(asset.available?asset.versionId:null);
 const frame=useRef<HTMLDivElement>(null),viewport=useRef<HTMLDivElement>(null);
 const drag=useRef<{start:Point;pointerId:number}|null>(null);
 const [zoom,setZoom]=useState(1),[natural,setNatural]=useState({w:0,h:0}),[bounds,setBounds]=useState({w:0,h:0});
 const [tool,setTool]=useState<Tool>("comment"),[color,setColor]=useState(COLORS[0]);
 const [shape,setShape]=useState<DraftShape|null>(null),[drawing,setDrawing]=useState(false),[text,setText]=useState(""),[category,setCategory]=useState(QC_KATEGORI.desain[0]),[page,setPage]=useState(1),[failure,setFailure]=useState(false);
 const pdf=asset.mime==="application/pdf";
 const canAnnotate=editable&&asset.available&&!!read.url&&!failure&&!read.error;
 useEffect(()=>{const el=viewport.current;if(!el)return;const update=()=>setBounds({w:Math.max(0,el.clientWidth-12),h:Math.max(0,el.clientHeight-12)});update();const ro=new ResizeObserver(update);ro.observe(el);return()=>ro.disconnect();},[]);
 // Fit to the available canvas in BOTH dimensions, including small originals. Never crop.
 const scale=natural.w&&natural.h&&bounds.w>0&&bounds.h>0?Math.min(bounds.w/natural.w,bounds.h/natural.h)*zoom:0;
 const notes=annotations.filter(n=>n.assetId===asset.assetId&&n.versionId===asset.versionId&&(!pdf||n.page===page));
 function switchTool(next:Tool){setTool(next);setShape(null);setDrawing(false);drag.current=null;}
 function add(){
  if(!canAnnotate||!text.trim()||annotations.length>=100||drawing||(!shape&&!pdf))return;
  const a:QcAnnotation={id:crypto.randomUUID(),tool:!pdf&&shape?.width!==undefined?"rect":"comment",x:pdf?-1:shape!.x,y:pdf?-1:shape!.y,...(!pdf&&shape?.width!==undefined?{width:shape.width,height:shape.height}:{}),text:text.trim(),color,author:authorName,createdAt:new Date().toISOString(),resolved:false,assetId:asset.assetId,versionId:asset.versionId,category,...(pdf?{page}:{})};
  onChange([...annotations,a]);onSelect(a);setShape(null);setText("");
 }
 function undo(){
  const last=notes.at(-1);if(!canAnnotate||!last)return;
  onChange(annotations.filter(a=>a.id!==last.id));if(selectedId===last.id)onSelect(null);
 }
 function pointerDown(e:ReactPointerEvent<HTMLButtonElement>){
  if(!canAnnotate||tool==="pointer"||e.button!==0)return;
  e.preventDefault();const p=point(e);onSelect(null);
  if(tool==="comment"){setShape(p);return;}
  drag.current={start:p,pointerId:e.pointerId};setDrawing(true);setShape(rectangle(p,p));
  e.currentTarget.setPointerCapture(e.pointerId);
 }
 function pointerMove(e:ReactPointerEvent<HTMLButtonElement>){
  if(drag.current?.pointerId===e.pointerId)setShape(rectangle(drag.current.start,point(e)));
 }
 function pointerUp(e:ReactPointerEvent<HTMLButtonElement>){
  if(drag.current?.pointerId!==e.pointerId)return;
  const r=rectangle(drag.current.start,point(e));drag.current=null;setDrawing(false);
  setShape((r.width??0)>=0.5&&(r.height??0)>=0.5?r:null);
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 }
 return <section ref={frame} className="flex min-h-[340px] min-w-0 flex-1 flex-col gap-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 lg:min-h-0">
 <div className="flex shrink-0 flex-wrap items-center gap-1">
  {canAnnotate&&!pdf&&<>
   <Button type="button" variant={tool==="pointer"?"primary":"secondary"} size="sm" aria-pressed={tool==="pointer"} onClick={()=>switchTool("pointer")} title="Kursor"><MousePointer2 className="size-4"/>Kursor</Button>
   <Button type="button" variant={tool==="comment"?"primary":"secondary"} size="sm" aria-pressed={tool==="comment"} onClick={()=>switchTool("comment")} title="Titik komentar"><MessageSquare className="size-4"/>Komentar</Button>
   <Button type="button" variant={tool==="rect"?"primary":"secondary"} size="sm" aria-pressed={tool==="rect"} onClick={()=>switchTool("rect")} title="Tandai area dengan kotak"><Square className="size-4"/>Kotak</Button>
   <div className="flex items-center gap-1 px-1" aria-label="Warna anotasi">{COLORS.map(c=><button key={c} type="button" title={"Warna "+c} aria-label={"Warna anotasi "+c} aria-pressed={color===c} onClick={()=>setColor(c)} className={"s3-focus size-5 rounded-full border border-[var(--s3-border)] "+(color===c?"ring-2 ring-[var(--s3-action)] ring-offset-1":"")} style={{backgroundColor:c}}/>)}</div>
  </>}
  {canAnnotate&&<Button type="button" variant="secondary" size="sm" disabled={!notes.length} onClick={undo} aria-label="Batalkan anotasi terakhir pada file ini" title="Undo"><Undo2 className="size-4"/></Button>}
  <span className="flex-1"/>
  <Button type="button" variant="secondary" size="sm" onClick={()=>setZoom(z=>Math.max(1,z-.25))} disabled={zoom===1||pdf} aria-label="Perkecil"><ZoomOut className="size-4"/></Button>
  <Button type="button" variant="secondary" size="sm" onClick={()=>setZoom(z=>Math.min(3,z+.25))} disabled={zoom===3||pdf} aria-label="Perbesar"><ZoomIn className="size-4"/></Button>
  <Button type="button" variant="secondary" size="sm" disabled={pdf} onClick={()=>setZoom(1)}>Fit</Button>
  <Button type="button" variant="secondary" size="sm" aria-label="Layar penuh" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen?.();else void frame.current?.requestFullscreen?.().catch(()=>{});}}><Maximize className="size-4"/></Button>
  {read.url&&<a href={read.url} target="_blank" rel="noreferrer" className="self-center px-1 text-xs text-[var(--s3-action-text)]">Buka file</a>}
 </div>
 <div ref={viewport} className="relative flex min-h-[240px] min-w-0 flex-1 items-start justify-start overflow-auto rounded-lg bg-[var(--s3-nested)] p-1.5 lg:min-h-0">
 {!asset.available||read.error||failure?<div className="m-auto text-center text-xs"><FileText className="mx-auto size-6"/><p>File tidak tersedia.</p>{asset.available&&<Button type="button" size="sm" onClick={()=>{setFailure(false);read.retry();}}>Muat ulang</Button>}</div>:!read.url?<p className="m-auto text-xs">Memuat file…</p>:pdf?<iframe title={asset.name} src={read.url+"#page="+page} referrerPolicy="no-referrer" className="min-h-[240px] w-full flex-1 self-stretch lg:min-h-0"/>:<div className="relative m-auto shrink-0" style={scale?{width:natural.w*scale,height:natural.h*scale}:{maxWidth:"100%"}}>
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={read.url} alt={asset.name} referrerPolicy="no-referrer" onLoad={e=>setNatural({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})} onError={()=>setFailure(true)} className="block h-auto max-w-full select-none" draggable={false} style={scale?{width:"100%",height:"100%"}:{}}/>
 {canAnnotate&&tool!=="pointer"&&<button type="button" aria-label={tool==="rect"?"Tarik kotak pada desain":"Tambahkan titik revisi pada desain"} className="absolute inset-0 touch-none cursor-crosshair" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={()=>{drag.current=null;setDrawing(false);setShape(null);}} onClick={e=>{if(e.detail===0&&tool==="comment"){setShape({x:50,y:50});onSelect(null);}}}/>}
 {notes.filter(n=>n.x>=0&&n.y>=0).map(n=><div key={n.id}>
 {n.tool==="rect"&&n.width!==undefined&&n.height!==undefined&&<span className="pointer-events-none absolute rounded-sm border-2" style={{left:n.x+"%",top:n.y+"%",width:n.width+"%",height:n.height+"%",borderColor:n.color,backgroundColor:n.color+"16"}}/>}
 <button type="button" aria-label={n.text??"Titik revisi"} title={n.text} onClick={()=>onSelect(n)} className={"absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow-sm "+(selectedId===n.id?"ring-2 ring-[var(--s3-action)]":"")} style={{left:n.x+"%",top:n.y+"%",backgroundColor:n.color,color:n.color.toLowerCase()==="#ffffff"?"#111827":"#ffffff"}}>{annotations.findIndex(a=>a.id===n.id)+1}</button></div>)}
 {shape&&(shape.width!==undefined?<span className="pointer-events-none absolute rounded-sm border-2 border-dashed" style={{left:shape.x+"%",top:shape.y+"%",width:shape.width+"%",height:shape.height+"%",borderColor:color,backgroundColor:color+"22"}}/>:<span className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{left:shape.x+"%",top:shape.y+"%",backgroundColor:color}}/>)}
 </div>}</div>
 {pdf&&<label className="flex shrink-0 items-center gap-2 text-xs">Halaman catatan <input type="number" min={1} max={999} value={page} onChange={e=>setPage(Math.max(1,Math.min(999,Number(e.target.value)||1)))} className="w-16 rounded border border-[var(--s3-border)] bg-[var(--s3-card)] p-1"/><span className="text-[var(--s3-muted)]">Catatan halaman, bukan marker PDF.</span></label>}
 {canAnnotate&&<div className="shrink-0 space-y-1"><p className="text-[11px] text-[var(--s3-muted)]">{pdf?"Pilih halaman untuk memberi catatan.":shape&&!drawing?"Isi catatan area atau titik terpilih.":tool==="rect"?"Tarik kotak pada bagian desain yang perlu direvisi.":tool==="comment"?"Klik bagian desain untuk menambahkan komentar.":"Pilih Komentar atau Kotak untuk memberi anotasi."}</p><div className="flex flex-wrap gap-1"><select aria-label="Kategori revisi" value={category} onChange={e=>setCategory(e.target.value)} className="rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-xs">{QC_KATEGORI.desain.map(k=><option key={k}>{k}</option>)}</select><input aria-label="Catatan revisi" value={text} maxLength={500} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();add();}}} className="min-w-[120px] flex-1 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-xs" placeholder="Tulis catatan…"/>{shape&&<Button type="button" variant="ghost" size="sm" aria-label="Batal titik atau kotak" onClick={()=>{setShape(null);setDrawing(false);drag.current=null;}}><X className="size-4"/></Button>}<Button type="button" size="sm" disabled={!text.trim()||(!shape&&!pdf)||drawing||annotations.length>=100} onClick={add}>Tambah</Button></div></div>}
 </section>;
}
