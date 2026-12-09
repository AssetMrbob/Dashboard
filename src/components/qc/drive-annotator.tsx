"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  ArrowUp,
  Clock,
  ExternalLink,
  GripVertical,
  MousePointer,
  MessageSquarePlus,
  Play,
  Pause,
  Square,
  Trash2,
  Undo2,
  X,
  RotateCcw,
} from "lucide-react";
import {
  driveThumbnailUrl,
  extractDriveId,
  formatSeconds,
  isDirectVideoUrl,
  parseWaktu,
  type QcAnnotation,
  type QcType,
} from "@/lib/qc";
import { annotationVisible } from "@/lib/qc-annotation-visibility";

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
  fileUrl,
  type,
  annotations,
  editable,
  onChange,
  authorName,
  activeAnnotationId,
  onSelectAnnotation,
}: {
  embedUrl: string | null;
  fileUrl: string;
  type: QcType;
  annotations: QcAnnotation[];
  editable: boolean;
  onChange: (next: QcAnnotation[]) => void;
  authorName: string;
  activeAnnotationId?: string | null;
  onSelectAnnotation?: (ann: QcAnnotation | null) => void;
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
  const [isIframeTimerRunning, setIsIframeTimerRunning] = useState(false);
  const [nativeReady,setNativeReady]=useState(false);
  const [nativeSeeking,setNativeSeeking]=useState(false);
  const [nativePlaying,setNativePlaying]=useState(false);

  // Draft pin / popover state (Image 3)
  const [draftPin, setDraftPin] = useState<DraftPin | null>(null);
  const [draftText, setDraftText] = useState("");
  const [draftTimeInput, setDraftTimeInput] = useState("00:00");
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  // Bottom prompt input state (Image 2)
  const [bottomInput, setBottomInput] = useState("");

  // History for undo
  const [history, setHistory] = useState<QcAnnotation[][]>([]);

  const isVideo = type === "video";
  const driveId = extractDriveId(fileUrl);
  const directVideo = isDirectVideoUrl(fileUrl);
  const videoSrc = directVideo
    ? fileUrl
    : driveId
    ? `/api/qc/stream-video?url=${encodeURIComponent(fileUrl)}`
    : null;
  const [useIframeMode, setUseIframeMode] = useState(false);
  const nativeVideo=Boolean(isVideo&&videoSrc&&!useIframeMode);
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

  const readNativeTime=(v:HTMLVideoElement)=>{
    const second=Math.floor(v.currentTime);
    setCurrentTime(second);
    if(!isEditingTime)setManualTimeInput(formatSeconds(second));
  };

  // Iframe timer interval (auto-increments timestamp in sync with playback if in iframe mode)
  useEffect(() => {
    if (!embeddedVideo || !isIframeTimerRunning) return;
    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 1;
        setManualTimeInput(formatSeconds(next));
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [embeddedVideo,isIframeTimerRunning]);

  const seekTo = (seconds: number) => {
    const target = Math.max(0, seconds);
    const video=videoRef.current;
    if(nativeVideo&&video){
      // Do not paint the requested timestamp until the media has really sought.
      if(!Number.isFinite(video.duration)||video.readyState===0)return;
      const next=Math.min(target,video.duration);
      if(Math.abs(video.currentTime-next)>0.001){setNativeSeeking(true);video.currentTime=next;}
      else readNativeTime(video);
      return;
    }
    setCurrentTime(target);
    setManualTimeInput(formatSeconds(Math.floor(target)));
  };

  const adjustTime = (delta: number) => {
    seekTo(currentTime + delta);
  };

  // When external selects an annotation from sidebar, jump time & highlight pin
  useEffect(() => {
    if (activeAnnotationId) {
      const target = annotations.find((a) => a.id === activeAnnotationId);
      if (target && target.timestamp !== undefined) {
        seekTo(target.timestamp);
      }
    }
  }, [activeAnnotationId]);

  const getCoordinates = (e: React.PointerEvent) => {
    if (!containerRef.current) return { x: 50, y: 50 };
    const rect = containerRef.current.getBoundingClientRect();
    const x = clamp(((e.clientX - rect.left) / rect.width) * 100);
    const y = clamp(((e.clientY - rect.top) / rect.height) * 100);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!editable || activeMode === "play") return;

    // Never drop pin if clicking interactive elements
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("input") || target.closest("textarea") || target.closest("a") || target.closest(".qc-interactive")) {
      return;
    }

    const pos = getCoordinates(e);

    // Pause timer when clicking to comment
    setIsIframeTimerRunning(false);
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }

    if (activeMode === "rect") {
      setDragStart(pos);
      setDragRect(null);
    } else if (activeMode === "pin") {
      // Pin tool: drop pin immediately and open inline popover (Image 3)
      setDraftPin({
        x: pos.x,
        y: pos.y,
        timestamp: isVideo ? Math.floor(currentTime) : undefined,
      });
      setDraftText("");
      setDraftTimeInput(formatSeconds(Math.floor(currentTime)));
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
          timestamp: isVideo ? Math.floor(currentTime) : undefined,
        });
        setDraftText("");
        setDraftTimeInput(formatSeconds(Math.floor(currentTime)));
      }
      setDragStart(null);
      setDragRect(null);
    }
  };

  // Submit the inline popover comment
  const submitDraftPin = () => {
    if (!draftPin || !draftText.trim()) return;

    let finalTimestamp = draftPin.timestamp;
    if (isVideo && draftTimeInput.trim()) {
      const parsed = parseWaktu(draftTimeInput);
      if (parsed !== null) finalTimestamp = parsed;
    }

    const newAnnotation: QcAnnotation = {
      id: crypto.randomUUID(),
      tool: draftPin.width ? "rect" : "comment",
      x: draftPin.x,
      y: draftPin.y,
      width: draftPin.width,
      height: draftPin.height,
      text: draftText.trim().slice(0, 500),
      color: activeColor,
      timestamp: finalTimestamp,
      timestampFormatted:
        finalTimestamp !== undefined ? formatSeconds(finalTimestamp) : undefined,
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
    const ts = isVideo ? Math.floor(currentTime) : undefined;
    const newAnnotation: QcAnnotation = {
      id: crypto.randomUUID(),
      tool: "comment",
      x: -1, // Negative coordinate: footage comment, NO dot on screen!
      y: -1,
      text: bottomInput.trim().slice(0, 500),
      color: activeColor,
      timestamp: ts,
      timestampFormatted: ts !== undefined ? formatSeconds(ts) : undefined,
      author: authorName,
      createdAt: new Date().toISOString(),
      resolved: false,
    };

    setHistory((prev) => [...prev, annotations]);
    onChange([...annotations, newAnnotation]);
    setBottomInput("");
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
  const visibleAnnotations=annotations.filter(a=>annotationVisible(a,isVideo,playbackSecond));

  return (
    <div className="relative flex-1 w-full h-full flex flex-col bg-[#0b0d11] select-none overflow-hidden">
      {/* 1. UPPER SECTION: CANVAS / VIDEO (NAIKIN KE ATAS, LEGA & TIDAK TERTUTUP TOOLS) */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={clsx(
          "relative flex-1 min-h-0 w-full h-full flex items-center justify-center overflow-hidden bg-black",
          activeMode !== "play" && editable ? "cursor-crosshair" : "cursor-default"
        )}
      >
        {/* Helper Hint when in comment mode */}
        {editable && activeMode !== "play" && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
            <div className="px-4 py-1.5 rounded-full bg-blue-600/95 text-white font-bold text-xs shadow-2xl backdrop-blur-md border border-white/20 flex items-center gap-1.5 animate-fade-in">
              <MessageSquarePlus className="size-4" />
              <span>{activeMode === "rect" ? "Tarik kotak di area video" : "Klik pada bagian video yang ingin dikomentari"}</span>
            </div>
          </div>
        )}

        {/* MEDIA: Direct Video / Image / Embed Iframe */}
        {isVideo && videoSrc && !useIframeMode ? (
          <video
            ref={videoRef}
            src={videoSrc}
            playsInline
            preload="metadata"
            controls={activeMode === "play"}
            onLoadedMetadata={e=>{setNativeReady(true);readNativeTime(e.currentTarget);}}
            onTimeUpdate={e=>{if(!e.currentTarget.seeking)readNativeTime(e.currentTarget);}}
            onSeeking={()=>setNativeSeeking(true)}
            onSeeked={e=>{readNativeTime(e.currentTarget);setNativeSeeking(false);}}
            onPlay={e=>{readNativeTime(e.currentTarget);setNativePlaying(true);}}
            onPause={e=>{readNativeTime(e.currentTarget);setNativePlaying(false);}}
            onEnded={e=>{readNativeTime(e.currentTarget);setNativePlaying(false);}}
            onEmptied={()=>{setNativeReady(false);setNativePlaying(false);setNativeSeeking(false);}}
            onError={()=>{setNativeReady(false);setNativePlaying(false);setNativeSeeking(false);setIsIframeTimerRunning(false);setUseIframeMode(true);}}
            className="max-h-full max-w-full object-contain"
          />
        ) : type === "desain" && imageSrc ? (
          <img
            src={imageSrc}
            alt="Pratinjau Desain"
            className="max-h-full max-w-full object-contain pointer-events-none"
          />
        ) : embedUrl ? (
          <div className="relative w-full h-full">
            <iframe
              src={embedUrl}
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
        <div className="absolute inset-0 pointer-events-none z-20">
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
                {a.timestampFormatted && (
                  <span className="absolute -top-3.5 left-3.5 px-1.5 py-0.5 rounded-full bg-black/80 text-[10px] font-bold text-white shadow border border-white/10">
                    {a.timestampFormatted}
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
                  {a.timestampFormatted && (
                    <span className="text-blue-400 font-bold mr-1.5">[{a.timestampFormatted}]</span>
                  )}
                  <span>{a.text}</span>
                </div>
              </div>
            );
          })}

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
          {draftPin && editable && (
            <div
              className="absolute pointer-events-auto z-40 qc-interactive"
              style={{ left: `${draftPin.x}%`, top: `${draftPin.y}%` }}
            >
              {/* Pin marker */}
              <div className="absolute -translate-x-1/2 -translate-y-1/2 size-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-2xl border-2 border-white">
                {annotations.filter((a) => a.x >= 0).length + 1}
              </div>

              {/* Inline Popover with editable timestamp */}
              <div
                className={clsx(
                  "absolute flex items-center gap-1.5 bg-[#16181d]/95 backdrop-blur-md border border-white/20 shadow-2xl rounded-full p-1 pl-3 transition-all",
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
                      onChange={(e) => setDraftTimeInput(e.target.value)}
                      title="Ubah detik video (mis. 0:10 atau 00:15)"
                      className="w-11 bg-transparent text-blue-400 font-bold text-center focus:outline-none"
                    />
                  </div>
                )}
                {/* Comment input */}
                <input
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
                      setDraftPin(null);
                      setActiveMode("play");
                    }
                  }}
                  className="w-48 sm:w-64 bg-transparent border-0 text-white text-xs sm:text-sm placeholder-gray-400 focus:outline-none px-1"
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

      {embeddedVideo&&<div role="status" className="shrink-0 border-t border-white/10 bg-[#12141a] px-3 py-2 text-[11px] text-gray-300">Pemutar embed tidak menyediakan posisi video yang akurat. Penanda di video disembunyikan agar tidak muncul di detik yang salah. Catatan tetap tersedia pada daftar revisi.{videoSrc&&<button type="button" className="ml-2 text-blue-400 hover:underline" onClick={()=>{setIsIframeTimerRunning(false);setNativeReady(false);setNativeSeeking(false);setNativePlaying(false);setUseIframeMode(false);}}>Coba pemutar Auto-Sync</button>}</div>}
      {/* 2. LOWER SECTION: DEDICATED BOTTOM BAR (DI BAWAH VIDEO, TIDAK BERTUMPUK DI ATAS CONTROLS PLAYER) */}
      {editable && (
        <div className="shrink-0 w-full bg-[#12141a] border-t border-white/10 p-2.5 px-4 z-30 flex flex-col md:flex-row items-center justify-between gap-3 qc-interactive">
          {/* Left: Tool Mode Selector */}
          <div className="flex items-center gap-1.5 bg-[#1a1d24] border border-white/10 rounded-full px-2 py-1 shadow-md">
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
              onClick={() => {
                setActiveMode("pin");
                setIsIframeTimerRunning(false);
              }}
              title="Mode Beri Komentar (Klik pada video untuk menaruh pin komentar)"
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
                setIsIframeTimerRunning(false);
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
                  onClick={()=>{setIsIframeTimerRunning(false);setNativeReady(false);setNativeSeeking(false);setNativePlaying(false);setUseIframeMode(!useIframeMode);}}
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
                {/* Sync Timer Toggle for Iframe: click to auto-tick along with video */}
                {embeddedVideo && (
                  <button
                    type="button"
                    onClick={() => setIsIframeTimerRunning(!isIframeTimerRunning)}
                    title={isIframeTimerRunning ? "Stop penghitung manual" : "Mulai penghitung manual (bukan waktu pemutar embed)"}
                    className={clsx(
                      "size-5 rounded-full flex items-center justify-center cursor-pointer transition-colors mr-0.5",
                      isIframeTimerRunning
                        ? "bg-amber-500 text-black shadow animate-pulse"
                        : "bg-blue-600 text-white hover:bg-blue-500"
                    )}
                  >
                    {isIframeTimerRunning ? <Pause className="size-2.5 fill-current" /> : <Play className="size-2.5 fill-current ml-0.2" />}
                  </button>
                )}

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
                    <span>{currentFormattedTime}</span>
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
              </div>
            )}

            {/* Footage comment text input */}
            <input
              type="text"
              value={bottomInput}
              onChange={(e) => setBottomInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submitBottomInput();
                }
              }}
              placeholder={
                isVideo
                  ? `Tulis revisi footage di detik ${currentFormattedTime}...`
                  : "Ketik catatan revisi umum..."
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
