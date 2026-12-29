"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CommentPhotos, CommentText, PhotoButton, PhotoDrafts, fotoDariTempel, tambahFoto } from "@/components/spv3/comment-photos";
import { AKSI } from "@/components/spv3/comment-thread";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { waktuSingkat } from "@/lib/comment-format";
import { annotationTimestamp } from "@/lib/qc-annotation-visibility";
import { QC_STAGE_LABEL, type QcComment, type QcStage, type QcThread } from "@/lib/qc-thread";
import clsx from "clsx";

const WARNA: Record<QcStage, string> = { draft: "text-[var(--s3-muted)]", open: "text-[var(--s3-warn)]", review: "text-[var(--s3-action-text)]", done: "text-[var(--s3-ok)]", note: "text-[var(--s3-muted)]" };
const lengkap = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }) + " WIB";

/** Kolom tulis komentar dengan foto; dipakai untuk catatan umum dan balasan. */
export function QcCommentForm({ label, placeholder, busy, autoFocus, onSend }: { label: string; placeholder: string; busy: boolean; autoFocus?: boolean; onSend: (text: string, files: File[]) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const add = (f: File[]) => setFiles((prev) => tambahFoto(prev, f));
  const empty = !text.trim() && !files.length;
  return <form onPaste={(e) => fotoDariTempel(e, add)} onSubmit={(e) => { e.preventDefault(); if (empty || busy) return; void onSend(text, files).then((ok) => { if (ok) { setText(""); setFiles([]); } }); }}>
    <div className="flex items-center gap-1 border-b border-[var(--s3-line)]">
      <input aria-label={label} placeholder={placeholder} value={text} maxLength={2000} autoFocus={autoFocus} onChange={(e) => setText(e.target.value)}
        // Escape hanya melepas kolom, bukan menutup halaman QC.
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.currentTarget.blur(); } }}
        className="h-11 min-w-0 flex-1 !bg-transparent !shadow-none text-[13px] text-[var(--s3-text)] outline-none placeholder:text-[var(--s3-muted)]" />
      <PhotoButton label={`Tambah foto: ${label}`} disabled={busy || files.length >= 4} onAdd={add} />
      <button type="submit" disabled={busy || empty} className="s3-focus h-11 shrink-0 rounded-md px-1 text-[14px] font-bold text-[var(--s3-action-text)] disabled:opacity-50">{busy && files.length ? "Mengirim…" : "Kirim"}</button>
    </div>
    <PhotoDrafts files={files} disabled={busy} onRemove={(i) => setFiles((prev) => prev.filter((_, n) => n !== i))} />
  </form>;
}

