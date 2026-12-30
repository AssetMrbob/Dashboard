"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PhotoButton, PhotoDrafts, fotoDariTempel, tambahFoto } from "@/components/spv3/comment-photos";
import { CommentThread } from "@/components/spv3/comment-thread";
import type { MenuItem } from "@/components/spv3/comment-menu";
import { enterMengirim } from "@/components/spv3/mention-field";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { annotationTimestamp } from "@/lib/qc-annotation-visibility";
import { QC_STAGE_LABEL, type QcComment, type QcThread } from "@/lib/qc-thread";

const lengkap = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }) + " WIB";
const hapus = () => askConfirm({ title: "Hapus komentar ini?", confirmLabel: "Hapus", danger: true });

/** Kolom komentar di dasar panel; kolom yang sama dipakai untuk membalas. */
export function QcComposer({ replyTo, onCancelReply, busy, onSend }: { replyTo: QcThread | null; onCancelReply: () => void; busy: boolean; onSend: (text: string, files: File[]) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const field = useRef<HTMLTextAreaElement>(null);
  const key = replyTo?.key;
  useEffect(() => { if (!key) return; field.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); field.current?.focus({ preventScroll: true }); }, [key]);
  const add = (f: File[]) => setFiles((prev) => tambahFoto(prev, f));
  const siap = !busy && (!!text.trim() || !!files.length);
  const kirim = () => { if (siap) void onSend(text, files).then((ok) => { if (ok) { setText(""); setFiles([]); } }); };
  return <form onPaste={(e) => fotoDariTempel(e, add)} onSubmit={(e) => { e.preventDefault(); kirim(); }}>
    {replyTo && <p className="flex items-center justify-between gap-3 pt-2 text-[12.5px] text-[var(--s3-muted)]"><span className="min-w-0 truncate">Membalas <b className="font-semibold text-[var(--s3-text)]">{replyTo.author}</b></span>
      <button type="button" onClick={onCancelReply} className="s3-focus min-h-8 shrink-0 cursor-pointer rounded font-semibold hover:text-[var(--s3-text)] max-md:min-h-11">Batal</button></p>}
    <PhotoDrafts files={files} disabled={busy} onRemove={(i) => setFiles((prev) => prev.filter((_, n) => n !== i))} />
    <div className="flex items-end gap-1">
      <span className="-ml-2 grid h-12 place-items-center"><PhotoButton disabled={busy || files.length >= 4} onAdd={add} /></span>
      <textarea ref={field} rows={1} maxLength={2000} value={text} aria-label={replyTo ? `Balas komentar ${replyTo.author}` : "Tambah komentar"} placeholder={replyTo ? "Tulis balasan…" : "Tambah komentar…"} onChange={(e) => setText(e.target.value)}
        // Escape hanya melepas kolom, bukan menutup halaman QC.
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.currentTarget.blur(); } else if (enterMengirim(e)) { e.preventDefault(); kirim(); } }}
        className="comment-composer-field min-w-0 flex-1" />
      <button type="submit" disabled={!siap} className="s3-focus h-12 shrink-0 cursor-pointer rounded-md px-1 text-[14px] font-semibold text-[var(--s3-action-text)] disabled:cursor-default disabled:text-[var(--s3-muted)]">{busy && files.length ? "Mengirim…" : "Kirim"}</button>
    </div>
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
  onReply: (t: QcThread) => void;
  onAcc: (id: string, on: boolean) => void;
  onRemove: (c: QcComment) => void;
  onDeleteDraft?: (id: string) => void;
  draftFiles: Record<string, File[]>;
  onDraftFiles: (id: string, files: File[]) => void;
  canEditAnn: (t: QcThread) => boolean;
  /** null = hapus. Mengembalikan true bila tersimpan. */
  onEditAnn: (t: QcThread, text: string | null) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState<{ key: string; text: string } | null>(null);
  const editor = (t: QcThread): ReactNode => editing?.key === t.key ? <div className="mt-1 space-y-1.5">
    <textarea autoFocus rows={3} aria-label="Edit komentar QC" value={editing.text} maxLength={500} onChange={(e) => setEditing({ key: t.key, text: e.target.value })} className="s3-focus w-full rounded-lg border border-[var(--s3-line)] bg-transparent p-2 text-[14px]" />
    <div className="flex gap-2"><Button size="sm" disabled={busy || !editing.text.trim()} onClick={() => void onEditAnn(t, editing.text.trim()).then((ok) => { if (ok) setEditing(null); })}>Simpan</Button><Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Batal</Button></div>
  </div> : undefined;
  return <div className="space-y-5">{threads.map((t) => {
    const ann = t.ann, waktu = ann ? annotationTimestamp(ann) : null;
    const pinned = !!ann && ann.x >= 0 && ann.y >= 0;
    const place = ann ? [waktu, pinned ? `Titik ${t.no}` : null, ann.page ? `${ann.assetId ? "Hal." : "Slide"} ${ann.page}` : null, ann.assetId ? assetName(ann.assetId) : null].filter(Boolean).join(" · ") || "Lihat" : undefined;
    const draft = t.stage === "draft", files = draftFiles[t.key] ?? [];
    const menu: MenuItem[] = draft ? onDeleteDraft ? [{ label: "Hapus", danger: true, onClick: () => onDeleteDraft(t.key) }] : []
      : canEditAnn(t) ? [{ label: "Edit", onClick: () => setEditing({ key: t.key, text: t.text }) }, { label: "Hapus", danger: true, disabled: busy, onClick: () => void hapus().then((ok) => { if (ok) void onEditAnn(t, null); }) }]
      : t.comment?.author_id === viewerId ? [{ label: "Hapus", danger: true, disabled: busy, onClick: () => onRemove(t.comment!) }] : [];
    return <CommentThread key={t.key} busy={busy} avatarFor={avatarFor} fullDate={lengkap} active={activeId === t.key} place={place} menu={menu} editor={editor(t)}
      comment={{ id: t.key, author: t.author, authorId: draft ? viewerId : t.authorId, at: t.at, text: t.text, images: t.images, replies: t.replies.map((r) => ({ id: r.id, author: r.author_name, authorId: r.author_id, at: r.created_at, text: r.body, images: r.images,
        menu: r.author_id === viewerId ? [{ label: "Hapus", danger: true, disabled: busy, onClick: () => onRemove(r) }] : [] })) }}
      onJump={ann ? () => onSelect(t) : undefined}
      status={draft ? QC_STAGE_LABEL.draft : t.stage === "review" ? canAcc ? "Perlu dicek" : "Menunggu dicek" : undefined}
      onReply={interactive && !draft ? () => onReply(t) : undefined}
      acc={interactive && canAcc && ann && !draft ? { done: t.stage === "done", onToggle: () => onAcc(t.key, t.stage !== "done") } : undefined}
      doneText={t.stage === "done" && !(interactive && canAcc) ? "Sudah ACC" : undefined}>
      {draft && interactive && <><PhotoDrafts files={files} disabled={busy} onRemove={(i) => onDraftFiles(t.key, files.filter((_, n) => n !== i))} />
        <PhotoButton label="Tambah foto ke komentar ini" disabled={busy || files.length >= 4} onAdd={(f) => onDraftFiles(t.key, tambahFoto(files, f))} /></>}
    </CommentThread>;
  })}</div>;
}
