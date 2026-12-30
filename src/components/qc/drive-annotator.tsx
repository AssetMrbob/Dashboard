"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MousePointer,
  MessageSquarePlus,
  Square,
  Trash2,
  Undo2,
  X,
  RotateCcw,
} from "lucide-react";
import {
  driveThumbnailUrl,
  embedAtSecond,
  extractDriveId,
  formatSeconds,
  isCanvaEmbed,
  canvaSlideUrl,
  slideBerevisi,
  isDirectVideoUrl,
  parseWaktu,
  type QcAnnotation,
  type QcType,
} from "@/lib/qc";
import { DRIVE_API_KEY, driveApiMediaUrl } from "@/lib/qc-drive-api";
import { videoKeyFromUrl } from "@/lib/qc-video-key";
import { annotationVisible, capturePlaybackSecond, annotationTimestamp, validAnnotationSecond } from "@/lib/qc-annotation-visibility";
import { prefetchLocalVideo, prepareLocalVideo, type LocalVideo } from "@/lib/qc-local-video";
import { qcSeekTarget, qcVideoShortcut } from "@/lib/qc-video-shortcut";

type DraftPin = {
  x: number;
  y: number;
  width?: number;
  height?: number;
  timestamp?: number;
};

const clamp = (n: number) => Math.min(100, Math.max(0, n));
const PRIMARY_COLOR = "#2563eb"; // blue-600

