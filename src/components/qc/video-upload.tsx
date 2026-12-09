"use client";

import { useEffect, useRef, useState } from "react";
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
}: {
  value: UploadedVideo | null;
  onChange: (v: UploadedVideo | null) => void;
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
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

  return (
    <div className="rounded-xl border border-dashed border-[var(--s3-border)] p-3 text-[12px]">
      <div className="mb-1 font-medium text-[13px]">Video untuk QC otomatis (opsional)</div>
      <p className="mb-2 text-[var(--s3-muted)]">
        Unggah video agar reviewer bisa menandai detik &amp; frame otomatis. Tetap isi link Drive di atas sebagai arsip.
        Video dihapus otomatis setelah ACC final.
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
