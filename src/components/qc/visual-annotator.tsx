"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import clsx from "clsx";
import {
  MousePointer, MessageSquare, Circle, Square, Type, ArrowUpRight,
  Check, Trash2, X, Plus, Sparkles, AlertCircle, ZoomIn, ZoomOut, RotateCcw
} from "lucide-react";
import type { AnnotationTool, QcAnnotation } from "@/lib/qc";

const COLORS = [
  { label: "Merah", hex: "#ef4444", bg: "bg-red-500" },
  { label: "Kuning", hex: "#f59e0b", bg: "bg-amber-500" },
  { label: "Biru", hex: "#3b82f6", bg: "bg-blue-500" },
  { label: "Hijau", hex: "#10b981", bg: "bg-emerald-500" },
];

interface VisualAnnotatorProps {
  imageUrl: string;
  annotations: QcAnnotation[];
  onAddAnnotation: (ann: Omit<QcAnnotation, "id" | "createdAt" | "resolved">) => void;
  onToggleResolve: (id: string) => void;
  onDeleteAnnotation: (id: string) => void;
  authorName: string;
  canEdit?: boolean;
}

export function VisualAnnotator({
  imageUrl,
  annotations,
  onAddAnnotation,
  onToggleResolve,
  onDeleteAnnotation,
  authorName,
  canEdit = true,
}: VisualAnnotatorProps) {
  const [activeTool, setActiveTool] = useState<AnnotationTool>("comment");
  const [activeColor, setActiveColor] = useState<string>("#ef4444");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [currentBox, setCurrentBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [pendingText, setPendingText] = useState("");
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptPos, setPromptPos] = useState<{ x: number; y: number } | null>(null);
  const [draftShape, setDraftShape] = useState<{
    tool: AnnotationTool;
    x: number;
    y: number;
    width?: number;
    height?: number;
  } | null>(null);

  const [imgError, setImgError] = useState(false);
  const effectiveImage = !imgError && imageUrl && (imageUrl.startsWith("http") || imageUrl.startsWith("/"))
    ? imageUrl
    : "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80";

  const [zoom, setZoom] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Helper konversi mouse event ke koordinat relatif persen (0-100)
  const getRelativeCoords = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!imageRef.current) return { x: 0, y: 0 };
    const rect = imageRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    return { x, y };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canEdit || activeTool === "pointer") return;
    const coords = getRelativeCoords(e);
    setIsDrawing(true);
    setDrawStart(coords);

    if (activeTool === "comment" || activeTool === "text") {
      setDraftShape({
        tool: activeTool,
        x: coords.x,
        y: coords.y,
      });
      setPromptPos(coords);
      setPromptOpen(true);
      setIsDrawing(false);
    }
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
    if (!isDrawing || !drawStart || !currentBox) {
      setIsDrawing(false);
      return;
    }
    setIsDrawing(false);

    if (currentBox.w > 1 || currentBox.h > 1) {
      setDraftShape({
        tool: activeTool,
        x: currentBox.x,
        y: currentBox.y,
        width: currentBox.w,
        height: currentBox.h,
      });
      setPromptPos({ x: currentBox.x + currentBox.w / 2, y: currentBox.y + currentBox.h });
      setPromptOpen(true);
    }
    setCurrentBox(null);
    setDrawStart(null);
  };

  const submitAnnotation = () => {
    if (!draftShape || !pendingText.trim()) return;
    onAddAnnotation({
      tool: draftShape.tool,
      x: Math.round(draftShape.x * 10) / 10,
      y: Math.round(draftShape.y * 10) / 10,
      width: draftShape.width ? Math.round(draftShape.width * 10) / 10 : undefined,
      height: draftShape.height ? Math.round(draftShape.height * 10) / 10 : undefined,
      text: pendingText.trim(),
      color: activeColor,
      author: authorName,
    });
    setPendingText("");
    setPromptOpen(false);
    setDraftShape(null);
    setPromptPos(null);
  };

  const cancelPrompt = () => {
    setPendingText("");
    setPromptOpen(false);
    setDraftShape(null);
    setPromptPos(null);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5 h-full">
      {/* 1. CANVAS / REVIEW WORKSPACE AREA */}
      <div className="flex-1 flex flex-col rounded-3xl border border-line bg-sunken/40 overflow-hidden shadow-xs">
        {/* Floating Top Toolbar */}
        <div className="p-3 border-b border-line bg-[var(--surface)] flex flex-wrap items-center justify-between gap-3">
          {/* Tool Selector Buttons */}
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-sunken border border-line text-xs font-semibold">
            <button
              type="button"
              title="Pointer / Seleksi"
              onClick={() => setActiveTool("pointer")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer",
                activeTool === "pointer" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <MousePointer className="size-4" />
              <span className="hidden sm:inline">Pilih</span>
            </button>

            <button
              type="button"
              title="Pin Komentar (Klik pada gambar)"
              onClick={() => setActiveTool("comment")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer",
                activeTool === "comment" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <MessageSquare className="size-4" />
              <span className="hidden sm:inline">Komen</span>
            </button>

            <button
              type="button"
              title="Lingkaran (Tarik area bulat)"
              onClick={() => setActiveTool("circle")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer",
                activeTool === "circle" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <Circle className="size-4" />
              <span className="hidden sm:inline">Lingkaran</span>
            </button>

            <button
              type="button"
              title="Kotak (Tarik area persegi)"
              onClick={() => setActiveTool("rect")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer",
                activeTool === "rect" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <Square className="size-4" />
              <span className="hidden sm:inline">Kotak</span>
            </button>

            <button
              type="button"
              title="Teks (Tulis label langsung)"
              onClick={() => setActiveTool("text")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer",
                activeTool === "text" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <Type className="size-4" />
              <span className="hidden sm:inline">Teks</span>
            </button>

            <button
              type="button"
              title="Panah Penunjuk"
              onClick={() => setActiveTool("arrow")}
              className={clsx(
                "p-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer",
                activeTool === "arrow" ? "bg-kobalt text-white shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <ArrowUpRight className="size-4" />
              <span className="hidden sm:inline">Panah</span>
            </button>
          </div>

          {/* Color Palette & Zoom Controls */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-sunken border border-line">
              {COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={`Warna ${c.label}`}
                  onClick={() => setActiveColor(c.hex)}
                  className={clsx(
                    "size-5 rounded-full transition-transform cursor-pointer",
                    c.bg,
                    activeColor === c.hex ? "scale-125 ring-2 ring-white dark:ring-black shadow-xs" : "opacity-75 hover:opacity-100"
                  )}
                />
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}
                className="p-1.5 rounded-lg border border-line hover:bg-sunken text-muted hover:text-main cursor-pointer"
                title="Perkecil"
              >
                <ZoomOut className="size-4" />
              </button>
              <span className="text-[11px] font-bold text-muted tabular-nums w-10 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, z + 0.2))}
                className="p-1.5 rounded-lg border border-line hover:bg-sunken text-muted hover:text-main cursor-pointer"
                title="Perbesar"
              >
                <ZoomIn className="size-4" />
              </button>
              {zoom !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="p-1.5 rounded-lg border border-line hover:bg-sunken text-muted hover:text-main cursor-pointer"
                  title="Reset Zoom"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Viewport Area with image & interactive SVG overlay */}
        <div
          ref={containerRef}
          className="relative flex-1 min-h-[460px] overflow-auto flex items-center justify-center p-6 bg-checkerboard select-none"
        >
          <div
            style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
            className="relative transition-transform duration-150 inline-block shadow-2xl rounded-2xl overflow-hidden bg-black/60 border border-line"
          >
            {/* The Design Image */}
            <img
              ref={imageRef}
              src={effectiveImage}
              alt="Preview Desain"
              onError={() => setImgError(true)}
              draggable={false}
              className="max-h-[82vh] w-auto max-w-full block select-none pointer-events-none object-contain min-h-[460px] min-w-[320px] rounded-xl"
            />

            {/* Interactive Drawing & Annotation Layer */}
            <div
              className={clsx(
                "absolute inset-0 z-10",
                activeTool === "pointer" ? "cursor-default" : "cursor-crosshair"
              )}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
            >
              {/* SVG Shapes Overlay */}
              <svg className="w-full h-full pointer-events-none">
                {/* Render Existing Annotations */}
                {annotations.map((ann, idx) => {
                  const isSel = selectedId === ann.id;
                  const strokeWidth = isSel ? 3.5 : 2.5;

                  if (ann.tool === "rect" && ann.width && ann.height) {
                    return (
                      <g key={ann.id} className="pointer-events-auto cursor-pointer" onClick={() => setSelectedId(ann.id)}>
                        <rect
                          x={`${ann.x}%`}
                          y={`${ann.y}%`}
                          width={`${ann.width}%`}
                          height={`${ann.height}%`}
                          fill={`${ann.color}22`}
                          stroke={ann.color}
                          strokeWidth={strokeWidth}
                          rx="6"
                          className={clsx("transition-all", isSel && "filter drop-shadow(0 0 6px rgba(0,0,0,0.5))")}
                        />
                        {/* Number tag */}
                        <circle cx={`${ann.x}%`} cy={`${ann.y}%`} r="12" fill={ann.color} />
                        <text
                          x={`${ann.x}%`}
                          y={`${ann.y}%`}
                          dy="4"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="11"
                          fontWeight="bold"
                        >
                          {idx + 1}
                        </text>
                      </g>
                    );
                  }

                  if (ann.tool === "circle" && ann.width && ann.height) {
                    const cx = ann.x + ann.width / 2;
                    const cy = ann.y + ann.height / 2;
                    const rx = ann.width / 2;
                    const ry = ann.height / 2;
                    return (
                      <g key={ann.id} className="pointer-events-auto cursor-pointer" onClick={() => setSelectedId(ann.id)}>
                        <ellipse
                          cx={`${cx}%`}
                          cy={`${cy}%`}
                          rx={`${rx}%`}
                          ry={`${ry}%`}
                          fill={`${ann.color}22`}
                          stroke={ann.color}
                          strokeWidth={strokeWidth}
                          className={clsx("transition-all", isSel && "filter drop-shadow(0 0 6px rgba(0,0,0,0.5))")}
                        />
                        <circle cx={`${cx}%`} cy={`${cy - ry}%`} r="12" fill={ann.color} />
                        <text
                          x={`${cx}%`}
                          y={`${cy - ry}%`}
                          dy="4"
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="11"
                          fontWeight="bold"
                        >
                          {idx + 1}
                        </text>
                      </g>
                    );
                  }

                  if (ann.tool === "arrow") {
                    return (
                      <g key={ann.id} className="pointer-events-auto cursor-pointer" onClick={() => setSelectedId(ann.id)}>
                        <line
                          x1={`${ann.x}%`}
                          y1={`${ann.y + 10}%`}
                          x2={`${ann.x + (ann.width ?? 10)}%`}
                          y2={`${ann.y}%`}
                          stroke={ann.color}
                          strokeWidth="3"
                          markerEnd="url(#arrowhead)"
                        />
                        <circle cx={`${ann.x}%`} cy={`${ann.y + 10}%`} r="11" fill={ann.color} />
                        <text x={`${ann.x}%`} y={`${ann.y + 10}%`} dy="4" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold">
                          {idx + 1}
                        </text>
                      </g>
                    );
                  }

                  return null;
                })}

                {/* Render Shape Currently Being Drawn */}
                {isDrawing && currentBox && (
                  <>
                    {activeTool === "rect" && (
                      <rect
                        x={`${currentBox.x}%`}
                        y={`${currentBox.y}%`}
                        width={`${currentBox.w}%`}
                        height={`${currentBox.h}%`}
                        fill={`${activeColor}25`}
                        stroke={activeColor}
                        strokeWidth="2.5"
                        strokeDasharray="4 4"
                        rx="6"
                      />
                    )}
                    {activeTool === "circle" && (
                      <ellipse
                        cx={`${currentBox.x + currentBox.w / 2}%`}
                        cy={`${currentBox.y + currentBox.h / 2}%`}
                        rx={`${currentBox.w / 2}%`}
                        ry={`${currentBox.h / 2}%`}
                        fill={`${activeColor}25`}
                        stroke={activeColor}
                        strokeWidth="2.5"
                        strokeDasharray="4 4"
                      />
                    )}
                  </>
                )}
              </svg>

              {/* Render Pins (Comment & Text Pins) */}
              {annotations.map((ann, idx) => {
                const isSel = selectedId === ann.id;
                if (ann.tool === "comment" || ann.tool === "text") {
                  return (
                    <div
                      key={ann.id}
                      style={{ left: `${ann.x}%`, top: `${ann.y}%` }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(ann.id);
                      }}
                      className={clsx(
                        "absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer transition-transform hover:scale-110",
                        isSel && "scale-125 z-30"
                      )}
                    >
                      <div
                        style={{ backgroundColor: ann.color }}
                        className="size-7 rounded-full flex items-center justify-center text-white font-extrabold text-xs shadow-lg border-2 border-white dark:border-black"
                      >
                        {idx + 1}
                      </div>
                      {ann.tool === "text" && ann.text && (
                        <div
                          style={{ borderColor: ann.color }}
                          className="absolute left-full ml-1.5 top-1/2 -translate-y-1/2 whitespace-nowrap px-2 py-0.5 rounded-md bg-[var(--surface)] text-[11px] font-bold text-main border shadow-md"
                        >
                          {ann.text}
                        </div>
                      )}
                    </div>
                  );
                }
                return null;
              })}

              {/* Popover Input saat selesai menggambar atau drop pin */}
              {promptOpen && promptPos && (
                <div
                  style={{
                    left: `${Math.min(80, Math.max(10, promptPos.x))}%`,
                    top: `${Math.min(85, Math.max(10, promptPos.y))}%`,
                  }}
                  className="absolute z-40 -translate-x-1/2 pt-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="card p-3 rounded-2xl border-2 border-kobalt bg-[var(--surface)] shadow-2xl w-64 text-left animate-in fade-in zoom-in-95">
                    <div className="flex items-center justify-between gap-2 mb-2 text-xs font-bold text-main">
                      <span className="flex items-center gap-1.5">
                        <MessageSquare className="size-3.5 text-kobalt" />
                        Catatan Evaluasi / Koreksi
                      </span>
                      <button
                        type="button"
                        onClick={cancelPrompt}
                        className="text-muted hover:text-main cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      autoFocus
                      className="input text-xs w-full bg-sunken border-line rounded-lg p-2 leading-relaxed resize-none"
                      placeholder="Tulis apa yang perlu diperbaiki di area ini..."
                      value={pendingText}
                      onChange={(e) => setPendingText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submitAnnotation();
                      }}
                    />
                    <div className="flex items-center justify-end gap-1.5 mt-2">
                      <button
                        type="button"
                        className="btn-ghost h-7 px-2.5 text-xs"
                        onClick={cancelPrompt}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        className="btn-primary h-7 px-3 text-xs font-bold"
                        onClick={submitAnnotation}
                        disabled={!pendingText.trim()}
                      >
                        Simpan Pin
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. SIDEBAR FEEDBACK & COMMENT THREAD */}
      <div className="w-full lg:w-80 flex flex-col rounded-3xl border border-line bg-[var(--surface)] p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
          <div>
            <h3 className="text-sm font-black text-main">Catatan Koreksi Leader</h3>
            <p className="text-[11px] text-muted">{annotations.length} evaluasi visual tercatat</p>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-kobalt-soft text-kobalt">
            {annotations.filter((a) => a.resolved).length}/{annotations.length} Selesai
          </span>
        </div>

        {/* Comment list */}
        <div className="flex-1 overflow-y-auto py-3 space-y-2.5 max-h-[500px]">
          {annotations.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted space-y-2">
              <Sparkles className="size-6 text-amber-500 mx-auto opacity-70" />
              <p className="font-semibold text-main">Belum ada catatan koreksi</p>
              <p className="text-[11px] max-w-[200px] mx-auto">
                Pilih tool Komen, Lingkaran, atau Kotak di atas lalu klik/tarik pada gambar untuk menandai revisi.
              </p>
            </div>
          ) : (
            annotations.map((ann, idx) => {
              const isSel = selectedId === ann.id;
              return (
                <div
                  key={ann.id}
                  onClick={() => setSelectedId(ann.id)}
                  className={clsx(
                    "p-3 rounded-2xl border transition-all text-xs cursor-pointer space-y-2",
                    isSel
                      ? "border-kobalt bg-kobalt-soft/10 shadow-sm"
                      : "border-line bg-sunken/40 hover:bg-sunken",
                    ann.resolved && "opacity-60"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        style={{ backgroundColor: ann.color }}
                        className="size-5 rounded-full text-white font-black text-[10px] flex items-center justify-center shrink-0"
                      >
                        {idx + 1}
                      </span>
                      <span className="font-bold text-main capitalize">
                        {ann.tool === "comment"
                          ? "Pin Komentar"
                          : ann.tool === "rect"
                          ? "Area Kotak"
                          : ann.tool === "circle"
                          ? "Area Lingkaran"
                          : ann.tool === "text"
                          ? "Teks Langsung"
                          : "Panah"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleResolve(ann.id);
                        }}
                        className={clsx(
                          "px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors flex items-center gap-1",
                          ann.resolved
                            ? "bg-emerald-500 text-white border-emerald-500"
                            : "border-line text-muted hover:text-emerald-700 dark:text-emerald-400"
                        )}
                        title="Tandai selesai direvisi"
                      >
                        <Check className="size-3" />
                        {ann.resolved ? "Resolved" : "Resolve"}
                      </button>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteAnnotation(ann.id);
                          }}
                          className="p-1 rounded text-muted hover:text-rose-500 transition-colors"
                          title="Hapus catatan"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className={clsx("text-main leading-relaxed font-medium", ann.resolved && "line-through text-muted")}>
                    {ann.text}
                  </p>

                  <div className="text-[10px] text-muted flex items-center justify-between pt-1 border-t border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
                    <span>Oleh: <strong className="text-main">{ann.author}</strong></span>
                    <span>{ann.createdAt}</span>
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
