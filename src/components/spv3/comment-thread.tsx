"use client";
import { useId, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CommentPhotos, CommentText } from "@/components/spv3/comment-photos";
import { statusKoreksi, waktuSingkat, type StatusStage as Stage } from "@/lib/comment-format";

export type ThreadReply = { id: string; author: string; authorId: string; text: string; at: string; images?: string[] };
/** Tombol aksi kecil di kanan; di HP tetap cukup besar untuk jari. */
export const AKSI = "h-8 shrink-0 rounded-lg px-3.5 text-[12.5px] max-md:h-11";

/** Komentar koreksi naskah ala YouTube/IG: foto, nama, waktu, isi, Balas, balasan menjorok, lalu satu tombol aksi. */
export function CommentThread({ comment, stage, label, quote, links, reviewer, busy, avatarFor, fullDate, menu, editor, comparison, canReply, onReply, replyForm, onJump, jumpAlways, onAcc, onSubmit, onReopen }: {
  comment: ThreadReply & { replies: ThreadReply[] };
  /** Kosong untuk catatan umum; pakai `label`. */
  stage?: Stage;
  label?: string;
  /** Potongan naskah yang dikomentari; klik untuk menuju ke sana. */
  quote?: string;
  links?: ReactNode;
  reviewer: boolean;
  busy: boolean;
  avatarFor: (id: string) => string | null | undefined;
  fullDate: (iso: string) => string;
  menu?: ReactNode;
  /** Pengganti isi komentar saat sedang diedit. */
  editor?: ReactNode;
  comparison?: ReactNode;
  canReply: boolean;
  /** Mengembalikan true bila balasan tersimpan. */
  onReply: () => Promise<boolean>;
  replyForm: ReactNode;
  onJump?: () => void;
  /** Panel tidak sejajar dengan naskah (HP/panel kalender), jadi tautan ke naskah selalu tampil. */
  jumpAlways?: boolean;
  onAcc?: () => void;
  onSubmit?: () => void;
  onReopen?: () => void;
}) {
  const [replying, setReplying] = useState(false);
  const [diff, setDiff] = useState(false);
  const diffId = useId();
  return <div className="flex min-w-0 gap-2.5">
    <Avatar name={comment.author} src={avatarFor(comment.authorId)} size={26} />
    <div className="min-w-0 flex-1">
      <div className="flex items-start gap-1">
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 text-[12.5px] leading-5">
          <strong className="break-words">{comment.author}</strong>
          <time dateTime={comment.at} title={fullDate(comment.at)} className="text-xs text-[var(--s3-muted)]">{waktuSingkat(comment.at)}</time>
          <span className="script-revision-status ml-auto" data-stage={stage}>{stage ? statusKoreksi(stage, reviewer) : label}</span>
        </div>
        {menu}
      </div>
      {quote && onJump && <button type="button" title="Lihat di naskah" aria-label={`Lihat di naskah: ${quote}`} onClick={onJump} className="s3-focus block min-h-5 max-w-full truncate rounded text-left text-[12px] leading-5 text-[var(--s3-action-text)] hover:underline max-md:min-h-11">“{quote.replace(/\s+/g, " ")}”</button>}
      {editor ?? <CommentText text={comment.text} className="whitespace-pre-wrap break-words text-[13px] leading-[1.5]" />}
      <CommentPhotos images={comment.images} author={comment.author} />
      {comment.replies.map((r) => <div key={r.id} className="mt-1.5 flex gap-2 pb-1 text-[13px] leading-5">
        <Avatar name={r.author} src={avatarFor(r.authorId)} size={20} />
        <div className="min-w-0 flex-1">
          <strong>{r.author}</strong> <time dateTime={r.at} title={fullDate(r.at)} className="text-xs text-[var(--s3-muted)]">{waktuSingkat(r.at)}</time>
          <CommentText text={r.text} className="whitespace-pre-wrap break-words text-[13px]" />
          <CommentPhotos images={r.images} author={r.author} />
        </div>
      </div>)}
      <div className="flex items-center gap-1">
        <div className="script-comment-links flex-1">
          {canReply && <button type="button" aria-expanded={replying} onClick={() => setReplying((v) => !v)}>Balas</button>}
          {comparison && <button type="button" aria-expanded={diff} aria-controls={diffId} onClick={() => setDiff((v) => !v)}>{diff ? "Tutup perubahan" : "Lihat perubahan"}</button>}
          {onJump && !quote && <button type="button" className={jumpAlways ? undefined : "xl:hidden"} onClick={onJump}>Lihat di naskah</button>}
          {onReopen && <button type="button" disabled={busy} onClick={onReopen}>Batalkan ACC</button>}
          {links}
        </div>
        {onAcc && <Button className={AKSI} disabled={busy} onClick={onAcc}>ACC</Button>}
        {onSubmit && <Button className={AKSI} disabled={busy} onClick={onSubmit}>Sudah saya revisi</Button>}
      </div>
      <div id={diffId} hidden={!diff} className="pb-2">{diff && comparison}</div>
      {canReply && replying && <form className="mt-1" onSubmit={(e) => { e.preventDefault(); void onReply().then((ok) => { if (ok) setReplying(false); }); }}>{replyForm}</form>}
    </div>
  </div>;
}
