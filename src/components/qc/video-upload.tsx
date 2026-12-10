"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CloudUpload, FileVideo, Trash2, Video } from "lucide-react";
import { QC_VIDEO_MAX_BYTES, videoExt } from "@/lib/qc-video-key";

export type UploadedVideo = { key: string; name: string; size: number };

const mb = (n: number) => (n / 1024 / 1024 >= 100 ? Math.round(n / 1024 / 1024) : (n / 1024 / 1024).toFixed(1)) + " MB";

/**
 * Unggah video QC langsung dari browser ke Cloudflare R2 (link bertanda tangan dari server).
 * Link Google Drive tetap diisi di form sebagai arsip; video ini hanya untuk pemutar Auto-Sync.
 */
export function QcVideoUpload({
  value,
  onChange,
  onBusyChange,
  disabled,
  panel = false,
}: {
  value: UploadedVideo | null;
  onChange: (v: UploadedVideo | null) => void;
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
  /** Presentation only; the existing upload handlers are shared. */
  panel?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const busy = progress !== null;

  useEffect(() => () => xhr.current?.abort(), []);
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);

  const start = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    if (!videoExt(file.name)) return setError("Format video harus .mp4, .mov, .m4v, atau .webm.");
    if (file.size > QC_VIDEO_MAX_BYTES) return setError("Video maksimal 2 GB.");
    setProgress(0);
    onChange(null);
    try {
      const res = await fetch("/api/qc/video-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size }),
      });
      const j = (await res.json().catch(() => ({}))) as { key?: string; url?: string; contentType?: string; error?: string };
      if (!res.ok || !j.key || !j.url || !j.contentType) throw new Error(j.error || "Gagal menyiapkan unggahan.");
      await new Promise<void>((resolve, reject) => {
        const req = new XMLHttpRequest();
        xhr.current = req;
        req.open("PUT", j.url!);
        req.setRequestHeader("Content-Type", j.contentType!);
        req.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)); };
        req.onload = () => (req.status >= 200 && req.status < 300 ? resolve() : reject(new Error(`Unggahan ditolak (${req.status}). Coba lagi.`)));
        req.onerror = () => reject(new Error("Koneksi terputus saat mengunggah. Coba lagi."));
        req.onabort = () => reject(new Error("Unggahan dibatalkan."));
        req.send(file);
      });
      onChange({ key: j.key, name: file.name, size: file.size });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unggahan gagal.");
    } finally {
      xhr.current = null;
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  };

  if (panel) {
    return (
      <div>
        <div className="mb-2 text-[13px] font-semibold">Video karya <span className="text-[var(--s3-action-text)]">*</span></div>
        <div className="rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)]">
          <div className="flex items-center gap-3 border-b border-[var(--s3-border)] px-3.5 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--s3-brand-border)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]"><Video className="size-4" aria-hidden /></span>
            <span className="text-[13px] font-semibold">Unggah video</span>
          </div>
          <div className="space-y-2.5 p-3.5">
            {value && !busy ? (
              <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--s3-soft)] text-[var(--s3-action-text)]"><FileVideo className="size-5" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold" title={value.name}>{value.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--s3-muted)]">{mb(value.size)} <span aria-hidden>·</span><span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-3.5" aria-hidden />Terunggah</span></div>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  <button type="button" disabled={disabled} onClick={() => input.current?.click()} className="s3-focus h-9 rounded-lg px-2.5 font-semibold text-[var(--s3-action-text)] hover:bg-[var(--s3-soft)] disabled:opacity-50">Ganti</button>
                  <button type="button" disabled={disabled} onClick={() => onChange(null)} aria-label="Hapus video" className="s3-focus grid size-9 place-items-center rounded-lg border border-[var(--s3-border)] hover:bg-[var(--s3-soft)] disabled:opacity-50"><Trash2 className="size-4" aria-hidden /></button>
                </div>
              </div>
            ) : busy ? (
              <div className="space-y-3 rounded-xl border border-[var(--s3-brand-border)] bg-[var(--s3-soft)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span role="status" className="flex items-center gap-2 text-[13px] font-medium"><CloudUpload className="size-5 text-[var(--s3-action-text)]" aria-hidden />Mengunggah… {progress}%</span>
                  <button type="button" onClick={() => xhr.current?.abort()} className="s3-focus rounded-lg px-2 py-1 hover:bg-[var(--s3-nested)]">Batal</button>
                </div>
                <div role="progressbar" aria-label="Progres unggah video" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress ?? 0} className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--s3-nested)]">
                  <div className="h-full rounded-full bg-[var(--s3-action)] transition-[width] motion-reduce:transition-none" style={{ width: `${progress}%` }} />
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={disabled}
                onClick={() => input.current?.click()}
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = disabled ? "none" : "copy"; }}
                onDrop={(e) => { e.preventDefault(); if (!disabled) void start(e.dataTransfer.files?.[0]); }}
                className="s3-focus flex w-full flex-wrap items-center gap-3 rounded-xl border border-dashed border-[var(--s3-brand-border)] bg-[var(--s3-soft)] p-3.5 text-left transition-colors hover:bg-[var(--s3-nested)] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-nowrap"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--s3-brand-border)] bg-[var(--s3-card)] text-[var(--s3-action-text)]"><CloudUpload className="size-5" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold">Tarik &amp; lepas video di sini</span>
                  <span className="mt-1 block text-[11px] text-[var(--s3-muted)]">MP4, MOV, M4V, WEBM · Maks. 2 GB</span>
                </span>
                <span className="ml-auto shrink-0 rounded-lg bg-[var(--s3-action)] px-3 py-2.5 text-[12px] font-semibold text-[var(--s3-on-action)]">Pilih video</span>
              </button>
            )}
            <p className="text-[11px] leading-relaxed text-[var(--s3-muted)]">Video dihapus otomatis setelah ACC final.</p>
            {error && <p role="alert" className="font-semibold text-rose-600">{error}</p>}
            <input ref={input} type="file" accept="video/*,.mp4,.mov,.m4v,.webm" className="hidden" aria-label="Pilih video untuk QC" onChange={(e) => void start(e.currentTarget.files?.[0])} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-dashed border-[var(--s3-border)] p-3 text-[12px]">
      <div className="mb-1 font-medium text-[13px]">Video karya *</div>
      <p className="mb-2 text-[var(--s3-muted)]">
        Unggah video agar reviewer bisa menandai detik &amp; frame otomatis.
        Video dihapus otomatis setelah ACC final, jadi simpan hasil akhirnya di arsipmu sendiri.
      </p>
      {value && !busy ? (
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate font-semibold text-emerald-600">✓ {value.name} · {mb(value.size)}</span>
          <button type="button" disabled={disabled} onClick={() => onChange(null)} className="s3-focus shrink-0 rounded-lg px-2 py-1 hover:bg-[var(--s3-soft)]">Hapus</button>
        </div>
      ) : busy ? (
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span>Mengunggah… {progress}%</span>
            <button type="button" onClick={() => xhr.current?.abort()} className="s3-focus rounded-lg px-2 py-1 hover:bg-[var(--s3-soft)]">Batal</button>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--s3-soft)]">
            <div className="h-full rounded-full bg-[var(--s3-action)] transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      ) : (
        <button type="button" disabled={disabled} onClick={() => input.current?.click()} className="s3-focus h-9 rounded-xl border border-[var(--s3-border)] px-3 font-medium hover:bg-[var(--s3-soft)]">
          Pilih video…
        </button>
      )}
      {error && <p role="alert" className="mt-2 font-semibold text-rose-600">{error}</p>}
      <input ref={input} type="file" accept="video/*,.mp4,.mov,.m4v,.webm" className="hidden" aria-label="Pilih video untuk QC" onChange={(e) => void start(e.currentTarget.files?.[0])} />
    </div>
  );
}
