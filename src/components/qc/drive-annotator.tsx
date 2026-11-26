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
} from "lucide-react";
import {
  driveThumbnailUrl,
  extractDriveId,
  formatSeconds,
  isDirectVideoUrl,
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

  // Mode tools
  const [activeTool, setActiveTool] = useState<"pointer" | "rect">("pointer");
  const [activeColor, setActiveColor] = useState(PRIMARY_COLOR);

  // Video playback states
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [useIframeFallback, setUseIframeFallback] = useState(false);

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
  const driveId = extractDriveId(fileUrl);
  const directVideo = isDirectVideoUrl(fileUrl);
  const videoSrc = directVideo
    ? fileUrl
    : driveId
    ? `/api/qc/stream-video?url=${encodeURIComponent(fileUrl)}`
    : null;

  // Sync video time
  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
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
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, Math.min(seconds, duration || 999999));
      setCurrentTime(videoRef.current.currentTime);
    } else {
      setCurrentTime(seconds);
    }
  };

  // When external requests selecting an annotation, jump video if applicable
  useEffect(() => {
    if (activeAnnotationId) {
      const target = annotations.find((a) => a.id === activeAnnotationId);
      if (target && target.timestamp !== undefined && videoRef.current) {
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
    if (!editable) return;
    // If clicking on existing inputs or buttons, do nothing
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("input") || target.closest("textarea")) {
      return;
    }

    const pos = getCoordinates(e);

    // If video is playing, pause on click so user can comment at this exact moment
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
    }

    if (activeTool === "rect") {
      setDragStart(pos);
      setDragRect(null);
    } else {
      // Pin / Pointer tool: drop pin immediately and open inline popover (Image 3)
      setDraftPin({
        x: pos.x,
        y: pos.y,
        timestamp: isVideo ? Math.floor(currentTime) : undefined,
      });
      setDraftText("");
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStart || activeTool !== "rect") return;
    const pos = getCoordinates(e);
    setDragRect({
      x: Math.min(dragStart.x, pos.x),
      y: Math.min(dragStart.y, pos.y),
      width: Math.abs(pos.x - dragStart.x),
      height: Math.abs(pos.y - dragStart.y),
    });
  };

  const handlePointerUp = () => {
    if (activeTool === "rect" && dragStart && dragRect) {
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

  // Submit from bottom input bar (Image 2)
  const submitBottomInput = () => {
    if (!bottomInput.trim()) return;
    const ts = isVideo ? Math.floor(currentTime) : undefined;
    const newAnnotation: QcAnnotation = {
      id: crypto.randomUUID(),
      tool: "comment",
      x: 50,
      y: 50,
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

  const currentFormattedTime = formatSeconds(Math.floor(currentTime));
  const currentDurationFormatted = formatSeconds(Math.floor(duration));

  // High-res thumbnail for images
  const imageSrc = type === "desain" ? driveThumbnailUrl(fileUrl) : null;

  return (
    <div className="relative flex-1 min-h-[480px] w-full flex flex-col bg-[#0b0d11] select-none overflow-hidden">
      {/* Canvas workspace */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={clsx(
          "relative flex-1 w-full h-full flex items-center justify-center overflow-hidden",
          editable ? "cursor-crosshair" : "cursor-default"
        )}
      >
        {/* MEDIA: Video or Image or Fallback Iframe */}
        {isVideo && videoSrc && !useIframeFallback ? (
          <video
            ref={videoRef}
            src={videoSrc}
            playsInline
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onError={() => {
              // If stream proxy fails, fallback to embed
              setUseIframeFallback(true);
            }}
            className="max-h-full max-w-full object-contain pointer-events-none"
          />
        ) : type === "desain" && imageSrc && !useIframeFallback ? (
          <img
            src={imageSrc}
            alt="Pratinjau Desain"
            className="max-h-full max-w-full object-contain pointer-events-none"
            onError={() => setUseIframeFallback(true)}
          />
        ) : embedUrl ? (
          <div className="relative w-full h-full">
            <iframe
              src={embedUrl}
              title="Pratinjau Drive"
              className={clsx(
                "absolute inset-0 w-full h-full border-0",
                editable ? "pointer-events-none" : "pointer-events-auto"
              )}
              allow="autoplay; fullscreen"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-8 text-center text-gray-400 gap-3">
            <p className="text-xs sm:text-sm max-w-md">
              File ini tidak dapat disematkan langsung. Kamu bisa membuka link karya secara terpisah lalu menulis catatan koreksi di bawah.
            </p>
            <a
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary !h-9 text-xs"
            >
              <ExternalLink className="size-4" /> Buka di Tab Baru
            </a>
          </div>
        )}

        {/* ANNOTATIONS OVERLAY (PINS & BOXES) */}
        <div className="absolute inset-0 pointer-events-none">
          {annotations.map((a, i) => {
            const isSelected = activeAnnotationId === a.id;
            return a.width && a.height ? (
              <div
                key={a.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation?.(a);
                }}
                className={clsx(
                  "absolute border-2 rounded-md transition-all pointer-events-auto cursor-pointer",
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
                  {i + 1}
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
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer group"
                style={{ left: `${a.x}%`, top: `${a.y}%` }}
              >
                <div
                  className={clsx(
                    "size-7 rounded-full text-white text-xs font-black flex items-center justify-center shadow-xl border-2 border-white/30 transition-transform",
                    isSelected ? "scale-125 ring-4 ring-blue-400/50" : "group-hover:scale-115"
                  )}
                  style={{ background: a.color }}
                >
                  {i + 1}
                </div>
                {/* Hover / Active Tooltip */}
                <div className="absolute left-1/2 -translate-x-1/2 top-8 opacity-0 group-hover:opacity-100 transition-opacity bg-black/90 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-xl shadow-2xl border border-white/15 whitespace-nowrap z-30 pointer-events-none">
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
              className="absolute pointer-events-auto z-40"
              style={{ left: `${draftPin.x}%`, top: `${draftPin.y}%` }}
            >
              {/* Pin marker (1) */}
              <div className="absolute -translate-x-1/2 -translate-y-1/2 size-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-2xl border-2 border-white">
                {annotations.length + 1}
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

        {/* VIDEO CONTROLS BAR (IF NATIVE VIDEO IS AVAILABLE) */}
        {isVideo && !useIframeFallback && (
          <div className="absolute inset-x-4 bottom-24 sm:bottom-20 z-20 pointer-events-auto">
            <div className="max-w-2xl mx-auto bg-[#16181d]/90 backdrop-blur-md border border-white/10 rounded-2xl p-2 px-3 shadow-2xl flex items-center gap-3 text-white text-xs">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause video" : "Play video"}
                className="size-8 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center cursor-pointer transition-transform active:scale-95 shrink-0 shadow"
              >
                {isPlaying ? <Pause className="size-4 fill-white" /> : <Play className="size-4 fill-white ml-0.5" />}
              </button>

              <span className="font-bold tabular-nums text-white shrink-0 min-w-[70px]">
                {currentFormattedTime} <span className="text-gray-400 font-normal">/ {currentDurationFormatted}</span>
              </span>

              {/* Scrubber slider */}
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={currentTime}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="flex-1 accent-blue-500 h-1.5 bg-white/20 rounded-lg cursor-pointer"
              />

              {/* Volume toggle */}
              <button
                type="button"
                onClick={() => {
                  if (videoRef.current) {
                    videoRef.current.muted = !isMuted;
                    setIsMuted(!isMuted);
                  }
                }}
                className="text-gray-300 hover:text-white cursor-pointer"
              >
                {isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* FLOATING TOOLBAR & BOTTOM INPUT BAR (REFERENSI GAMBAR 2) */}
      <div className="absolute inset-x-0 bottom-4 z-30 flex flex-col items-center gap-2 pointer-events-none px-3">
        {/* Sleek Floating Toolbar (Gambar 2) */}
        {editable && (
          <div className="pointer-events-auto bg-[#1a1d24]/90 backdrop-blur-md border border-white/10 rounded-full px-3 py-1.5 shadow-2xl flex items-center gap-1.5 text-white text-xs">
            {/* Grip handle */}
            <div className="text-gray-500 px-0.5">
              <GripVertical className="size-3.5" />
            </div>

            {/* Pin / Pointer tool */}
            <button
              type="button"
              onClick={() => setActiveTool("pointer")}
              title="Pin / Titik koreksi (Klik di karya)"
              className={clsx(
                "size-8 rounded-full flex items-center justify-center transition-colors cursor-pointer",
                activeTool === "pointer"
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-gray-400 hover:text-white hover:bg-white/10"
              )}
            >
              <MousePointer2 className="size-4" />
            </button>

            {/* Rectangle tool */}
            <button
              type="button"
              onClick={() => setActiveTool("rect")}
              title="Kotak area (Tarik kotak di karya)"
              className={clsx(
                "size-8 rounded-full flex items-center justify-center transition-colors cursor-pointer",
                activeTool === "rect"
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-gray-400 hover:text-white hover:bg-white/10"
              )}
            >
              <Square className="size-4" />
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
                "size-8 rounded-full flex items-center justify-center transition-colors",
                history.length > 0
                  ? "text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer"
                  : "text-gray-600 cursor-not-allowed"
              )}
            >
              <Undo2 className="size-4" />
            </button>

            {/* Clear All */}
            {annotations.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                title="Hapus semua koreksi di putaran ini"
                className="size-8 rounded-full flex items-center justify-center text-gray-400 hover:text-rose-400 hover:bg-white/10 cursor-pointer transition-colors"
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
        )}

        {/* Sleek Bottom Instruction / Input Bar (Gambar 2 & 3) */}
        {editable && (
          <div className="pointer-events-auto w-full max-w-xl bg-[#16181d]/95 backdrop-blur-md border border-white/15 rounded-full p-1.5 px-3 shadow-2xl flex items-center gap-2">
            {/* Timestamp pill (Auto-sync saat video dipause / diputar) */}
            {isVideo && (
              <div
                title="Timestamp saat ini (otomatis berubah saat video dipause)"
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-400 font-bold text-xs shrink-0 select-none"
              >
                <Clock className="size-3.5" />
                <span>{currentFormattedTime}</span>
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
                  ? `Tulis revisi di detik ${currentFormattedTime}...`
                  : "Ketik catatan revisi atau klik langsung di gambar..."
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
