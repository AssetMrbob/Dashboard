"use client";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { CircleCheck } from "lucide-react";
import clsx from "clsx";
import { Avatar } from "@/components/ui/avatar";
import { CommentPhotos, CommentText } from "@/components/spv3/comment-photos";
import { CommentMenu, type MenuItem } from "@/components/spv3/comment-menu";
import { waktuSingkat } from "@/lib/comment-format";

export type ThreadReply = { id: string; author: string; authorId: string | null; text: string; at: string; images?: string[]; menu?: MenuItem[]; editor?: ReactNode };
const LINK = "s3-focus shrink-0 cursor-pointer rounded font-semibold hover:text-[var(--s3-text)] disabled:cursor-default disabled:opacity-50 max-md:min-h-11";

/**
 * Satu komentar ala IG/TikTok: foto, nama kecil, isi, lalu satu baris abu-abu. Tanpa kotak dan garis.
 * Dipakai naskah, QC video, dan QC grafis. Klik di mana saja pada komentar menuju bagian yang direvisi.
 */
export function CommentThread({ comment, avatarFor, fullDate, active, onJump, place, jumpNote, status, menu = [], editor, onReply, replyForm, acc, submit, doneText, busy, children }: {
  comment: ThreadReply & { replies: ThreadReply[] };
  avatarFor: (id: string | null) => string | null | undefined;
  fullDate: (iso: string) => string;
  active?: boolean;
  onJump?: () => void;
  /** Letak komentar: menit video, titik, atau kutipan naskah. */
  place?: string;
  /** Penjelasan bila bagian yang dituju sudah tidak ada. */
  jumpNote?: string;
  /** Hanya untuk keadaan yang perlu ditindak, mis. "Perlu dicek". */
  status?: string;
  menu?: MenuItem[];
  /** Pengganti isi komentar saat sedang diedit. */
  editor?: ReactNode;
  /** Kosong = tidak bisa dibalas. */
  onReply?: () => void;
  /** Form balasan di bawah komentar, untuk tampilan tanpa kolom komentar tetap di bawah panel. */
  replyForm?: ReactNode;
  /** ACC seperti tombol suka: abu-abu, hijau bila sudah. */
  acc?: { done: boolean; onToggle: () => void };
  submit?: () => void;
  doneText?: string;
  busy: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const jumlah = comment.replies.length;
  const last = useRef(jumlah);
  const terakhir = comment.replies.at(-1)?.at;
  // Balasan yang baru dikirim langsung terlihat; balasan lama yang sekadar selesai dimuat tetap terlipat.
  useEffect(() => { if (jumlah > last.current && terakhir && Date.now() - Date.parse(terakhir) < 60000) setOpen(true); last.current = jumlah; }, [jumlah, terakhir]);
  const klik = (e: MouseEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    // Pop-up foto adalah anak React tetapi bukan anak DOM, jadi kliknya diabaikan di sini.
    if (!onJump || !e.currentTarget.contains(el) || el.closest("button,a,input,textarea,form") || !window.getSelection()?.isCollapsed) return;
    onJump();
  };
  return <article onClick={klik} title={onJump ? "Klik untuk menuju bagian yang direvisi" : undefined} data-active={active || undefined}
    className={clsx("-mx-2 flex min-w-0 gap-3 rounded-xl px-2 py-1.5 transition-colors", onJump && "cursor-pointer hover:bg-[color-mix(in_srgb,var(--s3-text)_4%,transparent)]", active && "!bg-[color-mix(in_srgb,var(--s3-action)_12%,transparent)]")}>
    <Avatar name={comment.author} src={avatarFor(comment.authorId)} size={34} />
    <div className="min-w-0 flex-1">
      <div className="flex min-h-5 items-start justify-between gap-2">
        <span className="min-w-0 break-words text-[12.5px] leading-5 text-[var(--s3-muted)]">{comment.author}{status && <span className="font-semibold text-[var(--s3-action-text)]"> · {status}</span>}</span>
        {!editor && <span className="-my-1.5 max-md:-my-3"><CommentMenu items={menu} /></span>}
      </div>
      {editor ?? <CommentText text={comment.text} className="whitespace-pre-wrap break-words text-[14.5px] font-medium leading-[1.5] text-[var(--s3-text)]" />}
      <CommentPhotos images={comment.images} author={comment.author} />
      {children}
      <div className="flex min-h-8 items-center gap-x-3.5 text-[12.5px] text-[var(--s3-muted)]">
        <time dateTime={comment.at} title={fullDate(comment.at)} className="shrink-0">{waktuSingkat(comment.at)}</time>
        {place && (onJump ? <button type="button" aria-label={`Lihat bagian ini: ${place}`} onClick={onJump} className={clsx(LINK, "min-w-0 !shrink truncate text-left")}>{place}</button> : <span className="min-w-0 truncate">{place}</span>)}
        {onReply && <button type="button" onClick={onReply} className={LINK}>Balas</button>}
        {acc && <button type="button" aria-pressed={acc.done} disabled={busy} title={acc.done ? "Klik untuk membatalkan ACC" : "ACC komentar ini"} onClick={acc.onToggle}
          className={clsx(LINK, "ml-auto flex min-h-8 items-center gap-1.5", acc.done && "!text-[var(--s3-ok)]")}><CircleCheck className="size-[18px]" aria-hidden />{acc.done ? "Sudah ACC" : "ACC"}</button>}
        {submit && <button type="button" disabled={busy} onClick={submit} className={clsx(LINK, "ml-auto flex min-h-8 items-center gap-1.5 !text-[var(--s3-text)]")}><CircleCheck className="size-[18px]" aria-hidden />Sudah saya revisi</button>}
        {doneText && <span className="ml-auto shrink-0 font-semibold text-[var(--s3-ok)]">{doneText}</span>}
      </div>
      {jumpNote && <p role="status" className="pb-1 text-[12.5px] text-[var(--s3-warn)]">{jumpNote}</p>}
      {jumlah > 0 && <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={clsx(LINK, "flex min-h-8 items-center gap-3 text-[12.5px] text-[var(--s3-muted)]")}>
        <span aria-hidden className="h-px w-6 bg-[var(--s3-muted)]" />{open ? "Sembunyikan balasan" : `Lihat balasan (${jumlah})`}</button>}
      {open && comment.replies.map((r) => <div key={r.id} className="mt-2 flex min-w-0 gap-2.5">
        <Avatar name={r.author} src={avatarFor(r.authorId)} size={24} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 break-words text-[12.5px] leading-5 text-[var(--s3-muted)]">{r.author} · <time dateTime={r.at} title={fullDate(r.at)}>{waktuSingkat(r.at)}</time></span>
            {!r.editor && !!r.menu?.length && <span className="-my-1 max-md:-my-3"><CommentMenu small label="Opsi balasan" items={r.menu} /></span>}
          </div>
          {r.editor ?? <CommentText text={r.text} className="whitespace-pre-wrap break-words text-[14px] font-medium leading-[1.5]" />}
          <CommentPhotos images={r.images} author={r.author} />
        </div>
      </div>)}
      {replyForm}
    </div>
  </article>;
}
