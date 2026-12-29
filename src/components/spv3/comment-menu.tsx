"use client";
import { useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import clsx from "clsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type MenuItem = { label: string; onClick: () => void; danger?: boolean; disabled?: boolean };

/** Tombol "···" berisi aksi yang jarang dipakai (Edit, Hapus, Riwayat). */
export function CommentMenu({ items, label = "Opsi komentar", small }: { items: MenuItem[]; label?: string; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const picked = useRef(false);
  if (!items.length) return null;
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger aria-label={label} title={label} className={clsx("s3-focus grid shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-nested)] hover:text-[var(--s3-text)] max-md:size-11", small ? "size-7" : "size-8")}>
      <MoreHorizontal className="size-[18px]" aria-hidden />
    </PopoverTrigger>
    {/* Aksi yang dipilih mengatur fokusnya sendiri (mis. kolom edit). */}
    <PopoverContent align="end" className="min-w-40 p-1.5" onCloseAutoFocus={(e) => { if (picked.current) e.preventDefault(); picked.current = false; }}>
      {items.map((m) => <button key={m.label} type="button" disabled={m.disabled} onClick={() => { picked.current = true; setOpen(false); m.onClick(); }}
        className={clsx("s3-focus flex min-h-10 w-full cursor-pointer items-center rounded-lg px-3 text-left text-[13.5px] font-medium hover:bg-[var(--s3-nested)] disabled:opacity-50 max-md:min-h-11", m.danger && "text-[var(--s3-bad)]")}>{m.label}</button>)}
    </PopoverContent>
  </Popover>;
}
