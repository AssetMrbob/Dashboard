"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { ExternalLink, MousePointer2, Pin, Square, Trash2, Play } from "lucide-react";
import { formatSeconds, parseWaktu, type QcAnnotation, type QcType } from "@/lib/qc";

type Draft = { x: number; y: number; width?: number; height?: number };

const clamp = (n: number) => Math.min(100, Math.max(0, n));
const WARNA = "#e11d48";

/**
 * Pratinjau file Google Drive (iframe /preview) dengan lapisan penanda di atasnya.
 * Mode "Putar/geser" melewatkan klik ke pemutar Drive; mode "Tandai" menangkap klik untuk menaruh
 * pin (klik) atau kotak (tarik). Posisi disimpan dalam persen dari area pratinjau.
 * Waktu video diketik manual karena pemutar Drive tidak bisa dibaca dari luar.
 */
export function DriveAnnotator({
  embedUrl,
  fileUrl,
  type,
  annotations,
  editable,
  onChange,
  authorName,
}: {
  embedUrl: string | null;
  fileUrl: string;
  type: QcType;
  annotations: QcAnnotation[];
  editable: boolean;
  onChange: (next: QcAnnotation[]) => void;
  authorName: string;
}) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"putar" | "tandai">("putar");
  const [tool, setTool] = useState<"pin" | "rect">("pin");
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [drag, setDrag] = useState<Draft | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [teks, setTeks] = useState("");
  const [waktu, setWaktu] = useState("");
  const [err, setErr] = useState("");

  const posisi = (e: React.PointerEvent) => {
    const r = areaRef.current!.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) };
  };

  const down = (e: React.PointerEvent) => {
    if (!editable || mode !== "tandai") return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setStart(posisi(e));
    setDrag(null);
  };
  const move = (e: React.PointerEvent) => {
    if (!start) return;
    const p = posisi(e);
    setDrag({ x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), width: Math.abs(p.x - start.x), height: Math.abs(p.y - start.y) });
  };
  const up = (e: React.PointerEvent) => {
    if (!start) return;
    const p = posisi(e);
    const w = Math.abs(p.x - start.x);
    const h = Math.abs(p.y - start.y);
    if (tool === "rect" && w > 2 && h > 2) {
      setDraft({ x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), width: w, height: h });
    } else {
      setDraft({ x: start.x, y: start.y });
    }
    setStart(null);
    setDrag(null);
    setErr("");
  };

  const tambah = () => {
    if (!draft) return;
    const t = teks.trim();
    if (!t) return setErr("Tulis keterangan koreksinya.");
    let detik: number | undefined;
    if (type === "video" && waktu.trim()) {
      const s = parseWaktu(waktu);
      if (s === null) return setErr("Waktu ditulis menit:detik, misalnya 0:14.");
      detik = s;
    }
    onChange([
      ...annotations,
      {
        id: crypto.randomUUID(),
        tool: draft.width ? "rect" : "comment",
        x: draft.x,
        y: draft.y,
        width: draft.width,
        height: draft.height,
        text: t.slice(0, 500),
        color: WARNA,
        timestamp: detik,
        timestampFormatted: detik === undefined ? undefined : formatSeconds(detik),
        author: authorName,
        createdAt: new Date().toISOString(),
        resolved: false,
      },
    ]);
    setDraft(null);
    setTeks("");
    setWaktu("");
    setErr("");
  };

  if (!embedUrl) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center text-sm">
        <p className="max-w-sm text-muted leading-relaxed">
          Link ini tidak bisa ditampilkan di sini. Pratinjau hanya untuk link file Google Drive (bukan folder). Buka karya lewat tombol di bawah, lalu tulis koreksi di kolom keterangan.
        </p>
        <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
          <ExternalLink className="size-4" />
          Buka karya
        </a>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
      <div className="flex-1 min-h-[320px] flex flex-col bg-sunken">
        {editable && (
          <div className="flex flex-wrap items-center gap-2 p-2 border-b border-line bg-[var(--surface)] text-xs">
            <button type="button" aria-pressed={mode === "putar"} onClick={() => setMode("putar")} className={clsx("btn-outline !h-8", mode === "putar" && "!border-kobalt text-kobalt font-bold")}>
              <Play className="size-3.5" /> Putar / geser
            </button>
            <button type="button" aria-pressed={mode === "tandai"} onClick={() => setMode("tandai")} className={clsx("btn-outline !h-8", mode === "tandai" && "!border-kobalt text-kobalt font-bold")}>
              <MousePointer2 className="size-3.5" /> Tandai
            </button>
            {mode === "tandai" && (
              <>
                <button type="button" aria-pressed={tool === "pin"} onClick={() => setTool("pin")} className={clsx("btn-ghost !h-8", tool === "pin" && "text-kobalt font-bold")}>
                  <Pin className="size-3.5" /> Pin
                </button>
                <button type="button" aria-pressed={tool === "rect"} onClick={() => setTool("rect")} className={clsx("btn-ghost !h-8", tool === "rect" && "text-kobalt font-bold")}>
                  <Square className="size-3.5" /> Kotak (tarik)
                </button>
                <span className="text-muted">{tool === "pin" ? "Klik di bagian yang perlu direvisi." : "Tarik untuk menandai area."}</span>
              </>
            )}
          </div>
        )}
        <div ref={areaRef} className="relative flex-1 min-h-[280px]">
          <iframe
            src={embedUrl}
            title="Pratinjau karya dari Google Drive"
            className="absolute inset-0 w-full h-full border-0"
            allow="autoplay; fullscreen"
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-presentation"
          />
          <div
            className={clsx("absolute inset-0 touch-none", editable && mode === "tandai" ? "cursor-crosshair" : "pointer-events-none")}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
          >
            {annotations.map((a, i) =>
              a.width && a.height ? (
                <div key={a.id} className="absolute border-2 rounded-sm" style={{ left: `${a.x}%`, top: `${a.y}%`, width: `${a.width}%`, height: `${a.height}%`, borderColor: a.color, background: `${a.color}22` }}>
                  <span className="absolute -top-3 -left-3 size-6 rounded-full text-[11px] font-black text-white grid place-items-center" style={{ background: a.color }}>{i + 1}</span>
                </div>
              ) : (
                <span key={a.id} className="absolute -translate-x-1/2 -translate-y-1/2 size-6 rounded-full text-[11px] font-black text-white grid place-items-center shadow" style={{ left: `${a.x}%`, top: `${a.y}%`, background: a.color }}>
                  {i + 1}
                </span>
              ),
            )}
            {drag && <div className="absolute border-2 border-dashed border-kobalt" style={{ left: `${drag.x}%`, top: `${drag.y}%`, width: `${drag.width}%`, height: `${drag.height}%` }} />}
            {draft && (
              draft.width ? (
                <div className="absolute border-2 border-dashed border-kobalt" style={{ left: `${draft.x}%`, top: `${draft.y}%`, width: `${draft.width}%`, height: `${draft.height}%` }} />
              ) : (
                <span className="absolute -translate-x-1/2 -translate-y-1/2 size-6 rounded-full bg-kobalt text-white text-[11px] font-black grid place-items-center" style={{ left: `${draft.x}%`, top: `${draft.y}%` }}>+</span>
              )
            )}
          </div>
        </div>
      </div>

      <div className="w-full lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-line bg-[var(--surface)] p-3 space-y-3 overflow-y-auto text-xs">
        <p className="font-black text-sm text-main">Koreksi ({annotations.length})</p>
        {draft && editable && (
          <div className="rounded-2xl border border-kobalt/50 p-2.5 space-y-2">
            <label className="label !mb-0" htmlFor="qc-ann-teks">Keterangan koreksi</label>
            <textarea id="qc-ann-teks" rows={2} maxLength={500} className="textarea w-full" value={teks} onChange={(e) => setTeks(e.target.value)} autoFocus />
            {type === "video" && (
              <div>
                <label className="label" htmlFor="qc-ann-waktu">Waktu di video (menit:detik, opsional)</label>
                <input id="qc-ann-waktu" className="input" placeholder="0:14" value={waktu} onChange={(e) => setWaktu(e.target.value)} />
              </div>
            )}
            {err && <p role="alert" className="text-rose-600 font-semibold">{err}</p>}
            <div className="flex gap-2">
              <button type="button" className="btn-primary !h-8" onClick={tambah}>Tambah</button>
              <button type="button" className="btn-ghost !h-8" onClick={() => { setDraft(null); setErr(""); }}>Batal</button>
            </div>
          </div>
        )}
        {annotations.length === 0 && !draft && <p className="text-muted">{editable ? "Belum ada koreksi. Pilih Tandai lalu klik di karya." : "Tidak ada penanda di putaran ini."}</p>}
        <ol className="space-y-2">
          {annotations.map((a, i) => (
            <li key={a.id} className="flex gap-2 rounded-xl border border-line p-2">
              <span className="size-5 shrink-0 rounded-full text-[10px] font-black text-white grid place-items-center" style={{ background: a.color }}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                {a.timestampFormatted && <p className="font-bold text-kobalt">{a.timestampFormatted}</p>}
                <p className="text-main break-words">{a.text}</p>
              </div>
              {editable && (
                <button type="button" aria-label={`Hapus koreksi ${i + 1}`} className="text-muted hover:text-rose-600 cursor-pointer" onClick={() => onChange(annotations.filter((x) => x.id !== a.id))}>
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ol>
        <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-kobalt font-semibold">
          <ExternalLink className="size-3.5" /> Buka di Drive
        </a>
      </div>
    </div>
  );
}
