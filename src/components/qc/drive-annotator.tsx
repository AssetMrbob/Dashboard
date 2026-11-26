"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  ArrowUp,
  Clock,
  ExternalLink,
  GripVertical,
  MousePointer2,
  Pause,
  Play,
  Square,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
  Plus,
  Minus,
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

  // Mode: "play" (tonton/interaksi bebas) vs "pin" (tandai titik) vs "rect" (tandai kotak)
  const [activeMode, setActiveMode] = useState<"play" | "pin" | "rect">("play");
  const [activeColor, setActiveColor] = useState(PRIMARY_COLOR);

  // Video playback states
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isEditingTimestamp, setIsEditingTimestamp] = useState(false);
  const [manualTimeInput, setManualTimeInput] = useState("00:00");

  // Draft pin / popover state (Image 3)
  const [draftPin, setDraftPin] = useState<DraftPin | null>(null);
  const [draftText, setDraftText] = useState("");
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  // Bottom prompt input state (Image 2)
  const [bottomInput, setBottomInput] = useState("");

  // History for undo
  const [history, setHistory] = useState<QcAnnotation[][]>([]);

  // Video source determination
  const isVideo = type === "video";
  const directVideo = isDirectVideoUrl(fileUrl);

  // Sync video time for native video
  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      setManualTimeInput(formatSeconds(Math.floor(videoRef.current.currentTime)));
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration || 0);
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const seekTo = (seconds: number) => {
    const target = Math.max(0, Math.min(seconds, duration || 999999));
    setCurrentTime(target);
    setManualTimeInput(formatSeconds(Math.floor(target)));
    if (videoRef.current) {
      videoRef.current.currentTime = target;
    }
  };

  const adjustTime = (delta: number) => {
    seekTo(currentTime + delta);
  };

  // When external requests selecting an annotation, jump video
  useEffect(() => {
    if (activeAnnotationId) {
      const target = annotations.find((a) => a.id === activeAnnotationId);
      if (target && target.timestamp !== undefined) {
        seekTo(target.timestamp);
      }
    }
  }, [activeAnnotationId]);

  // Convert click/touch to percentage
  const getCoordinates = (e: React.PointerEvent) => {
    if (!containerRef.current) return { x: 50, y: 50 };
    const rect = containerRef.current.getBoundingClientRect();
    const x = clamp(((e.clientX - rect.left) / rect.width) * 100);
    const y = clamp(((e.clientY - rect.top) / rect.height) * 100);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!editable || activeMode === "play") return;

    // NEVER drop a pin if clicking on buttons, inputs, links, or draft popover
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("input") || target.closest("textarea") || target.closest("a") || target.closest(".qc-interactive")) {
      return;
    }

    const pos = getCoordinates(e);

    // If native video is playing, pause on click so user can comment at this exact moment
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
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
      }
      setDragStart(null);
      setDragRect(null);
    }
  };

  // Submit the inline popover comment (Image 3)
  const submitDraftPin = () => {
    if (!draftPin || !draftText.trim()) return;
    const newAnnotation: QcAnnotation = {
      id: crypto.randomUUID(),
      tool: draftPin.width ? "rect" : "comment",
      x: draftPin.x,
      y: draftPin.y,
      width: draftPin.width,
      height: draftPin.height,
      text: draftText.trim().slice(0, 500),
      color: activeColor,
      timestamp: draftPin.timestamp,
      timestampFormatted:
        draftPin.timestamp !== undefined ? formatSeconds(draftPin.timestamp) : undefined,
      author: authorName,
      createdAt: new Date().toISOString(),
      resolved: false,
    };

    setHistory((prev) => [...prev, annotations]);
    onChange([...annotations, newAnnotation]);
    setDraftPin(null);
    setDraftText("");
  };

  // Submit from bottom input bar (Image 2) - GENERAL FOOTAGE REVISION (NO PIN ON SCREEN)
  const submitBottomInput = () => {
    if (!bottomInput.trim()) return;
    const ts = isVideo ? Math.floor(currentTime) : undefined;
    const newAnnotation: QcAnnotation = {
      id: crypto.randomUUID(),
      tool: "comment",
      x: -1, // Negative coordinate: footage/general note, NOT a dot on the screen!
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
    setIsEditingTimestamp(false);
  };

  const currentFormattedTime = formatSeconds(Math.floor(currentTime));
  const currentDurationFormatted = formatSeconds(Math.floor(duration));

  // High-res thumbnail for images
  const imageSrc = type === "desain" ? driveThumbnailUrl(fileUrl) : null;

  // FILTER PINS:
  // 1. Never show off-screen footage comments (x < 0)
  // 2. For video: ONLY show pins whose timestamp matches currentTime (within 1.5s), or when clicked in sidebar!
  const visibleAnnotations = annotations.filter((a) => {
    if (a.x < 0 || a.y < 0) return false;
    if (!isVideo || a.timestamp === undefined) return true;
    if (activeAnnotationId === a.id) return true;
    return Math.abs(currentTime - a.timestamp) <= 1.5;
  });

  return (
    <div className="relative flex-1 min-h-[480px] w-full flex flex-col bg-[#0b0d11] select-none overflow-hidden">
      {/* Top Helper Hint */}
      {editable && activeMode !== "play" && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="px-3.5 py-1 rounded-full bg-blue-600/90 text-white font-bold text-xs shadow-lg backdrop-blur-md border border-white/20 animate-fade-in flex items-center gap-1.5">
            <MousePointer2 className="size-3.5" />
            <span>{activeMode === "rect" ? "Tarik kotak di area yang salah" : "Klik pada video/gambar untuk menaruh pin revisi"}</span>
          </div>
        </div>
      )}

      {/* Canvas workspace */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={clsx(
          "relative flex-1 w-full h-full flex items-center justify-center overflow-hidden",
          activeMode !== "play" && editable ? "cursor-crosshair" : "cursor-default"
        )}
      >
        {/* MEDIA: Direct Video or Image or Embed Iframe */}
        {isVideo && directVideo ? (
          <video
            ref={videoRef}
            src={fileUrl}
            playsInline
            controls={activeMode === "play"}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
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
            {/* Transparent overlay in pin/rect mode to capture clicks above iframe */}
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

        {/* ANNOTATIONS OVERLAY (HANYA MUNCUL DI DETIK YANG SESUAI) */}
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
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer group animate-fade-in"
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
                {/* Hover / Active Tooltip */}
                <div className="absolute left-1/2 -translate-x-1/2 top-8 bg-black/95 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-xl shadow-2xl border border-white/20 whitespace-nowrap z-30 pointer-events-none">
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

              {/* Speech bubble / Floating Inline Popover */}
              <div
                className={clsx(
                  "absolute flex items-center gap-1.5 bg-[#16181d]/95 backdrop-blur-md border border-white/20 shadow-2xl rounded-full p-1 pl-3 transition-all",
                  draftPin.x > 60
                    ? "-translate-x-full -left-4 -translate-y-1/2"
                    : "left-5 -translate-y-1/2"
                )}
              >
                {/* Timestamp badge if video */}
                {draftPin.timestamp !== undefined && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 font-bold text-[11px] shrink-0">
                    {formatSeconds(draftPin.timestamp)}
                  </span>
                )}
                {/* Popover text input */}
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
                  onClick={() => setDraftPin(null)}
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

      {/* FLOATING CONTROLS & BOTTOM INPUT BAR (BEBAS DARI PENUMPUKAN UI) */}
      <div className="absolute inset-x-0 bottom-4 z-30 flex flex-col items-center gap-2 pointer-events-none px-4">
        {/* Sleek Unified Floating Toolbar (Gambar 2) */}
        {editable && (
          <div className="pointer-events-auto bg-[#1a1d24]/95 backdrop-blur-md border border-white/15 rounded-full px-3 py-1.5 shadow-2xl flex items-center gap-1.5 text-white text-xs qc-interactive">
            {/* Grip handle */}
            <div className="text-gray-500 px-0.5">
              <GripVertical className="size-3.5" />
            </div>

            {/* Mode 1: Play / Tonton Bebas */}
            <button
              type="button"
              onClick={() => {
                setActiveMode("play");
                setDraftPin(null);
              }}
              title="Mode Tonton (Klik untuk memutar/menjeda video secara normal)"
              className={clsx(
                "h-7 px-3 rounded-full flex items-center gap-1.5 font-bold transition-colors cursor-pointer",
                activeMode === "play"
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-gray-300 hover:text-white hover:bg-white/10"
              )}
            >
              <Play className="size-3.5 fill-current" />
              <span>Tonton</span>
            </button>

            {/* Mode 2: Pin / Titik Koreksi */}
            <button
              type="button"
              onClick={() => setActiveMode("pin")}
              title="Mode Tandai Titik (Klik pada video untuk menaruh pin komentar)"
              className={clsx(
                "h-7 px-3 rounded-full flex items-center gap-1.5 font-bold transition-colors cursor-pointer",
                activeMode === "pin"
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-gray-300 hover:text-white hover:bg-white/10"
              )}
            >
              <MousePointer2 className="size-3.5" />
              <span>Tandai Titik</span>
            </button>

            {/* Mode 3: Kotak Area */}
            <button
              type="button"
              onClick={() => setActiveMode("rect")}
              title="Mode Kotak (Tarik kotak untuk menandai area)"
              className={clsx(
                "h-7 px-3 rounded-full flex items-center gap-1.5 font-bold transition-colors cursor-pointer",
                activeMode === "rect"
                  ? "bg-blue-600 text-white shadow-md"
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

            {/* Separator */}
            <div className="h-4 w-px bg-white/15 mx-1" />

            {/* Undo */}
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

            {/* Clear All */}
            {annotations.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                title="Hapus semua koreksi di putaran ini"
                className="size-7 rounded-full flex items-center justify-center text-gray-400 hover:text-rose-400 hover:bg-white/10 cursor-pointer transition-colors"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Sleek Bottom Instruction / Input Bar (Gambar 2 & 3) */}
        {editable && (
          <div className="pointer-events-auto w-full max-w-xl bg-[#16181d]/95 backdrop-blur-md border border-white/15 rounded-full p-1.5 px-3 shadow-2xl flex items-center gap-2 qc-interactive">
            {/* Timestamp pill (Bisa diklik untuk ubah waktu, ada quick +/- 5s) */}
            {isVideo && (
              <div className="flex items-center gap-1 bg-blue-600/20 border border-blue-500/40 rounded-full px-2 py-0.5 text-blue-400 text-xs shrink-0 select-none">
                <button
                  type="button"
                  onClick={() => adjustTime(-5)}
                  title="Mundur 5 detik"
                  className="hover:text-white cursor-pointer px-0.5 text-[10px]"
                >
                  -5s
                </button>
                <div
                  onClick={() => setIsEditingTimestamp(true)}
                  className="flex items-center gap-1 font-bold cursor-pointer hover:underline px-1"
                  title="Klik untuk ubah detik"
                >
                  <Clock className="size-3" />
                  {isEditingTimestamp ? (
                    <input
                      type="text"
                      autoFocus
                      value={manualTimeInput}
                      onChange={(e) => setManualTimeInput(e.target.value)}
                      onBlur={handleCommitManualTime}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleCommitManualTime();
                        if (e.key === "Escape") setIsEditingTimestamp(false);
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
              </div>
            )}

            {/* Text input */}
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
                  : "Ketik catatan revisi atau aktifkan 'Tandai Titik'..."
              }
              className="flex-1 bg-transparent border-0 text-white placeholder-gray-400 text-xs sm:text-sm focus:outline-none px-2"
            />

            {/* Send button ↑ */}
            <button
              type="button"
              onClick={submitBottomInput}
              disabled={!bottomInput.trim()}
              title="Tambah catatan revisi"
              className={clsx(
                "size-8 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0",
                bottomInput.trim()
                  ? "bg-blue-600 text-white hover:bg-blue-500 shadow-md active:scale-95"
                  : "bg-white/10 text-gray-500 cursor-not-allowed"
              )}
            >
              <ArrowUp className="size-4 stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
