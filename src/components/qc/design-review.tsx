"use client";
import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from "react";
import {ChevronLeft,ChevronRight,Maximize,ZoomIn,ZoomOut,FileText,MousePointer,MessageSquarePlus,Square,Undo2,X,ArrowUp,Trash2} from "lucide-react";
import {Button} from "@/components/ui/button";
import {type QcAnnotation,type QcRound} from "@/lib/qc";
import clsx from "clsx";
import {designBundleId,type DesignAsset} from "@/lib/qc-design-assets";
import {useDesignBundle,useDesignRead} from "./design-upload";
type Props={round:QcRound;rounds:QcRound[];annotations:QcAnnotation[];editable:boolean;authorName:string;onChange:(a:QcAnnotation[])=>void;selectedId:string|null;onSelect:(a:QcAnnotation|null)=>void;reference?:QcAnnotation|null};
export function QcDesignReview({round,rounds,annotations,editable,authorName,onChange,selectedId,onSelect,reference=null}:Props){
 const bundle=useDesignBundle(designBundleId(round.file_url));
 const [chosen,setChosen]=useState<string|null>(null),[compare,setCompare]=useState(false),[checked,setChecked]=useState<string[]>([]);
 const selected=annotations.find(a=>a.id===selectedId);
 const current=bundle.assets.find(a=>a.assetId===(reference??selected)?.assetId)||bundle.assets.find(a=>a.assetId===chosen)||bundle.assets[0];
 const [history,setHistory]=useState<DesignAsset[]>([]);
 const [historical,setHistorical]=useState<string|null>(null);
 useEffect(()=>{if(!current)return;const ctrl=new AbortController();const ids=[...new Set(rounds.map(r=>designBundleId(r.file_url)).filter((id):id is string=>!!id))];
 Promise.all(ids.map(async id=>{try{const r=await fetch("/api/qc/design-assets?bundle="+id,{signal:ctrl.signal});return r.ok?(await r.json()).assets as DesignAsset[]:[];}catch{return [] as DesignAsset[];}})).then(lists=>{if(!ctrl.signal.aborted)setHistory([...new Map(lists.flat().filter(a=>a.assetId===current.assetId).map(a=>[a.versionId,a])).values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)));});
 return()=>ctrl.abort();},[current?.assetId,rounds,current]);
 // Catatan putaran lalu dicek pada versi terbaru, bukan versi yang dikomentari.
 const displayed=reference?current:selected?.versionId===current?.versionId&&selected?current:history.find(a=>a.versionId===(selected?.versionId??historical)&&a.assetId===current?.assetId)??current;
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
 <AssetCanvas key={displayed.versionId} asset={displayed} annotations={shownAnn} editable={editable&&displayed.versionId===current.versionId&&!compare} authorName={authorName} onChange={onChange} selectedId={selectedId} onSelect={onSelect} reference={reference?.assetId===displayed.assetId?reference:null}/>
 </div>
 {bundle.assets.length>1&&<div className="flex shrink-0 items-center"><Button variant="secondary" size="icon" className="size-10 rounded-full" type="button" disabled={index>=bundle.assets.length-1} onClick={()=>choose(bundle.assets[index+1])} aria-label="Desain berikutnya" title="Desain berikutnya"><ChevronRight className="size-5"/></Button></div>}
 </div></div>;
}
type Point={x:number;y:number};
type DraftShape=Point&{width?:number;height?:number};
type Tool="pointer"|"comment"|"rect";
const COLORS=[{c:"#2563eb",name:"Biru"},{c:"#e11d48",name:"Merah"},{c:"#eab308",name:"Kuning"},{c:"#10b981",name:"Hijau"}];
function point(e:ReactPointerEvent<HTMLButtonElement>):Point{
 const r=e.currentTarget.getBoundingClientRect();
 return {x:Math.max(0,Math.min(100,(e.clientX-r.left)/Math.max(1,r.width)*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/Math.max(1,r.height)*100))};
}
function rectangle(a:Point,b:Point):DraftShape{
 return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)};
}
function AssetCanvas({asset,annotations,editable,authorName,onChange,selectedId,onSelect,reference=null}:{asset:DesignAsset;annotations:QcAnnotation[];editable:boolean;authorName:string;onChange:(a:QcAnnotation[])=>void;selectedId:string|null;onSelect:(a:QcAnnotation|null)=>void;reference?:QcAnnotation|null}){
 const read=useDesignRead(asset.available?asset.versionId:null);
 const frame=useRef<HTMLDivElement>(null),viewport=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null);
 const anchor=useRef<{fx:number;fy:number;cx:number;cy:number}|null>(null),pinch=useRef<{dist:number;zoom:number}|null>(null),pan=useRef<{x:number;y:number;left:number;top:number;pointerId:number}|null>(null);
 const draftInput=useRef<HTMLInputElement>(null),bottomRef=useRef<HTMLInputElement>(null);
 const drag=useRef<{start:Point;pointerId:number}|null>(null);
 const [zoom,setZoom]=useState(1),[natural,setNatural]=useState({w:0,h:0}),[bounds,setBounds]=useState({w:0,h:0});
 const [tool,setTool]=useState<Tool>("pointer"),[color,setColor]=useState(COLORS[0].c);
 const [shape,setShape]=useState<DraftShape|null>(null),[drawing,setDrawing]=useState(false),[text,setText]=useState(""),[bottomInput,setBottomInput]=useState(""),[undoStack,setUndoStack]=useState<QcAnnotation[][]>([]),[page,setPage]=useState(1),[failure,setFailure]=useState(false);
 const pdf=asset.mime==="application/pdf";
 // Memilih catatan PDF membuka halaman yang dikomentari.
 const jumpTo=reference??annotations.find(a=>a.id===selectedId)??null;
 const [jumpedId,setJumpedId]=useState<string|null>(null);
 if((jumpTo?.id??null)!==jumpedId){setJumpedId(jumpTo?.id??null);if(jumpTo?.page)setPage(jumpTo.page);}
 const canAnnotate=editable&&asset.available&&!!read.url&&!failure&&!read.error;
 useEffect(()=>{const el=viewport.current;if(!el)return;const update=()=>setBounds({w:Math.max(0,el.clientWidth-12),h:Math.max(0,el.clientHeight-12)});update();const ro=new ResizeObserver(update);ro.observe(el);return()=>ro.disconnect();},[]);
 // Fit to the available canvas in BOTH dimensions, including small originals. Never crop.
 const fit=natural.w&&natural.h&&bounds.w>0&&bounds.h>0?Math.min(bounds.w/natural.w,bounds.h/natural.h):0;
 // Batas perbesar: minimal 4x ukuran Fit, dan untuk desain besar sampai 8x piksel aslinya (detail terkecil tetap bisa dicek).
 const maxZoom=fit?Math.min(64,Math.max(4,8/fit)):4,z=Math.min(zoom,maxZoom);
 const scale=fit*z;
 // Zoom ke titik tertentu (kursor, tengah dua jari, atau tengah layar) supaya bagian yang dilihat tidak lari.
 function zoomAt(next:(z:number)=>number,cx?:number,cy?:number){
  const el=viewport.current,st=stage.current;
  if(el&&st){const r=st.getBoundingClientRect(),v=el.getBoundingClientRect(),x=cx??v.left+v.width/2,y=cy??v.top+v.height/2;anchor.current={fx:r.width?(x-r.left)/r.width:.5,fy:r.height?(y-r.top)/r.height:.5,cx:x,cy:y};}
  setZoom(old=>{const n=Math.min(maxZoom,Math.max(1,next(Math.min(old,maxZoom))));return n<1.01?1:n;});
 }
 useLayoutEffect(()=>{const a=anchor.current,el=viewport.current,st=stage.current;if(!a||!el||!st)return;anchor.current=null;const r=st.getBoundingClientRect();el.scrollLeft+=r.left+a.fx*r.width-a.cx;el.scrollTop+=r.top+a.fy*r.height-a.cy;},[zoom]);
 // Ctrl/Cmd + scroll dan cubit trackpad (laptop), cubit dua jari (HP).
 useEffect(()=>{
  const el=viewport.current;if(!el||pdf)return;
  const onWheel=(e:WheelEvent)=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoomAt(v=>v*Math.exp(-e.deltaY*.01),e.clientX,e.clientY);};
  const gap=(t:TouchList)=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  const onTouchStart=(e:TouchEvent)=>{if(e.touches.length===2)pinch.current={dist:gap(e.touches)||1,zoom:z};};
  const onTouchMove=(e:TouchEvent)=>{const p=pinch.current;if(e.touches.length!==2||!p)return;e.preventDefault();const t=e.touches;zoomAt(()=>p.zoom*gap(t)/p.dist,(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2);};
  const onTouchEnd=(e:TouchEvent)=>{if(e.touches.length<2)pinch.current=null;};
  el.addEventListener("wheel",onWheel,{passive:false});el.addEventListener("touchstart",onTouchStart,{passive:true});el.addEventListener("touchmove",onTouchMove,{passive:false});el.addEventListener("touchend",onTouchEnd);el.addEventListener("touchcancel",onTouchEnd);
  return()=>{el.removeEventListener("wheel",onWheel);el.removeEventListener("touchstart",onTouchStart);el.removeEventListener("touchmove",onTouchMove);el.removeEventListener("touchend",onTouchEnd);el.removeEventListener("touchcancel",onTouchEnd);};
 });
 // Saat diperbesar, desain bisa digeser dengan klik-tahan mouse (mode pointer).
 function panDown(e:ReactPointerEvent<HTMLDivElement>){
  const el=viewport.current;if(!el||pdf||e.pointerType!=="mouse"||e.button!==0||tool!=="pointer"||z<=1||(e.target as HTMLElement).closest("button,input,a,select"))return;
  pan.current={x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop,pointerId:e.pointerId};el.setPointerCapture(e.pointerId);e.preventDefault();
 }
 function panMove(e:ReactPointerEvent<HTMLDivElement>){const g=pan.current,el=viewport.current;if(!g||!el||g.pointerId!==e.pointerId)return;el.scrollLeft=g.left-(e.clientX-g.x);el.scrollTop=g.top-(e.clientY-g.y);}
 function panUp(e:ReactPointerEvent<HTMLDivElement>){if(pan.current?.pointerId!==e.pointerId)return;pan.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}
 const notes=annotations.filter(n=>n.assetId===asset.assetId&&n.versionId===asset.versionId&&(!pdf||n.page===page));
 function switchTool(next:Tool){setTool(next);setShape(null);setText("");setDrawing(false);drag.current=null;}
 // Langsung siap ketik. Di layar sentuh tidak, karena keyboard akan menutup desain.
 function pickTool(next:Tool){switchTool(next);if(next==="comment"&&window.matchMedia("(pointer: fine)").matches)bottomRef.current?.focus();}
 function remember(){setUndoStack(h=>[...h,annotations.filter(n=>n.assetId===asset.assetId&&n.versionId===asset.versionId)]);}
 function add(general=false){
  const value=(general?bottomInput:text).trim();
  if(!canAnnotate||!value||annotations.length>=100||drawing||(!general&&!shape))return;
  const mark=general?null:shape;
  const a:QcAnnotation={id:crypto.randomUUID(),tool:mark?.width!==undefined?"rect":"comment",x:mark?.x??-1,y:mark?.y??-1,...(mark?.width!==undefined?{width:mark.width,height:mark.height}:{}),text:value.slice(0,500),color,author:authorName,createdAt:new Date().toISOString(),resolved:false,assetId:asset.assetId,versionId:asset.versionId,...(pdf?{page}:{})};
  remember();onChange([...annotations,a]);onSelect(a);setShape(null);setText("");if(general)setBottomInput("");setTool("pointer");
 }
 function undo(){
  const previous=undoStack.at(-1);if(!canAnnotate||!previous)return;
  const other=annotations.filter(a=>a.assetId!==asset.assetId||a.versionId!==asset.versionId);
  onChange([...other,...previous]);setUndoStack(h=>h.slice(0,-1));onSelect(null);
 }
 function clear(){
  if(!canAnnotate||!notes.length)return;
  remember();onChange(annotations.filter(a=>a.assetId!==asset.assetId||a.versionId!==asset.versionId||(pdf&&a.page!==page)));onSelect(null);
 }
 function pointerDown(e:ReactPointerEvent<HTMLButtonElement>){
  if(!canAnnotate||tool==="pointer"||e.button!==0||!e.isPrimary||shape&&!drawing)return;
  e.preventDefault();const p=point(e);setText("");onSelect(null);
  if(tool==="comment"){setShape(p);setText(bottomInput);setBottomInput("");return;}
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
  <span className="flex-1"/>
  <Button type="button" variant="secondary" size="sm" onClick={()=>zoomAt(v=>v/1.5)} disabled={z<=1||pdf} aria-label="Perkecil"><ZoomOut className="size-4"/></Button>
  {!pdf&&<span className="s3-tnum min-w-11 text-center text-xs tabular-nums text-[var(--s3-muted)]" aria-live="polite">{fit?Math.round(scale*100):100}%</span>}
  <Button type="button" variant="secondary" size="sm" onClick={()=>zoomAt(v=>v*1.5)} disabled={z>=maxZoom-.001||pdf} aria-label="Perbesar"><ZoomIn className="size-4"/></Button>
  <Button type="button" variant="secondary" size="sm" disabled={pdf||z<=1} onClick={()=>zoomAt(()=>1)}>Fit</Button>
  <Button type="button" variant="secondary" size="sm" aria-label="Layar penuh" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen?.();else void frame.current?.requestFullscreen?.().catch(()=>{});}}><Maximize className="size-4"/></Button>
  {read.url&&<a href={read.url} target="_blank" rel="noreferrer" className="self-center px-1 text-xs text-[var(--s3-action-text)]">Buka file</a>}
 </div>
 <div ref={viewport} onPointerDown={panDown} onPointerMove={panMove} onPointerUp={panUp} onPointerCancel={panUp} style={pdf?undefined:{touchAction:"pan-x pan-y"}} className={clsx("relative flex min-h-[240px] min-w-0 flex-1 items-start justify-start overflow-auto rounded-lg bg-[var(--s3-nested)] p-1.5 lg:min-h-0",!pdf&&tool==="pointer"&&z>1&&"cursor-grab active:cursor-grabbing")}>
 {!asset.available||read.error||failure?<div className="m-auto text-center text-xs"><FileText className="mx-auto size-6"/><p>{asset.available?"File tidak tersedia.":"File sudah dihapus otomatis setelah ACC final atau masa simpannya habis."}</p>{asset.available&&<Button type="button" size="sm" onClick={()=>{setFailure(false);read.retry();}}>Muat ulang</Button>}</div>:!read.url?<p className="m-auto text-xs">Memuat file…</p>:pdf?<iframe title={asset.name} src={read.url+"#page="+page} referrerPolicy="no-referrer" className="min-h-[240px] w-full flex-1 self-stretch lg:min-h-0"/>:<div ref={stage} title={tool==="pointer"?"Klik dua kali untuk perbesar":undefined} onDoubleClick={e=>{if(tool!=="pointer"||(e.target as HTMLElement).closest("button,input"))return;zoomAt(v=>v>=maxZoom-.001?1:v*2.5,e.clientX,e.clientY);}} className="relative m-auto shrink-0" onMouseDown={e=>{if(tool!=="pointer"&&!(e.target as HTMLElement).closest("input"))e.preventDefault();}} onClick={e=>{if(shape&&!drawing&&!(e.target as HTMLElement).closest("input"))draftInput.current?.focus();}} style={scale?{width:natural.w*scale,height:natural.h*scale}:{maxWidth:"100%"}}>
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={read.url} alt={asset.name} referrerPolicy="no-referrer" onLoad={e=>setNatural({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})} onError={()=>setFailure(true)} className="block h-auto max-w-full select-none" draggable={false} style={scale?{width:"100%",height:"100%"}:{}}/>
 {canAnnotate&&tool!=="pointer"&&<button type="button" aria-label={tool==="rect"?"Tarik kotak pada desain":"Tambahkan titik revisi pada desain"} className="absolute inset-0 touch-none cursor-crosshair" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={()=>{drag.current=null;setDrawing(false);setShape(null);}} onClick={e=>{if(e.detail===0&&tool==="comment"){setShape({x:50,y:50});onSelect(null);}}}/>}
 {notes.filter(n=>n.x>=0&&n.y>=0).map(n=><div key={n.id}>
 {n.tool==="rect"&&n.width!==undefined&&n.height!==undefined&&<span className="pointer-events-none absolute rounded-sm border-2" style={{left:n.x+"%",top:n.y+"%",width:n.width+"%",height:n.height+"%",borderColor:n.color,backgroundColor:n.color+"16"}}/>}
 <button type="button" aria-label={n.text??"Titik revisi"} title={n.text} onClick={()=>onSelect(n)} className={"absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow-sm "+(selectedId===n.id?"ring-2 ring-[var(--s3-action)]":"")} style={{left:n.x+"%",top:n.y+"%",backgroundColor:n.color,color:n.color.toLowerCase()==="#ffffff"?"#111827":"#ffffff"}}>{annotations.findIndex(a=>a.id===n.id)+1}</button></div>)}
 {reference&&reference.x>=0&&reference.y>=0&&<span data-testid="qc-reference-mark" className={clsx("pointer-events-none absolute border-2 border-dashed border-amber-500 bg-amber-400/10",reference.width!==undefined?"rounded-sm":"size-8 -translate-x-1/2 -translate-y-1/2 rounded-full")} style={{left:reference.x+"%",top:reference.y+"%",...(reference.width!==undefined?{width:reference.width+"%",height:reference.height+"%"}:{})}}/>}
 {shape&&(shape.width!==undefined?<span className="pointer-events-none absolute rounded-sm border-2 border-dashed" style={{left:shape.x+"%",top:shape.y+"%",width:shape.width+"%",height:shape.height+"%",borderColor:color,backgroundColor:color+"22"}}/>:<span className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{left:shape.x+"%",top:shape.y+"%",backgroundColor:color}}/>)}
 {canAnnotate&&shape&&!drawing&&<div className="absolute z-40" style={{left:shape.x+"%",top:shape.y+"%"}}>
   <div className="absolute -translate-x-1/2 -translate-y-1/2 size-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-2xl border-2 border-white">{annotations.length+1}</div>
   <div className={clsx("absolute flex items-center gap-1.5 bg-[#16181d]/95 backdrop-blur-md border border-white/20 shadow-2xl rounded-full p-1 pl-3 max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:bottom-auto max-sm:translate-x-0 max-sm:translate-y-0",shape.x>50?"-translate-x-full -left-4":"left-5",shape.y<12?"top-4":shape.y>88?"bottom-4":"-translate-y-1/2")}>
    <input ref={draftInput} autoFocus type="text" aria-label="Catatan pada desain" placeholder="Tulis catatan revisi..." maxLength={500} value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();add();}else if(e.key==="Escape"){e.preventDefault();switchTool("pointer");}}} className="max-sm:min-w-0 max-sm:flex-1 w-32 sm:w-48 lg:w-64 bg-transparent border-0 text-white text-xs sm:text-sm placeholder-gray-400 focus:outline-none px-1"/>
    <button type="button" title="Kirim catatan revisi" aria-label="Kirim catatan revisi" onClick={()=>add()} disabled={!text.trim()||annotations.length>=100} className="size-7 rounded-full flex items-center justify-center bg-blue-600 text-white disabled:bg-white/10 disabled:text-gray-400"><ArrowUp className="size-4 stroke-[2.5]"/></button>
    <button type="button" title="Batal" aria-label="Batal" onClick={()=>switchTool("pointer")} className="size-7 rounded-full hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center"><X className="size-3.5"/></button>
   </div>
 </div>}

 </div>}</div>
 {reference&&<p role="status" className="shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs"><strong>Cek revisi{reference.page?` · Hal. ${reference.page}`:""}</strong> {reference.text}</p>}
 {pdf&&<label className="flex shrink-0 items-center gap-2 text-xs">Halaman catatan <input type="number" min={1} max={999} value={page} onChange={e=>setPage(Math.max(1,Math.min(999,Number(e.target.value)||1)))} className="w-16 rounded border border-[var(--s3-border)] bg-[var(--s3-card)] p-1"/><span className="text-[var(--s3-muted)]">Catatan halaman, bukan marker PDF.</span></label>}
 {canAnnotate&&<div className="shrink-0 w-full bg-[#12141a] border-t border-white/10 p-2.5 px-4 z-30 flex flex-col xl:flex-row items-center justify-between gap-3">
  <div className="flex flex-wrap items-center gap-1.5 bg-[#1a1d24] border border-white/10 rounded-full px-2 py-1 shadow-md">
   {!pdf&&([["pointer","Kursor",MousePointer],["comment","Beri Komentar",MessageSquarePlus],["rect","Kotak",Square]] as const).map(([id,label,Icon])=><button key={id} type="button" onClick={()=>pickTool(id)} aria-pressed={tool===id} title={label} className={clsx("h-7 px-3 rounded-full flex items-center gap-1.5 font-bold text-xs transition-colors cursor-pointer",tool===id?"bg-blue-600 text-white shadow-sm":"text-gray-300 hover:text-white hover:bg-white/10")}><Icon className="size-3.5"/><span>{label}</span></button>)}
   {!pdf&&<div className="h-4 w-px bg-white/15 mx-1"/>}
   <div className="flex items-center gap-1">{COLORS.map(({c,name})=><button key={c} type="button" title={"Warna "+name} aria-label={"Warna "+name} aria-pressed={color===c} onClick={()=>setColor(c)} className={clsx("size-4 rounded-full transition-transform cursor-pointer",color===c?"scale-125 ring-2 ring-white shadow":"opacity-70 hover:opacity-100")} style={{backgroundColor:c}}/>)}</div>
   <div className="h-4 w-px bg-white/15 mx-1"/>
   <button type="button" onClick={undo} disabled={!undoStack.length} title="Undo koreksi terakhir" aria-label="Undo" className="size-7 rounded-full flex items-center justify-center text-gray-300 hover:text-white hover:bg-white/10 disabled:text-gray-600"><Undo2 className="size-3.5"/></button>
   {notes.length>0&&<button type="button" onClick={clear} title="Hapus koreksi file ini" aria-label="Hapus koreksi file ini" className="size-7 rounded-full flex items-center justify-center text-gray-400 hover:text-rose-400 hover:bg-white/10"><Trash2 className="size-3.5"/></button>}
  </div>
  <div className="flex-1 max-w-xl w-full bg-[#1a1d24] border border-white/10 rounded-full p-1 pl-2.5 pr-1.5 shadow-md flex items-center gap-2">
   <input ref={bottomRef} type="text" value={bottomInput} maxLength={500} aria-label="Catatan revisi umum" onChange={e=>setBottomInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();add(true);}else if(e.key==="Escape"){e.preventDefault();switchTool("pointer");e.currentTarget.blur();}}} placeholder={pdf?"Ketik catatan revisi halaman...":"Ketik catatan revisi umum..."} className="min-w-0 flex-1 bg-transparent border-0 text-white placeholder-gray-400 text-xs sm:text-sm focus:outline-none px-2"/>
   <button type="button" onClick={()=>add(true)} disabled={!bottomInput.trim()||annotations.length>=100} title="Kirim catatan revisi" aria-label="Kirim catatan revisi umum" className="size-7 rounded-full flex items-center justify-center bg-blue-600 text-white disabled:bg-white/10 disabled:text-gray-400"><ArrowUp className="size-4 stroke-[2.5]"/></button>
  </div>
 </div>}
 </section>;
}