export function DriveAnnotator({
  embedUrl,
  canvaRatio = null,
  fileUrl,
  type,
  annotations,
  editable,
  onChange,
  authorName,
  activeAnnotationId,
  selectionVersion=0,
  onSelectAnnotation,
  reference=null,
}: {
  embedUrl: string | null;
  /** Lebar dibagi tinggi desain Canva, supaya letak titik sama di layar mana pun. */
  canvaRatio?: number | null;
  fileUrl: string;
  type: QcType;
  annotations: QcAnnotation[];
  editable: boolean;
  onChange: (next: QcAnnotation[]) => void;
  authorName: string;
  activeAnnotationId?: string | null;
  selectionVersion?:number;
  onSelectAnnotation?: (ann: QcAnnotation | null) => void;
  /** Catatan putaran sebelumnya yang sedang dicek pada karya versi ini. */
  reference?: QcAnnotation | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Mode: "play" (Kursor tonton) vs "pin" (Beri Komentar) vs "rect" (Kotak)
  const [activeMode, setActiveMode] = useState<"play" | "pin" | "rect">("play");
  const [activeColor, setActiveColor] = useState(PRIMARY_COLOR);

  // Timestamp tracking
  const [currentTime, setCurrentTime] = useState(0);
  const [manualTimeInput, setManualTimeInput] = useState("00:00");
  const [isEditingTime, setIsEditingTime] = useState(false);
  const pendingSeek=useRef<number|null>(null);
  // Gangguan sesaat dari Google Drive tidak langsung melempar ke Mode Drive:
  // pemutar Auto-Sync dicoba ulang dulu (maks. 2x) dan lanjut di detik terakhir.
  const [srcNonce,setSrcNonce]=useState(0);
  const nativeFailures=useRef(0);
  const dragTimestamp=useRef<number|null>(null);
  const [captureError,setCaptureError]=useState("");
  const [bottomTimestamp,setBottomTimestamp]=useState<number|null>(null);
  const [bottomManualTime,setBottomManualTime]=useState("");
  const [nativeReady,setNativeReady]=useState(false);
  const [nativeSeeking,setNativeSeeking]=useState(false);
  const [nativePlaying,setNativePlaying]=useState(false);

  // Draft pin / popover state (Image 3)
  const [draftPin, setDraftPin] = useState<DraftPin | null>(null);
  const [draftText, setDraftText] = useState("");
  const [draftTimeInput, setDraftTimeInput] = useState("");
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  // Bottom prompt input state (Image 2)
  const [bottomInput, setBottomInput] = useState("");
  const draftInputRef = useRef<HTMLInputElement>(null);
  const bottomInputRef = useRef<HTMLInputElement>(null);

  // History for undo
  const [history, setHistory] = useState<QcAnnotation[][]>([]);

  const isVideo = type === "video";
  // Canva: isi iframe tidak bisa dibaca, jadi slide dipindah dari sini dan setiap revisi menyimpan nomor slidenya.
  const isCanva = !isVideo && isCanvaEmbed(embedUrl);
  const [slide, setSlide] = useState(1);
  const canvaFrame = useRef<HTMLIFrameElement>(null);
  const frameSlide = useRef(1);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    if (!isCanva || !embedUrl || frameSlide.current === slide) return;
    frameSlide.current = slide;
    // replace: pindah slide tidak menambah riwayat, jadi tombol Kembali browser tetap wajar.
    canvaFrame.current?.contentWindow?.location.replace(canvaSlideUrl(embedUrl, slide));
  }, [isCanva, embedUrl, slide]);
  const driveId = extractDriveId(fileUrl);
  const directVideo = isDirectVideoUrl(fileUrl);
  // Utama: browser memutar langsung dari Google Drive API (Range didukung,
  // tanpa halaman peringatan virus, tanpa lewat server/kuota Vercel).
  // Cadangan: proxy /api/qc/stream-video.
  // Paling utama: video yang diunggah ke Cloudflare R2 (link `qcv` di link karya).
  // Urutan cadangan bila gagal: Drive API → proxy server → pratinjau Drive.
  const r2Key=videoKeyFromUrl(fileUrl);
  const [r2Url,setR2Url]=useState<string|null>(null);
  const [r2State,setR2State]=useState<"loading"|"ready"|"failed">(r2Key&&isVideo?"loading":"failed");
  // Salinan di perangkat (ala YouTube): bagian yang sudah termuat tidak diunduh ulang.
  const [localVideo,setLocalVideo]=useState<LocalVideo|null>(null);
  useEffect(()=>{
    if(!r2Key||!isVideo)return;
    let gone=false;
    const local=prepareLocalVideo(fileUrl);
    fetch(`/api/qc/video-url?url=${encodeURIComponent(fileUrl)}`,{cache:"no-store"})
      .then(r=>r.ok?r.json():Promise.reject(new Error("r2")))
      .then(async(j:{url?:string})=>{const saved=j.url?await local:null;if(gone)return;if(j.url){setLocalVideo(saved);setR2Url(j.url);setR2State("ready");}else setR2State("failed");})
      .catch(()=>{if(!gone)setR2State("failed");});
    return()=>{gone=true;};
  },[fileUrl,r2Key,isVideo]);
  const usingR2=Boolean(r2Url&&r2State==="ready");
  useEffect(()=>{
    if(!localVideo)return;
    return prefetchLocalVideo(localVideo,()=>{const v=videoRef.current;return v&&v.duration>0?v.currentTime/v.duration:0;});
  },[localVideo]);
  const r2Pending=Boolean(r2Key&&isVideo&&r2State==="loading");
  const [driveApiFailed,setDriveApiFailed]=useState(false);
  const usingDriveApi=Boolean(driveId&&!directVideo&&DRIVE_API_KEY&&!driveApiFailed);
  const videoSrc = usingR2
    ? localVideo?.src??r2Url
    : directVideo
    ? fileUrl
    : driveId
    ? usingDriveApi
      ? driveApiMediaUrl(driveId,DRIVE_API_KEY!)
      : `/api/qc/stream-video?url=${encodeURIComponent(fileUrl)}${srcNonce?`&r=${srcNonce}`:""}`
    : null;
  const [useIframeMode, setUseIframeMode] = useState(false);
  const nativeVideo=Boolean(isVideo&&videoSrc&&!useIframeMode);
  // Kotak & pin dihitung terhadap area gambar video sebenarnya (object-contain), bukan seluruh
  // wadah, supaya posisinya tetap pas saat ukuran panel berubah antara menandai dan melihat.
  const [contentRect,setContentRect]=useState<{left:number;top:number;width:number;height:number}|null>(null);
  useLayoutEffect(()=>{
    const box=containerRef.current;
    if(box&&isCanva){
      const fitCanva=()=>{
        const r=box.getBoundingClientRect(),ratio=canvaRatio??(r.height?r.width/r.height:1);
        const width=Math.min(r.width,r.height*ratio),height=width/ratio;
        setBoxSize({w:r.width,h:r.height});
        setContentRect({left:(r.width-width)/2,top:(r.height-height)/2,width,height});
      };
      fitCanva();
      const ro=new ResizeObserver(fitCanva);
      ro.observe(box);
      return()=>ro.disconnect();
    }
    if(!box||!nativeVideo){setContentRect(null);return;}
    const measure=()=>{
      const v=videoRef.current;
      if(!v||!v.videoWidth||!v.videoHeight){setContentRect(null);return;}
      // Elemen <video> bisa lebih kecil dari wadah (ukuran asli video) atau memenuhi wadah dengan
      // letterbox; ukur elemen sebenarnya, lalu hitung area gambar di dalamnya (object-contain).
      const br=box.getBoundingClientRect(),er=v.getBoundingClientRect();
      if(!er.width||!er.height){setContentRect(null);return;}
      const k=Math.min(er.width/v.videoWidth,er.height/v.videoHeight);
      const width=v.videoWidth*k,height=v.videoHeight*k;
      setContentRect({left:er.left-br.left+(er.width-width)/2,top:er.top-br.top+(er.height-height)/2,width,height});
    };
    measure();
    const ro=new ResizeObserver(measure);
    ro.observe(box);
    const v=videoRef.current;
    if(v)ro.observe(v);
    v?.addEventListener("loadedmetadata",measure);
    return()=>{ro.disconnect();v?.removeEventListener("loadedmetadata",measure);};
  },[nativeVideo,nativeReady,videoSrc,isCanva,canvaRatio]);
  const embeddedVideo=Boolean(isVideo&&!nativeVideo&&embedUrl);

  // The native video is authoritative. A frame loop catches second boundaries
  // between timeupdate events, including changes in playback speed.
  useEffect(()=>{
    if(!nativeVideo||!nativePlaying)return;
    let frame=0;
    const tick=()=>{
      const v=videoRef.current;
      if(!v||v.paused||v.ended)return;
      if(!v.seeking){
        const second=Math.floor(v.currentTime);
        setCurrentTime(second);
        if(!isEditingTime)setManualTimeInput(formatSeconds(second));
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[nativeVideo,nativePlaying,isEditingTime]);

  const readNativeTime=useCallback((v:HTMLVideoElement)=>{
    const second=capturePlaybackSecond(v);
    if(second===null)return;
    setCurrentTime(second);
    if(!isEditingTime)setManualTimeInput(formatSeconds(second));
  },[isEditingTime]);

  const captureNow=()=>{
    const v=videoRef.current;
    if(!nativeVideo||!v)return null;
    const second=capturePlaybackSecond(v);
    if(second===null){setCaptureError("Video belum siap atau sedang berpindah detik. Coba lagi setelah frame tampil.");return null;}
    v.pause();
    readNativeTime(v);setCaptureError("");
    return second;
  };
  const seekTo=useCallback((seconds:number)=>{
    if(!validAnnotationSecond(seconds))return;
    const video=videoRef.current;
    // Pemutar belum siap (mis. link R2 masih dimuat): lompat begitu metadata video masuk.
    if(!nativeVideo||!video){pendingSeek.current=seconds;return;}
    if(!Number.isFinite(video.duration)||video.readyState===0){pendingSeek.current=seconds;return;}
    pendingSeek.current=null;
    video.pause();
    const next=Math.min(seconds,video.duration);
    if(Math.abs(video.currentTime-next)>0.001){setNativeSeeking(true);video.currentTime=next;}
    else readNativeTime(video);
  },[nativeVideo,readNativeTime]);
  const adjustTime=(delta:number)=>{
    const v=videoRef.current;
    if(nativeVideo&&v)seekTo(Math.max(0,v.currentTime+delta));
  };
  // Spasi = putar/jeda, panah = mundur/maju 5 detik (video yang sedang jalan tetap jalan).
  const drafting=Boolean(draftPin);
  useEffect(()=>{
    if(!nativeVideo)return;
    const shortcutFor=(e:KeyboardEvent)=>{
      const action=qcVideoShortcut(e);
      if(!action||e.isComposing||drafting)return null;
      const target=e.target instanceof HTMLElement?e.target:null;
      // Kolom komentar bawah yang masih kosong tidak menahan pintasan; kolom lain tetap untuk mengetik.
      const emptyBottom=target===bottomInputRef.current&&!bottomInputRef.current?.value;
      if(!emptyBottom&&target?.closest("input,textarea,select,[contenteditable='true'],[role='menu'],[role='listbox'],[role='combobox']"))return null;
      // Pop-up lain (riwayat, foto, konfirmasi) memakai keyboard-nya sendiri.
      const dialog=target?.closest("[role='dialog'],[role='alertdialog']");
      if(dialog&&!dialog.contains(containerRef.current))return null;
      return action;
    };
    const onKeyDown=(e:KeyboardEvent)=>{
      const action=shortcutFor(e);
      const v=videoRef.current;
      if(!action||!v)return;
      // Mencegah Spasi menekan tombol yang sedang fokus (mis. "Kembali") dan kontrol bawaan ikut bereaksi.
      e.preventDefault();e.stopPropagation();
      if(action==="toggle"){
        if(e.repeat)return;
        if(v.paused||v.ended)void v.play().catch(()=>{});else v.pause();
        return;
      }
      if(v.readyState===0||!Number.isFinite(v.duration))return;
      v.currentTime=qcSeekTarget(v.currentTime,v.duration,action);
    };
    // Firefox menekan tombol saat Spasi dilepas.
    const onKeyUp=(e:KeyboardEvent)=>{if(shortcutFor(e)==="toggle")e.preventDefault();};
    document.addEventListener("keydown",onKeyDown,true);
    document.addEventListener("keyup",onKeyUp,true);
    return()=>{document.removeEventListener("keydown",onKeyDown,true);document.removeEventListener("keyup",onKeyUp,true);};
  },[nativeVideo,drafting]);
  // Only an explicit sidebar selection seeks, including a second click on the same card.
  const selectedTimestamp=(reference??annotations.find(a=>a.id===activeAnnotationId))?.timestamp;
  const selectedSlide=(reference??annotations.find(a=>a.id===activeAnnotationId))?.page;
  const selectedId=reference?.id??activeAnnotationId;
  const selection=useRef({id:selectedId,version:selectionVersion});
  useEffect(()=>{
    const prev=selection.current;
    selection.current={id:selectedId,version:selectionVersion};
    if(prev.id===selectedId&&prev.version===selectionVersion)return;
    if(validAnnotationSecond(selectedTimestamp))seekTo(selectedTimestamp);
    if(isCanva&&selectedSlide){setDraftPin(null);setSlide(selectedSlide);}
  },[selectedId,selectionVersion,selectedTimestamp,seekTo,isCanva,selectedSlide]);

  // Tombol "Beri Komentar" langsung siap ketik. Di layar sentuh tidak, karena keyboard akan menutup video.
  const startComment=()=>{
    setActiveMode("pin");
    setBottomTimestamp(null);setBottomManualTime("");
    if(window.matchMedia("(pointer: fine)").matches)bottomInputRef.current?.focus();
  };

  const getCoordinates = (e: React.PointerEvent) => {
    if (!containerRef.current) return { x: 50, y: 50 };
    const box = containerRef.current.getBoundingClientRect();
    const rect = contentRect
      ? { left: box.left + contentRect.left, top: box.top + contentRect.top, width: contentRect.width, height: contentRect.height }
      : box;
    const x = clamp(((e.clientX - rect.left) / rect.width) * 100);
    const y = clamp(((e.clientY - rect.top) / rect.height) * 100);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!editable || activeMode === "play" || draftPin) return;

    // Never drop pin if clicking interactive elements
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("input") || target.closest("textarea") || target.closest("a") || target.closest(".qc-interactive")) {
      return;
    }

    const pos = getCoordinates(e);

    // Freeze real media time at pointer-down, not when the comment is sent.
    const captured=isVideo&&nativeVideo?captureNow():null;
    if(isVideo&&nativeVideo&&captured===null)return;
    if(isVideo&&!nativeVideo&&!embeddedVideo){setCaptureError("Buka video terlebih dahulu sebelum menambahkan box.");return;}
    setCaptureError("");

    if (activeMode === "rect") {
      dragTimestamp.current=captured;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragStart(pos);
      setDragRect(null);
    } else if (activeMode === "pin") {
      // Pin tool: drop pin immediately and open inline popover (Image 3)
      setDraftPin({
        x: pos.x,
        y: pos.y,
        timestamp: captured??undefined,
      });
      // Teks yang sudah diketik di kolom bawah ikut pindah ke titik yang baru ditandai.
      setDraftText(bottomInput);setBottomInput("");setBottomTimestamp(null);
      setDraftTimeInput(captured===null?"":formatSeconds(captured));
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStart || activeMode !== "rect") return;
    const pos = getCoordinates(e);
    setDragRect({
      x: Math.min(dragStart.x, pos.x),
      y: Math.min(dragStart.y, pos.y),
      width: Math.abs(pos.x - dragStart.x),
      height: Math.abs(pos.y - dragStart.y),
    });
  };

  const handlePointerUp = () => {
    if (activeMode === "rect" && dragStart && dragRect) {
      if (dragRect.width > 2 && dragRect.height > 2) {
        setDraftPin({
          x: dragRect.x,
          y: dragRect.y,
          width: dragRect.width,
          height: dragRect.height,
          timestamp: dragTimestamp.current??undefined,
        });
        setDraftText("");
        setDraftTimeInput(dragTimestamp.current===null?"":formatSeconds(dragTimestamp.current));
      }
      dragTimestamp.current=null;
      setDragStart(null);
      setDragRect(null);
    }
  };

  // Submit the inline popover comment
  const submitDraftPin = () => {
    if (!draftPin || !draftText.trim()) return;

    const finalTimestamp=isVideo?(nativeVideo?draftPin.timestamp:parseWaktu(draftTimeInput)):undefined;
    if(isVideo&&!validAnnotationSecond(finalTimestamp)){setCaptureError("Isi detik video yang benar (mm:ss).");return;}
    setCaptureError("");

    const newAnnotation: QcAnnotation = {
      id: crypto.randomUUID(),
      tool: draftPin.width ? "rect" : "comment",
      x: draftPin.x,
      y: draftPin.y,
      width: draftPin.width,
      height: draftPin.height,
      text: draftText.trim().slice(0, 500),
      color: activeColor,
      timestamp: finalTimestamp??undefined,
      timestampFormatted: validAnnotationSecond(finalTimestamp)?formatSeconds(finalTimestamp):undefined,
      ...(isCanva ? { page: slide } : {}),
      author: authorName,
      createdAt: new Date().toISOString(),
      resolved: false,
    };

    setHistory((prev) => [...prev, annotations]);
    onChange([...annotations, newAnnotation]);
    setDraftPin(null);
    setDraftText("");
    // Otomatis ganti lagi ke mode kursor (play)
    setActiveMode("play");
  };

  // Submit from bottom input bar - FOOTAGE REVISION (NO PIN ON SCREEN)
  const submitBottomInput = () => {
    if (!bottomInput.trim()) return;
    const ts=isVideo?(nativeVideo?(bottomTimestamp??captureNow()):parseWaktu(bottomManualTime)):undefined;
    if(isVideo&&!validAnnotationSecond(ts)){setCaptureError("Isi detik video yang benar (mm:ss).");return;}
    setCaptureError("");
    const newAnnotation: QcAnnotation = {
      id: crypto.randomUUID(),
      tool: "comment",
      x: -1, // Negative coordinate: footage comment, NO dot on screen!
      y: -1,
      text: bottomInput.trim().slice(0, 500),
      color: activeColor,
      timestamp: ts??undefined,
      timestampFormatted: validAnnotationSecond(ts)?formatSeconds(ts):undefined,
      ...(isCanva ? { page: slide } : {}),
      author: authorName,
      createdAt: new Date().toISOString(),
      resolved: false,
    };

    setHistory((prev) => [...prev, annotations]);
    onChange([...annotations, newAnnotation]);
    setBottomInput("");setBottomTimestamp(null);setBottomManualTime("");
    setActiveMode("play");
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    onChange(previous);
  };

  const handleClear = () => {
    if (annotations.length === 0) return;
    setHistory((prev) => [...prev, annotations]);
    onChange([]);
  };

  const handleCommitManualTime = () => {
    const s = parseWaktu(manualTimeInput);
    if (s !== null) {
      seekTo(s);
    } else {
      setManualTimeInput(formatSeconds(Math.floor(currentTime)));
    }
    setIsEditingTime(false);
  };

  const currentFormattedTime = formatSeconds(Math.floor(currentTime));
  const imageSrc = type === "desain" ? driveThumbnailUrl(fileUrl) : null;

  // Only a real playback clock can display saved video marks. Sidebar
  // selection controls seek/highlight, never visibility. Untimed legacy marks
  // and iframe marks remain accessible in the revision list.
  const playbackSecond=nativeVideo&&nativeReady&&!nativeSeeking?currentTime:null;
  const onSlide=(a:QcAnnotation)=>!isCanva||!a.page||a.page===slide;
  // Titik Canva lama (tanpa nomor slide) dihitung dari seluruh wadah; sesuaikan ke area desain.
  const place=(a:QcAnnotation):QcAnnotation=>!isCanva||a.page||!contentRect||!boxSize||!contentRect.width?a:{...a,
    x:(a.x/100*boxSize.w-contentRect.left)/contentRect.width*100,y:(a.y/100*boxSize.h-contentRect.top)/contentRect.height*100,
    ...(a.width&&a.height?{width:a.width*boxSize.w/contentRect.width,height:a.height*boxSize.h/contentRect.height}:{})};
  const visibleAnnotations=annotations.filter(a=>annotationVisible(a,isVideo,playbackSecond)&&onSlide(a)).map(place);
  const referenceVisible=reference&&annotationVisible(reference,isVideo,playbackSecond)&&onSlide(reference)?place(reference):null;
  const slides=isCanva?slideBerevisi(annotations):[];
  const tanpaSlide=isCanva?annotations.filter(a=>!a.page&&a.x>=0).length:0;
  const pindahSlide=(n:number)=>{if(!draftPin&&n>=1&&n<=999)setSlide(n);};
  const playerEmbedUrl=isVideo?embedAtSecond(embedUrl,selectedTimestamp):embedUrl;
  const manualJump=embeddedVideo&&playerEmbedUrl===embedUrl&&validAnnotationSecond(selectedTimestamp)?formatSeconds(selectedTimestamp):null;

  return (
    <div className="relative flex-1 w-full h-full flex flex-col bg-[#0b0d11] select-none overflow-hidden">
      {/* 1. UPPER SECTION: CANVAS / VIDEO (NAIKIN KE ATAS, LEGA & TIDAK TERTUTUP TOOLS) */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        // Tanpa ini, mousedown memindahkan fokus keluar dari kolom komentar yang baru muncul.
        onMouseDown={(e) => { if (editable && activeMode !== "play" && !(e.target as HTMLElement).closest("input,textarea,a")) e.preventDefault(); }}
        onClick={(e) => { if (draftPin && !(e.target as HTMLElement).closest("input,button,a")) draftInputRef.current?.focus(); }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={()=>{dragTimestamp.current=null;setDragStart(null);setDragRect(null);}}
        className={clsx(
          "relative flex-1 min-h-0 w-full h-full flex items-center justify-center overflow-hidden bg-black",
          activeMode !== "play" && editable ? "cursor-crosshair" : "cursor-default"
        )}
      >
        {/* Helper Hint when in comment mode */}
        {editable && activeMode !== "play" && !draftPin && (
          <div className="absolute top-4 max-sm:top-14 max-sm:w-max max-sm:max-w-[92%] left-1/2 -translate-x-1/2 z-30 pointer-events-none">
            <div className="px-4 py-1.5 rounded-full bg-blue-600/95 text-white font-bold text-xs shadow-2xl backdrop-blur-md border border-white/20 flex items-center gap-1.5 animate-fade-in">
              <MessageSquarePlus className="size-4" />
              <span>{activeMode === "rect" ? "Tarik kotak di area video" : isVideo ? "Langsung ketik, atau klik bagian video yang ingin ditandai" : "Langsung ketik, atau klik bagian yang ingin ditandai"}</span>
            </div>
          </div>
        )}

        {/* MEDIA: Direct Video / Image / Embed Iframe */}
        {r2Pending ? (
          <div className="flex items-center justify-center p-8 text-xs text-gray-300 z-10 qc-interactive">Memuat video…</div>
        ) : isVideo && videoSrc && !useIframeMode ? (
          <video
            ref={videoRef}
            src={videoSrc}
            playsInline
            preload="metadata"
            controls={activeMode === "play"}
            onLoadedMetadata={e=>{setNativeReady(true);readNativeTime(e.currentTarget);if(pendingSeek.current!==null)seekTo(pendingSeek.current);}}
            onLoadedData={e=>readNativeTime(e.currentTarget)}
            onTimeUpdate={e=>{if(!e.currentTarget.seeking)readNativeTime(e.currentTarget);}}
            onSeeking={()=>setNativeSeeking(true)}
            onSeeked={e=>{readNativeTime(e.currentTarget);setNativeSeeking(false);}}
            onPlay={e=>{readNativeTime(e.currentTarget);setNativePlaying(true);}}
            onPause={e=>{readNativeTime(e.currentTarget);setNativePlaying(false);}}
            onEnded={e=>{readNativeTime(e.currentTarget);setNativePlaying(false);}}
            onEmptied={()=>{setNativeReady(false);setNativePlaying(false);setNativeSeeking(false);}}
            onError={e=>{const t=e.currentTarget.currentTime;if(usingR2&&localVideo){setNativeReady(false);setNativePlaying(false);setNativeSeeking(false);pendingSeek.current=t>0?t:pendingSeek.current;setLocalVideo(null);return;}if(usingR2){setNativeReady(false);setNativePlaying(false);setNativeSeeking(false);pendingSeek.current=t>0?t:pendingSeek.current;setR2State("failed");return;}if(usingDriveApi){setNativeReady(false);setNativePlaying(false);setNativeSeeking(false);pendingSeek.current=t>0?t:pendingSeek.current;setDriveApiFailed(true);return;}if(nativeFailures.current<2){nativeFailures.current+=1;setNativeReady(false);setNativePlaying(false);setNativeSeeking(false);pendingSeek.current=t>0?t:pendingSeek.current;setSrcNonce(v=>v+1);return;}setNativeReady(false);setNativePlaying(false);setNativeSeeking(false);setBottomTimestamp(null);setBottomManualTime("");pendingSeek.current=null;setDraftPin(null);setUseIframeMode(true);}}
            className="max-h-full max-w-full object-contain"
          />
        ) : type === "desain" && imageSrc ? (
          <img
            src={imageSrc}
            alt="Pratinjau Desain"
            className="max-h-full max-w-full object-contain pointer-events-none"
          />
        ) : isCanva && embedUrl ? (
          <div className="absolute" style={contentRect??{inset:0}}>
            {/* Alamat awal tidak berubah saat pindah slide supaya Canva tidak dimuat ulang. */}
            <iframe key={embedUrl} ref={canvaFrame} src={canvaSlideUrl(embedUrl,1)} title="Pratinjau Canva" tabIndex={-1} className="absolute inset-0 h-full w-full border-0" allow="autoplay; fullscreen" onLoad={()=>{if(slide!==1)canvaFrame.current?.contentWindow?.location.replace(canvaSlideUrl(embedUrl,slide));}} />
            {/* Tombol bawaan Canva ditutup: kalau slide dipindah dari sana, nomor slide revisi bisa salah. */}
            <div className={clsx("absolute inset-0 z-10",activeMode!=="play"&&editable&&"cursor-crosshair")} />
          </div>
        ) : embedUrl ? (
          <div className="relative w-full h-full">
            <iframe
              key={playerEmbedUrl===embedUrl?"embed":`embed-${selectionVersion}`}
              src={playerEmbedUrl??embedUrl}
              title="Pratinjau Karya"
              className={clsx(
                "absolute inset-0 w-full h-full border-0",
                activeMode === "play" ? "pointer-events-auto" : "pointer-events-none"
              )}
              allow="autoplay; fullscreen"
              allowFullScreen
            />
            {/* Click-capture overlay only active when in pin/rect mode */}
            {activeMode !== "play" && editable && (
              <div className="absolute inset-0 z-10 cursor-crosshair" />
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-8 text-center text-gray-400 gap-3 z-10 qc-interactive">
            <p className="text-xs sm:text-sm max-w-md text-gray-300">
              File ini tidak dapat disematkan langsung (mis. folder atau akses dibatasi). Kamu bisa membuka link karya secara terpisah lalu menulis catatan koreksi di bawah.
            </p>
            <a
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="btn-primary !h-9 text-xs px-4"
            >
              <ExternalLink className="size-4" /> Buka di Tab Baru
            </a>
          </div>
        )}

        {/* ANNOTATIONS OVERLAY */}
        <div className={clsx("absolute pointer-events-none z-20", !contentRect && "inset-0")} style={contentRect??undefined}>
          {visibleAnnotations.map((a) => {
            const isSelected = activeAnnotationId === a.id;
            const fullIndex = annotations.findIndex((x) => x.id === a.id) + 1;
            return a.width && a.height ? (
              <div
                key={a.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation?.(a);
                }}
                className={clsx(
                  "absolute border-2 rounded-md transition-all pointer-events-auto cursor-pointer animate-fade-in",
                  isSelected ? "ring-4 ring-blue-500/50 scale-[1.02]" : "hover:border-white"
                )}
                style={{
                  left: `${a.x}%`,
                  top: `${a.y}%`,
                  width: `${a.width}%`,
                  height: `${a.height}%`,
                  borderColor: a.color,
                  backgroundColor: `${a.color}22`,
                }}
              >
                <span
                  className="absolute -top-3.5 -left-3.5 size-6 rounded-full text-[11px] font-black text-white flex items-center justify-center shadow-md border border-white/20"
                  style={{ background: a.color }}
                >
                  {fullIndex}
                </span>
                {annotationTimestamp(a) && (
                  <span className="absolute -top-3.5 left-3.5 px-1.5 py-0.5 rounded-full bg-black/80 text-[10px] font-bold text-white shadow border border-white/10">
                    {annotationTimestamp(a)}
                  </span>
                )}
              </div>
            ) : (
              <div
                key={a.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation?.(a);
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer group animate-fade-in z-30"
                style={{ left: `${a.x}%`, top: `${a.y}%` }}
              >
                <div
                  className={clsx(
                    "size-7 rounded-full text-white text-xs font-black flex items-center justify-center shadow-xl border-2 border-white/40 transition-transform",
                    isSelected ? "scale-125 ring-4 ring-blue-400/50" : "group-hover:scale-115"
                  )}
                  style={{ background: a.color }}
                >
                  {fullIndex}
                </div>
                {/* Active Tooltip Popover */}
                <div className="absolute left-1/2 -translate-x-1/2 top-8 bg-black/95 backdrop-blur-md text-white text-xs font-medium px-3 py-1.5 rounded-xl shadow-2xl border border-white/20 whitespace-nowrap z-30">
                  {annotationTimestamp(a) && (
                    <span className="text-blue-400 font-bold mr-1.5">[{annotationTimestamp(a)}]</span>
                  )}
                  <span>{a.text}</span>
                </div>
              </div>
            );
          })}

          {/* LOKASI CATATAN PUTARAN SEBELUMNYA */}
          {referenceVisible && (
            <div
              data-testid="qc-reference-mark"
              className={clsx("absolute border-2 border-dashed border-amber-400 bg-amber-400/10", referenceVisible.width ? "rounded-md" : "size-8 -translate-x-1/2 -translate-y-1/2 rounded-full")}
              style={{ left: `${referenceVisible.x}%`, top: `${referenceVisible.y}%`, ...(referenceVisible.width ? { width: `${referenceVisible.width}%`, height: `${referenceVisible.height}%` } : {}) }}
            />
          )}

          {/* DRAGGING RECTANGLE */}
          {dragRect && (
            <div
              className="absolute border-2 border-dashed border-blue-400 bg-blue-500/15 pointer-events-none rounded"
              style={{
                left: `${dragRect.x}%`,
                top: `${dragRect.y}%`,
                width: `${dragRect.width}%`,
                height: `${dragRect.height}%`,
              }}
            />
          )}

          {/* DRAFT PIN & INLINE POPOVER (REFERENSI GAMBAR 3) */}
          {draftPin && editable && (!nativeVideo||annotationVisible(draftPin,true,playbackSecond)) && (
            <div
              className="absolute pointer-events-auto z-40 qc-interactive"
              style={{ left: `${draftPin.x}%`, top: `${draftPin.y}%` }}
            >
              {/* Pin marker */}
              <div className="absolute -translate-x-1/2 -translate-y-1/2 size-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-2xl border-2 border-white">
                {annotations.length + 1}
              </div>

              {/* Inline Popover with editable timestamp */}
              <div
                className={clsx(
                  "absolute flex items-center gap-1.5 bg-[#16181d]/95 backdrop-blur-md border border-white/20 shadow-2xl rounded-full p-1 pl-3 transition-all max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:bottom-auto max-sm:translate-x-0 max-sm:translate-y-0",
                  draftPin.x > 60
                    ? "-translate-x-full -left-4 -translate-y-1/2"
                    : "left-5 -translate-y-1/2"
                )}
              >
                {/* Editable timestamp pill */}
                {isVideo && (
                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[11px] font-bold shrink-0">
                    <Clock className="size-3" />
                    <input
                      type="text"
                      value={draftTimeInput}
                      readOnly={nativeVideo}
                      placeholder="mm:ss"
                      onChange={(e) => setDraftTimeInput(e.target.value)}
                      title={nativeVideo?"Detik frame yang ditandai":"Masukkan detik yang terlihat pada pemutar (mm:ss)"}
                      className="w-11 bg-transparent text-blue-400 font-bold text-center focus:outline-none"
                    />
                  </div>
                )}
                {/* Comment input */}
                <input
                  ref={draftInputRef}
                  type="text"
                  autoFocus
                  placeholder="Tulis catatan revisi..."
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      submitDraftPin();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      setDraftPin(null);
                      setActiveMode("play");
                    }
                  }}
                  className="max-sm:min-w-0 max-sm:flex-1 w-48 sm:w-64 bg-transparent border-0 text-white text-xs sm:text-sm placeholder-gray-400 focus:outline-none px-1"
                />
                {/* Send Button ↑ */}
                <button
                  type="button"
                  onClick={submitDraftPin}
                  disabled={!draftText.trim()}
                  title="Kirim catatan revisi"
                  className={clsx(
                    "size-7 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0",
                    draftText.trim()
                      ? "bg-blue-600 text-white hover:bg-blue-500 shadow-md active:scale-95"
                      : "bg-white/10 text-gray-400 cursor-not-allowed"
                  )}
                >
                  <ArrowUp className="size-4 stroke-[2.5]" />
                </button>
                {/* Discard button ✕ */}
                <button
                  type="button"
                  onClick={() => {
                    setDraftPin(null);
                    setActiveMode("play");
                  }}
                  title="Batal"
                  className="size-7 rounded-full hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {isCanva&&embedUrl&&<div className="qc-interactive flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-white/10 bg-[#12141a] px-3 py-2 text-xs text-gray-300">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Slide sebelumnya" title="Slide sebelumnya" disabled={slide<=1||drafting} onClick={()=>pindahSlide(slide-1)} className="grid size-9 cursor-pointer place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:cursor-default disabled:opacity-40 max-md:size-11"><ChevronLeft className="size-5"/></button>
          <strong aria-live="polite" className="min-w-16 text-center text-sm text-white">Slide {slide}</strong>
          <button type="button" aria-label="Slide berikutnya" title="Slide berikutnya" disabled={drafting} onClick={()=>pindahSlide(slide+1)} className="grid size-9 cursor-pointer place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:cursor-default disabled:opacity-40 max-md:size-11"><ChevronRight className="size-5"/></button>
        </div>
        {slides.length>0&&<div className="flex flex-wrap items-center gap-1.5"><span>Ada revisi di slide</span>{slides.map(n=><button key={n} type="button" aria-label={`Buka slide ${n}`} aria-pressed={n===slide} disabled={drafting} onClick={()=>pindahSlide(n)} className={clsx("grid h-7 min-w-7 cursor-pointer place-items-center rounded-full px-2 font-bold text-white max-md:h-11 max-md:min-w-11",n===slide?"bg-blue-600":"bg-white/10 hover:bg-white/20")}>{n}</button>)}</div>}
        <a href={canvaSlideUrl(embedUrl.replace("?embed",""),slide)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-blue-400 hover:underline"><ExternalLink className="size-3.5" aria-hidden/>Buka di Canva</a>
        {(tanpaSlide>0||editable)&&<span className="text-gray-400">{tanpaSlide?`${tanpaSlide} titik lama belum punya nomor slide, jadi tampil di semua slide.`:"Samakan nomor slide dengan angka di pojok kiri bawah desain."}</span>}
      </div>}
      {reference&&<div role="status" className="shrink-0 border-t border-amber-400/30 bg-[#1d1a12] px-4 py-2 text-xs text-amber-100"><strong className="text-amber-300">Cek revisi{annotationTimestamp(reference)?` · ${annotationTimestamp(reference)}`:""}</strong> {reference.text}</div>}
      {manualJump&&<p role="status" className="shrink-0 bg-[#12141a] px-4 py-1.5 text-xs text-amber-200">Pemutar ini tidak bisa lompat otomatis. Geser ke menit {manualJump}.</p>}
      {embeddedVideo&&<div role="status" className="shrink-0 border-t border-white/10 bg-[#12141a] px-3 py-2 text-[11px] text-gray-300">Mode Drive: waktu video tidak dapat dibaca otomatis. Masukkan detik yang terlihat pada pemutar untuk setiap catatan. Box tersimpan hanya tampil di pemutar Auto-Sync.{videoSrc&&<button type="button" className="ml-2 text-blue-400 hover:underline" onClick={()=>{setBottomTimestamp(null);setBottomManualTime("");setNativeReady(false);setNativeSeeking(false);setNativePlaying(false);nativeFailures.current=0;setDriveApiFailed(false);setSrcNonce(v=>v+1);setUseIframeMode(false);}}>Coba pemutar Auto-Sync</button>}</div>}
      {captureError&&<p role="alert" className="shrink-0 bg-[#12141a] px-3 py-1 text-xs text-rose-300">{captureError}</p>}
      {/* 2. LOWER SECTION: DEDICATED BOTTOM BAR (DI BAWAH VIDEO, TIDAK BERTUMPUK DI ATAS CONTROLS PLAYER) */}
      {editable && (
        <div className="shrink-0 w-full bg-[#12141a] border-t border-white/10 p-2.5 px-4 z-30 flex flex-col md:flex-row items-center justify-between gap-3 qc-interactive">
          {/* Left: Tool Mode Selector */}
          <div className="flex max-sm:flex-wrap max-sm:justify-center items-center gap-1.5 bg-[#1a1d24] border border-white/10 rounded-full max-sm:rounded-2xl px-2 py-1 shadow-md">
            {/* Mode 1: Kursor (Tonton Bebas) */}
            <button
              type="button"
              onClick={() => {
                setActiveMode("play");
                setDraftPin(null);
              }}
              title="Mode Kursor / Tonton (Klik untuk kontrol video, play, pause, fullscreen)"
              className={clsx(
                "h-7 px-3 rounded-full flex items-center gap-1.5 font-bold text-xs transition-colors cursor-pointer",
                activeMode === "play"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-300 hover:text-white hover:bg-white/10"
              )}
            >
              <MousePointer className="size-3.5" />
              <span>Kursor</span>
            </button>

            {/* Mode 2: Beri Komentar (Tandai Titik) */}
            <button
              type="button"
              onClick={startComment}
              title="Beri komentar: langsung ketik untuk detik ini, atau klik pada karya untuk menandai titik"
              className={clsx(
                "h-7 px-3 rounded-full flex items-center gap-1.5 font-bold text-xs transition-colors cursor-pointer",
                activeMode === "pin"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-300 hover:text-white hover:bg-white/10"
              )}
            >
              <MessageSquarePlus className="size-3.5" />
              <span>Beri Komentar</span>
            </button>

            {/* Mode 3: Kotak Area */}
            <button
              type="button"
              onClick={() => {
                setActiveMode("rect");
                setBottomTimestamp(null);setBottomManualTime("");
              }}
              title="Mode Kotak Area"
              className={clsx(
                "h-7 px-3 rounded-full flex items-center gap-1.5 font-bold text-xs transition-colors cursor-pointer",
                activeMode === "rect"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-gray-300 hover:text-white hover:bg-white/10"
              )}
            >
              <Square className="size-3.5" />
              <span>Kotak</span>
            </button>

            {/* Separator */}
            <div className="h-4 w-px bg-white/15 mx-1" />

            {/* Color picker */}
            <div className="flex items-center gap-1">
              {[
                { c: "#2563eb", name: "Biru" },
                { c: "#e11d48", name: "Merah" },
                { c: "#eab308", name: "Kuning" },
                { c: "#10b981", name: "Hijau" },
              ].map(({ c, name }) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setActiveColor(c)}
                  title={`Warna ${name}`}
                  className={clsx(
                    "size-4 rounded-full transition-transform cursor-pointer",
                    activeColor === c ? "scale-125 ring-2 ring-white shadow" : "opacity-70 hover:opacity-100"
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            {/* Undo & Clear */}
            <div className="h-4 w-px bg-white/15 mx-1" />
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              title="Undo koreksi terakhir"
              className={clsx(
                "size-7 rounded-full flex items-center justify-center transition-colors",
                history.length > 0
                  ? "text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer"
                  : "text-gray-600 cursor-not-allowed"
              )}
            >
              <Undo2 className="size-3.5" />
            </button>
            {annotations.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                title="Hapus semua koreksi"
                className="size-7 rounded-full flex items-center justify-center text-gray-400 hover:text-rose-400 hover:bg-white/10 cursor-pointer transition-colors"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}

            {isVideo && driveId && (
              <>
                <div className="h-4 w-px bg-white/15 mx-1" />
                <button
                  type="button"
                  onClick={()=>{setBottomTimestamp(null);setBottomManualTime("");setNativeReady(false);setNativeSeeking(false);setNativePlaying(false);if(useIframeMode){nativeFailures.current=0;setDriveApiFailed(false);setSrcNonce(v=>v+1);}setUseIframeMode(!useIframeMode);}}
                  title={useIframeMode ? "Beralih ke Pemutar Auto-Sync" : "Beralih ke Pemutar Google Drive"}
                  className="h-7 px-2.5 rounded-full text-[11px] font-semibold text-blue-400 hover:text-white hover:bg-white/10 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  {useIframeMode ? "⚡ Mode Auto-Sync" : "🌐 Mode Drive"}
                </button>
              </>
            )}
          </div>

          {/* Right: Timestamp Sync & Footage Comment Input Bar */}
          <div className="flex-1 max-w-xl w-full bg-[#1a1d24] border border-white/10 rounded-full p-1 pl-2.5 pr-1.5 shadow-md flex items-center gap-2">
            {/* Timestamp Sync Pill */}
            {isVideo && (
              <div className="flex items-center gap-1 bg-blue-600/20 border border-blue-500/40 rounded-full px-2 py-0.5 text-blue-400 text-xs shrink-0 select-none">
                {!nativeVideo?<><Clock className="size-3"/><input aria-label="Detik video manual" placeholder="mm:ss" value={bottomManualTime} onChange={e=>setBottomManualTime(e.target.value)} className="w-12 bg-transparent text-white text-center outline-none"/></>:<>
                <button
                  type="button"
                  onClick={() => adjustTime(-5)}
                  title="Mundur 5 detik"
                  className="hover:text-white cursor-pointer px-0.5 text-[10px]"
                >
                  -5s
                </button>
                <div
                  onClick={() => setIsEditingTime(true)}
                  className="flex items-center gap-1 font-bold cursor-pointer hover:underline px-1"
                  title="Klik untuk ubah detik langsung"
                >
                  <Clock className="size-3" />
                  {isEditingTime ? (
                    <input
                      type="text"
                      autoFocus
                      value={manualTimeInput}
                      onChange={(e) => setManualTimeInput(e.target.value)}
                      onBlur={handleCommitManualTime}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleCommitManualTime();
                        if (e.key === "Escape") setIsEditingTime(false);
                      }}
                      className="w-12 bg-black/60 text-white text-center rounded border border-blue-400 text-xs px-0.5 focus:outline-none"
                    />
                  ) : (
                    <span>{bottomTimestamp!==null&&bottomInput.trim()?formatSeconds(bottomTimestamp):currentFormattedTime}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => adjustTime(5)}
                  title="Maju 5 detik"
                  className="hover:text-white cursor-pointer px-0.5 text-[10px]"
                >
                  +5s
                </button>
                {currentTime > 0 && (
                  <button
                    type="button"
                    onClick={() => seekTo(0)}
                    title="Reset ke 00:00"
                    className="hover:text-white cursor-pointer px-0.5 text-gray-400 hover:text-white ml-0.5"
                  >
                    <RotateCcw className="size-2.5" />
                  </button>
                )}
                </>}
              </div>
            )}

            {/* Footage comment text input */}
            <input
              ref={bottomInputRef}
              type="text"
              value={bottomInput}
              onFocus={()=>{if(isVideo&&nativeVideo&&!bottomInput.trim())setBottomTimestamp(captureNow());}}
              onChange={(e) => {if(isVideo&&nativeVideo&&!bottomInput.trim()&&e.target.value.trim())setBottomTimestamp(captureNow());setBottomInput(e.target.value);if(!e.target.value.trim())setBottomTimestamp(null);}}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submitBottomInput();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setActiveMode("play");
                  e.currentTarget.blur();
                }
              }}
              placeholder={
                isVideo
                  ? nativeVideo?`Tulis revisi footage di detik ${bottomTimestamp!==null?formatSeconds(bottomTimestamp):currentFormattedTime}...`:"Isi detik dan catatan footage..."
                  : isCanva ? `Ketik catatan revisi untuk slide ${slide}...` : "Ketik catatan revisi umum..."
              }
              className="flex-1 bg-transparent border-0 text-white placeholder-gray-400 text-xs sm:text-sm focus:outline-none px-2"
            />

            {/* Send button ↑ */}
            <button
              type="button"
              onClick={submitBottomInput}
              disabled={!bottomInput.trim()}
              title="Kirim catatan footage"
              className={clsx(
                "size-7 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0",
                bottomInput.trim()
                  ? "bg-blue-600 text-white hover:bg-blue-500 shadow-md active:scale-95"
                  : "bg-white/10 text-gray-500 cursor-not-allowed"
              )}
            >
              <ArrowUp className="size-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
