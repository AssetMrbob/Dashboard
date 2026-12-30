"use client";
import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { StorageImage } from "@/components/storage-image";
import { ALLOWED_IMAGE_TYPES } from "@/lib/upload";
import { isHeicFile, siapkanFoto } from "@/lib/heic";
import { pesanError } from "@/lib/errors";
import { pecahTautan } from "@/lib/comment-format";

export const MAX_FOTO = 4;
/** Gabungkan foto baru, hanya tipe gambar yang diterima dan maksimal 4. */
export const tambahFoto = (lama: File[], baru: File[]) =>
  [...lama, ...baru.filter((f) => (ALLOWED_IMAGE_TYPES as readonly string[]).includes(f.type))].slice(0, MAX_FOTO);
/** Foto hasil tempel (Ctrl/Cmd+V), mis. tangkapan layar. */
export function fotoDariTempel(e: ClipboardEvent, onAdd: (files: File[]) => void) {
  const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/") || isHeicFile(f));
  if (!files.length) return;
  e.preventDefault();
  if (files.some(isHeicFile)) void siapkanFoto(files).then(onAdd).catch(() => {}); else onAdd(files);
}

export function PhotoButton({ onAdd, disabled, label = "Tambah foto" }: { onAdd: (files: File[]) => void; disabled?: boolean; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState("");
  const pilih = async (files: File[]) => {
    setError("");
    if (!files.some(isHeicFile)) return onAdd(files);
    setConverting(true);
    try { onAdd(await siapkanFoto(files)); } catch (e) { setError(pesanError(e)); } finally { setConverting(false); }
  };
  return <span className="relative inline-grid">
    <button type="button" aria-label={converting ? "Menyiapkan foto" : label} title={converting ? "Menyiapkan foto…" : label} aria-busy={converting} disabled={disabled || converting} onClick={() => input.current?.click()}
      className="s3-focus grid size-9 shrink-0 place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-nested)] hover:text-[var(--s3-text)] disabled:opacity-50">{converting ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : <ImagePlus className="size-[18px]" aria-hidden />}</button>
    <input ref={input} type="file" hidden multiple tabIndex={-1} accept={[...ALLOWED_IMAGE_TYPES, "image/heic", "image/heif", ".heic", ".heif"].join(",")}
      onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (files.length) void pilih(files); }} />
    {error && <span role="alert" className="absolute bottom-full left-0 z-10 w-56 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--s3-bad)] shadow-lg">{error}</span>}
  </span>;
}

/** Pratinjau foto yang belum dikirim. */
export function PhotoDrafts({ files, onRemove, disabled }: { files: File[]; onRemove: (index: number) => void; disabled?: boolean }) {
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  if (!files.length) return null;
  return <div className="mt-2 flex flex-wrap gap-2">{urls.map((url, i) => <div key={url} className="relative">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={url} alt={`Foto ${i + 1} belum dikirim`} className="size-16 rounded-lg object-cover" />
    <button type="button" aria-label={`Hapus foto ${i + 1}`} disabled={disabled} onClick={() => onRemove(i)}
      className="s3-focus absolute -right-2 -top-2 grid size-6 place-items-center rounded-full border border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-text)]"><X className="size-3.5" aria-hidden /></button>
  </div>)}</div>;
}

/** Foto yang sudah terkirim; klik untuk memperbesar. */
export function CommentPhotos({ images, author }: { images?: string[]; author: string }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(0);
  if (!images?.length) return null;
  return <>
    <div className="mt-2 flex flex-wrap gap-2">{images.map((src, i) => <button key={src} type="button" aria-label={`Perbesar foto ${i + 1} dari ${author}`}
      onClick={() => { setShown(i); setOpen(true); }} className="s3-focus overflow-hidden rounded-lg">
      <StorageImage src={src} alt={`Foto ${i + 1} dari ${author}`} className={images.length === 1 ? "block h-36 max-w-full object-cover" : "block size-20 object-cover"}
        fallback={<span className="grid h-20 w-24 place-items-center bg-[var(--s3-nested)] p-2 text-[11px] text-[var(--s3-muted)]">Foto tidak bisa dimuat</span>} />
    </button>)}</div>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent open={open} size="lg" title={`Foto dari ${author}`} solidOverlay>
      <div className="grid min-h-0 flex-1 place-items-center overflow-auto p-3"><StorageImage src={images[shown]} alt={`Foto dari ${author}`} className="max-h-[75dvh] max-w-full object-contain" /></div>
    </DialogContent></Dialog>
  </>;
}

/** Teks komentar dengan tautan yang bisa diklik (Drive, video, dll.). */
export function CommentText({ text, className }: { text: string; className?: string }) {
  if (!text) return null;
  return <p className={className}>{pecahTautan(text).map((p, i) => p.href
    ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="[overflow-wrap:anywhere] text-[var(--s3-action-text)] underline underline-offset-2">{p.text}</a>
    : p.text)}</p>;
}