export function QcCommentList({ threads, viewerId, avatarFor, activeId, interactive, busy, canAcc, assetName, onSelect, onReply, onAcc, onRemove, onDeleteDraft, draftFiles, onDraftFiles, canEditAnn, onEditAnn }: {
  threads: QcThread[];
  viewerId: string;
  avatarFor: (id: string | null) => string | null | undefined;
  activeId?: string | null;
  /** Tabel komentar tersedia: balas, foto, dan ACC per komentar aktif. */
  interactive: boolean;
  busy: boolean;
  canAcc: boolean;
  assetName: (id: string) => string | undefined;
  onSelect: (t: QcThread) => void;
  onReply: (key: string, text: string, files: File[]) => Promise<boolean>;
  onAcc: (id: string, on: boolean) => void;
  onRemove: (c: QcComment) => void;
  onDeleteDraft?: (id: string) => void;
  draftFiles: Record<string, File[]>;
  onDraftFiles: (id: string, files: File[]) => void;
  canEditAnn: (t: QcThread) => boolean;
  /** null = hapus. Mengembalikan true bila tersimpan. */
  onEditAnn: (t: QcThread, text: string | null) => Promise<boolean>;
}) {
  const [replying, setReplying] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ key: string; text: string } | null>(null);
  return <ol className="qc-comments">{threads.map((t) => {
    const ann = t.ann, waktu = ann ? annotationTimestamp(ann) : null;
    const pinned = !!ann && ann.x >= 0 && ann.y >= 0;
    const lokasi = ann ? waktu ?? (pinned ? `Titik ${t.no}` : null) : null;
    const detail = ann ? [waktu && pinned ? `Titik ${t.no}` : null, ann.page ? `Hal. ${ann.page}` : null, ann.assetId ? assetName(ann.assetId) : null].filter(Boolean).join(" · ") : "";
    const canReply = interactive && t.stage !== "draft";
    const files = draftFiles[t.key] ?? [];
    return <li key={t.key} className={clsx("flex min-w-0 gap-2.5 border-b border-[var(--s3-line)] px-1.5 py-2.5", activeId === t.key && "rounded-lg bg-[var(--s3-nested)]")}>
      <Avatar name={t.author} src={avatarFor(t.stage === "draft" ? viewerId : t.authorId)} size={26} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 text-[12.5px] leading-5">
          <strong className="break-words">{t.author}</strong>
          <time dateTime={t.at} title={lengkap(t.at)} className="text-xs text-[var(--s3-muted)]">{waktuSingkat(t.at)}</time>
          <span className={clsx("ml-auto text-[12px] font-semibold", WARNA[t.stage])}>{QC_STAGE_LABEL[t.stage]}</span>
          {editing?.key !== t.key && (canEditAnn(t) || t.comment?.author_id === viewerId) && <details className="script-revision-menu self-center"><summary aria-label="Opsi komentar" title="Opsi komentar">···</summary><div className="script-revision-menu-content"><div className="flex">
            {canEditAnn(t) && <Button size="sm" variant="ghost" onClick={() => setEditing({ key: t.key, text: t.text })}>Edit</Button>}
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (t.comment) onRemove(t.comment); else void askConfirm("Hapus komentar ini?").then((ok) => { if (ok) void onEditAnn(t, null); }); }}>Hapus</Button>
          </div></div></details>}
        </div>
        {editing?.key === t.key ? <div className="mt-1 space-y-1.5">
          <textarea aria-label="Edit komentar QC" value={editing.text} maxLength={500} onChange={(e) => setEditing({ key: t.key, text: e.target.value })} className="s3-focus w-full rounded-lg border border-[var(--s3-line)] bg-[var(--s3-card)] p-2 text-[14px]" />
          <div className="flex gap-2"><Button size="sm" disabled={busy || !editing.text.trim()} onClick={() => void onEditAnn(t, editing.text.trim()).then((ok) => { if (ok) setEditing(null); })}>Simpan</Button><Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Batal</Button></div>
        </div> : <div className="mt-0.5 text-[13px] leading-[1.5]">
          {ann && <button type="button" aria-label={`Lihat komentar di karya${lokasi ? `: ${lokasi}` : ""}`} onClick={() => onSelect(t)} className="s3-focus mr-1.5 rounded font-bold text-[var(--s3-action-text)] hover:underline">{lokasi ?? "Lihat"}</button>}
          <CommentText text={t.text} className="inline whitespace-pre-wrap break-words" />
        </div>}
        {detail && <p className="mt-0.5 break-words text-xs text-[var(--s3-muted)]">{detail}</p>}
        <CommentPhotos images={t.images} author={t.author} />
        {t.replies.map((r) => <div key={r.id} className="mt-1.5 flex gap-2 text-[12.5px] leading-5">
          <Avatar name={r.author_name} src={avatarFor(r.author_id)} size={20} />
          <div className="min-w-0 flex-1">
            <strong>{r.author_name}</strong> <time dateTime={r.created_at} title={lengkap(r.created_at)} className="text-xs text-[var(--s3-muted)]">{waktuSingkat(r.created_at)}</time>
            <CommentText text={r.body} className="whitespace-pre-wrap break-words text-[13px]" />
            <CommentPhotos images={r.images} author={r.author_name} />
          </div>
          {r.author_id === viewerId && <button type="button" aria-label="Hapus balasan" title="Hapus balasan" disabled={busy} onClick={() => onRemove(r)} className="s3-focus grid size-7 shrink-0 place-items-center rounded-md text-[var(--s3-muted)] hover:text-[var(--s3-bad)]"><Trash2 className="size-3.5" aria-hidden /></button>}
        </div>)}
        {t.stage === "draft" ? <>
          <PhotoDrafts files={files} disabled={busy} onRemove={(i) => onDraftFiles(t.key, files.filter((_, n) => n !== i))} />
          <div className="flex items-center gap-1">
            {interactive && <PhotoButton label="Tambah foto ke komentar ini" disabled={busy || files.length >= 4} onAdd={(f) => onDraftFiles(t.key, tambahFoto(files, f))} />}
            {onDeleteDraft && <div className="script-comment-links"><button type="button" onClick={() => onDeleteDraft(t.key)}>Hapus</button></div>}
          </div>
        </> : <div className="flex items-center gap-2">
          <div className="script-comment-links flex-1">
            {canReply && <button type="button" aria-expanded={replying === t.key} onClick={() => setReplying((k) => k === t.key ? null : t.key)}>Balas</button>}
            {interactive && canAcc && ann && t.stage === "done" && <button type="button" disabled={busy} onClick={() => onAcc(t.key, false)}>Batalkan ACC</button>}
          </div>
          {interactive && canAcc && ann && t.stage !== "done" && <Button className={AKSI} disabled={busy} onClick={() => onAcc(t.key, true)}>ACC</Button>}
        </div>}
        {canReply && replying === t.key && <QcCommentForm autoFocus label={`Balas komentar ${t.author}`} placeholder={canAcc && t.stage === "review" ? "Masih kurang? Tulis di sini…" : "Tulis balasan…"} busy={busy}
          onSend={async (text, f) => { const ok = await onReply(t.key, text, f); if (ok) setReplying(null); return ok; }} />}
      </div>
    </li>;
  })}</ol>;
}
