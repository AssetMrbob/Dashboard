"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import clsx from "clsx";
import {
  Play, Pause, RotateCcw, Volume2, VolumeX, MessageSquare, Circle, Square, Type,
  Clock, Check, Trash2, X, Plus, AlertCircle, Sparkles, FastForward, Rewind
} from "lucide-react";
import { formatSeconds, type AnnotationTool, type QcAnnotation } from "@/lib/qc";

interface VideoAnnotatorProps {
  videoUrl: string;
  annotations: QcAnnotation[];
  onAddAnnotation: (ann: Omit<QcAnnotation, "id" | "createdAt" | "resolved">) => void;
  onToggleResolve: (id: string) => void;
  onDeleteAnnotation: (id: string) => void;
  authorName: string;
  canEdit?: boolean;
}

export function VideoAnnotator({
  videoUrl,
  annotations,
  onAddAnnotation,
  onToggleResolve,
  onDeleteAnnotation,
  authorName,
  canEdit = true,
}: VideoAnnotatorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [activeTool, setActiveTool] = useState<AnnotationTool>("pointer");
  const [activeColor, setActiveColor] = useState<string>("#ef4444");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Drawing state saat video dipause
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [currentBox, setCurrentBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Quick side comment
  const [quickComment, setQuickComment] = useState("");

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
      setActiveTool("pointer");
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    setCurrentTime(videoRef.current.currentTime);
  };

  const handleLoadedMetadata = () => {
    if (!videoRef.current) return;
    setDuration(videoRef.current.duration);
  };

  const seekTo = (seconds: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = seconds;
    videoRef.current.pause();
    setIsPlaying(false);
    setCurrentTime(seconds);
  };

  const skip = (delta: number) => {
    if (!videoRef.current) return;
    seekTo(Math.max(0, Math.min(duration, videoRef.current.currentTime + delta)));
  };

  // Helper konversi mouse event ke koordinat relatif persen
  const getRelativeCoords = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPlaying || !canEdit || activeTool === "pointer") return;
    const coords = getRelativeCoords(e);
    setIsDrawing(true);
    setDrawStart(coords);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawing || !drawStart) return;
    const coords = getRelativeCoords(e);
    const minX = Math.min(drawStart.x, coords.x);
    const minY = Math.min(drawStart.y, coords.y);
    const w = Math.abs(coords.x - drawStart.x);
    const h = Math.abs(coords.y - drawStart.y);
    setCurrentBox({ x: minX, y: minY, w, h });
  };

  const handleMouseUp = () => {
    if (!isDrawing || !drawStart) return;
    setIsDrawing(false);

    if (activeTool === "comment" || activeTool === "text") {
      const text = window.prompt("Ketik catatan evaluasi di frame ini:");
      if (text && text.trim()) {
        onAddAnnotation({
          tool: activeTool,
          x: Math.round(drawStart.x * 10) / 10,
          y: Math.round(drawStart.y * 10) / 10,
          text: text.trim(),
          color: activeColor,
          author: authorName,
          timestamp: Math.round(currentTime * 10) / 10,
          timestampFormatted: formatSeconds(currentTime),
        });
      }
    } else if (currentBox && (currentBox.w > 1 || currentBox.h > 1)) {
      const text = window.prompt(`Ketik catatan untuk area ${activeTool}:`);
      if (text && text.trim()) {
        onAddAnnotation({
          tool: activeTool,
          x: Math.round(currentBox.x * 10) / 10,
          y: Math.round(currentBox.y * 10) / 10,
          width: Math.round(currentBox.w * 10) / 10,
          height: Math.round(currentBox.h * 10) / 10,
          text: text.trim(),
          color: activeColor,
          author: authorName,
          timestamp: Math.round(currentTime * 10) / 10,
          timestampFormatted: formatSeconds(currentTime),
        });
      }
    }
    setCurrentBox(null);
    setDrawStart(null);
  };

  const submitQuickComment = () => {
    if (!quickComment.trim()) return;
    onAddAnnotation({
      tool: "comment",
      x: 50,
      y: 50,
      text: quickComment.trim(),
      color: activeColor,
      author: authorName,
      timestamp: Math.round(currentTime * 10) / 10,
      timestampFormatted: formatSeconds(currentTime),
    });
    setQuickComment("");
  };

  // Filter anotasi yang relevan dengan detik saat ini (+/- 2 detik atau saat dipause)
  const activeAnnotations = annotations.filter((ann) => {
    if (ann.timestamp === undefined) return true;
    return Math.abs(ann.timestamp - currentTime) <= 1.5;
  });

  return (
    <div className="flex flex-col lg:flex-row gap-5 h-full">
      {/* 1. VIDEO PLAYER & FRAME ANNOTATION WORKSPACE */}
      <div className="flex-1 flex flex-col rounded-3xl border border-line bg-black overflow-hidden shadow-xs">
        {/* Annotation Toolbar (Aktif terutama saat video dipause) */}
        <div className="p-3 border-b border-[color-mix(in_srgb,var(--border)_40%,transparent)] bg-[var(--surface)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-sunken border border-line text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTool("pointer")}
              className={clsx(
                "p-2 rounded-xl transition-all cursor-pointer",
                activeTool === "pointer" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              Navigasi
            </button>
            <button
              type="button"
              disabled={isPlaying}
              onClick={() => setActiveTool("comment")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40",
                activeTool === "comment" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <MessageSquare className="size-3.5" />
              <span>Pin</span>
            </button>
            <button
              type="button"
              disabled={isPlaying}
              onClick={() => setActiveTool("circle")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40",
                activeTool === "circle" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <Circle className="size-3.5" />
              <span>Lingkaran</span>
            </button>
            <button
              type="button"
              disabled={isPlaying}
              onClick={() => setActiveTool("rect")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40",
                activeTool === "rect" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <Square className="size-3.5" />
              <span>Kotak</span>
            </button>
            <button
              type="button"
              disabled={isPlaying}
              onClick={() => setActiveTool("text")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40",
                activeTool === "text" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <Type className="size-3.5" />
              <span>Teks</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-muted">
              {isPlaying ? (
                <span className="text-amber-500">▶ Memutar Video (Pause untuk menggambar)</span>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-400 font-extrabold">⏸ Video Dipause (Mode Koreksi Aktif)</span>
              )}
            </span>
          </div>
        </div>

        {/* Video Canvas Container */}
        <div className="relative flex-1 min-h-[380px] flex items-center justify-center bg-black">
          <video
            ref={videoRef}
            src={videoUrl}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={() => setIsPlaying(false)}
            playsInline
            muted={isMuted}
            className="max-h-[65vh] w-auto max-w-full object-contain"
          />

          {/* Interactive Annotation Overlay */}
          <div
            className={clsx(
              "absolute inset-0 z-10",
              !isPlaying && activeTool !== "pointer" ? "cursor-crosshair" : "cursor-pointer"
            )}
            onClick={() => {
              if (activeTool === "pointer") togglePlay();
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
          >
            {/* SVG Layer for drawings */}
            <svg className="w-full h-full pointer-events-none">
              {activeAnnotations.map((ann, idx) => {
                if (ann.tool === "rect" && ann.width && ann.height) {
                  return (
                    <g key={ann.id}>
                      <rect
                        x={`${ann.x}%`}
                        y={`${ann.y}%`}
                        width={`${ann.width}%`}
                        height={`${ann.height}%`}
                        fill={`${ann.color}25`}
                        stroke={ann.color}
                        strokeWidth="3"
                        rx="6"
                      />
                      <circle cx={`${ann.x}%`} cy={`${ann.y}%`} r="12" fill={ann.color} />
                      <text x={`${ann.x}%`} y={`${ann.y}%`} dy="4" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">
                        {idx + 1}
                      </text>
                    </g>
                  );
                }
                if (ann.tool === "circle" && ann.width && ann.height) {
                  const cx = ann.x + ann.width / 2;
                  const cy = ann.y + ann.height / 2;
                  return (
                    <g key={ann.id}>
                      <ellipse
                        cx={`${cx}%`}
                        cy={`${cy}%`}
                        rx={`${ann.width / 2}%`}
                        ry={`${ann.height / 2}%`}
                        fill={`${ann.color}25`}
                        stroke={ann.color}
                        strokeWidth="3"
                      />
                      <circle cx={`${cx}%`} cy={`${ann.y}%`} r="12" fill={ann.color} />
                      <text x={`${cx}%`} y={`${ann.y}%`} dy="4" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">
                        {idx + 1}
                      </text>
                    </g>
                  );
                }
                return null;
              })}

              {/* Box currently being drawn */}
              {isDrawing && currentBox && (
                <rect
                  x={`${currentBox.x}%`}
                  y={`${currentBox.y}%`}
                  width={`${currentBox.w}%`}
                  height={`${currentBox.h}%`}
                  fill={`${activeColor}30`}
                  stroke={activeColor}
                  strokeWidth="2.5"
                  strokeDasharray="4 4"
                />
              )}
            </svg>

            {/* Pins for comment & text */}
            {activeAnnotations.map((ann, idx) => {
              if (ann.tool === "comment" || ann.tool === "text") {
                return (
                  <div
                    key={ann.id}
                    style={{ left: `${ann.x}%`, top: `${ann.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-auto"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(ann.id);
                    }}
                  >
                    <div
                      style={{ backgroundColor: ann.color }}
                      className="size-7 rounded-full flex items-center justify-center text-white font-extrabold text-xs shadow-xl border-2 border-white"
                    >
                      {idx + 1}
                    </div>
                  </div>
                );
              }
              return null;
            })}
          </div>
        </div>

        {/* Video Scrubber & Playback Controls Bar */}
        <div className="p-4 bg-[var(--surface)] border-t border-line space-y-2">
          {/* Progress bar */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-bold text-main tabular-nums w-12 text-right">
              {formatSeconds(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="flex-1 accent-kobalt cursor-pointer h-2 rounded-lg bg-sunken"
            />
            <span className="text-xs font-mono text-muted tabular-nums w-12">
              {formatSeconds(duration)}
            </span>
          </div>

          {/* Buttons bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => skip(-5)}
                className="btn-ghost p-2 rounded-xl text-muted hover:text-main"
                title="Mundur 5 detik"
              >
                <Rewind className="size-4" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="btn-primary p-2.5 rounded-full shadow-md"
                title={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause className="size-4" /> : <Play className="size-4 fill-current ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => skip(5)}
                className="btn-ghost p-2 rounded-xl text-muted hover:text-main"
                title="Maju 5 detik"
              >
                <FastForward className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className="btn-ghost p-2 rounded-xl text-muted hover:text-main"
              >
                {isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </button>
            </div>

            <div className="text-xs text-muted font-medium">
              Timestamp aktif: <strong className="text-kobalt font-mono">{formatSeconds(currentTime)}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 2. SIDEBAR KOMENTAR DENGAN TIMESTAMP OTOMATIS */}
      <div className="w-full lg:w-84 flex flex-col rounded-3xl border border-line bg-[var(--surface)] p-4 shadow-xs">
        <div className="pb-3 border-b border-line space-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-main">Catatan Evaluasi Video</h3>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-kobalt-soft text-kobalt">
              {annotations.length} Komentar
            </span>
          </div>
          <p className="text-[11px] text-muted">
            Klik tombol timestamp untuk langsung lompat ke detik yang dikoreksi.
          </p>
        </div>

        {/* Input Komentar Baru di Detik Saat Ini */}
        <div className="py-3 border-b border-line space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-main">
            <span className="flex items-center gap-1 text-kobalt">
              <Clock className="size-3.5" /> Detik {formatSeconds(currentTime)}
            </span>
            <span className="text-[10px] text-muted">Auto-timestamp</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={quickComment}
              onChange={(e) => setQuickComment(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitQuickComment()}
              placeholder={`Tulis koreksi di ${formatSeconds(currentTime)}...`}
              className="input text-xs flex-1 bg-sunken"
            />
            <button
              type="button"
              onClick={submitQuickComment}
              disabled={!quickComment.trim()}
              className="btn-primary h-8 px-3 text-xs font-bold shrink-0"
            >
              Kirim
            </button>
          </div>
        </div>

        {/* List Komentar Ber-timestamp */}
        <div className="flex-1 overflow-y-auto py-3 space-y-2.5 max-h-[460px]">
          {annotations.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted space-y-2">
              <Sparkles className="size-6 text-amber-500 mx-auto opacity-70" />
              <p className="font-semibold text-main">Belum ada evaluasi video</p>
              <p className="text-[11px] max-w-[200px] mx-auto">
                Pause video di detik yang ingin dikoreksi, lalu ketik catatan di atas.
              </p>
            </div>
          ) : (
            annotations
              .slice()
              .sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0))
              .map((ann, idx) => {
                const isCurrent = ann.timestamp !== undefined && Math.abs(ann.timestamp - currentTime) <= 1.5;
                return (
                  <div
                    key={ann.id}
                    className={clsx(
                      "p-3 rounded-2xl border transition-all text-xs space-y-2",
                      isCurrent
                        ? "border-kobalt bg-kobalt-soft/15 shadow-sm"
                        : "border-line bg-sunken/40 hover:bg-sunken",
                      ann.resolved && "opacity-60"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {/* Clickable Timestamp */}
                      <button
                        type="button"
                        onClick={() => ann.timestamp !== undefined && seekTo(ann.timestamp)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-kobalt text-white font-mono font-black text-[11px] shadow-xs cursor-pointer hover:bg-kobalt/90 transition-colors"
                        title="Lompat ke detik ini"
                      >
                        <Play className="size-2.5 fill-current" />
                        <span>{ann.timestampFormatted ?? formatSeconds(ann.timestamp ?? 0)}</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleResolve(ann.id)}
                          className={clsx(
                            "px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors flex items-center gap-1",
                            ann.resolved
                              ? "bg-emerald-500 text-white border-emerald-500"
                              : "border-line text-muted hover:text-emerald-700 dark:text-emerald-400"
                          )}
                        >
                          <Check className="size-3" />
                          {ann.resolved ? "Selesai" : "Resolve"}
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onDeleteAnnotation(ann.id)}
                            className="p-1 rounded text-muted hover:text-rose-500"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className={clsx("text-main font-medium leading-relaxed", ann.resolved && "line-through text-muted")}>
                      {ann.text}
                    </p>

                    <div className="text-[10px] text-muted flex items-center justify-between pt-1 border-t border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
                      <span>Oleh: <strong className="text-main">{ann.author}</strong></span>
                      <span className="capitalize">{ann.tool}</span>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      </div>
    </div>
  );
}
