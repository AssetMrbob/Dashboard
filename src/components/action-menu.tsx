"use client";
import { useEffect, useId, useRef, useState } from "react";
import clsx from "clsx";
import { MoreHorizontal } from "lucide-react";

export type MenuAction = { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean };

/** Menu "⋯" berisi aksi bertulisan (dipakai di HP sebagai pengganti deretan tombol ikon). */
export function ActionMenu({ label, actions, className }: { label: string; actions: MenuAction[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    wrap.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')?.focus();
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); button.current?.focus(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(wrap.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  }

  return (
    <div ref={wrap} className={clsx("relative", className)} onKeyDown={onKeyDown}>
      <button ref={button} type="button" className="btn-ghost h-9 px-2" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(!open)}>
        <MoreHorizontal className="size-5" aria-hidden />
      </button>
      {open && (
        <div id={id} role="menu" aria-label={label} className="absolute right-0 top-full mt-1 z-30 min-w-48 card p-1 shadow-lg shadow-black/10">
          {actions.map((a) => (
            <button key={a.label} type="button" role="menuitem" disabled={a.disabled}
              onClick={() => { setOpen(false); button.current?.focus(); a.onSelect(); }}
              className={clsx("w-full text-left flex items-center h-11 px-3 rounded-lg text-sm font-medium hover:bg-sunken focus:bg-sunken outline-none cursor-pointer disabled:opacity-50",
                a.danger && "text-merah")}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
