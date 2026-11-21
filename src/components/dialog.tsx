"use client";
import { useEffect, useId, useRef } from "react";
import clsx from "clsx";
import { X } from "lucide-react";

type Variant = "center" | "drawer" | "panel";

const VARIANT: Record<Variant, string> = {
  // Kotak di tengah layar (form, pilihan template).
  center: "m-auto w-[calc(100%-2rem)] max-w-md max-h-[90dvh] rounded-2xl border border-line bg-surface shadow-xl",
  // Laci dari kiri (menu HP).
  drawer: "m-0 mr-auto h-dvh max-h-dvh w-72 max-w-[85vw] border-r border-line bg-sidebar",
  // Panel kecil di kanan atas (notifikasi).
  panel: "mt-16 mb-auto ml-auto mr-3 w-80 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-5rem)] rounded-2xl border border-line bg-surface shadow-xl",
};

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Dialog bersama memakai elemen <dialog> bawaan (showModal):
 * role dialog + aria-modal, judul tersambung (aria-labelledby), tutup dengan Esc
 * dan klik latar, fokus terkunci di dalam, lalu kembali ke tombol pemicu saat ditutup.
 */
export function Dialog({ open, onClose, title, hideTitle = false, description, variant = "center", className, children, id }: {
  open: boolean;
  onClose: () => void;
  title: string;
  hideTitle?: boolean;
  description?: React.ReactNode;
  variant?: Variant;
  className?: string;
  children: React.ReactNode;
  id?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      trigger.current = document.activeElement as HTMLElement | null;
      el.showModal();
      // Fokus ke isian pertama (atau elemen ber-autoFocus), bukan tombol tutup.
      const auto = el.querySelector<HTMLElement>("[autofocus],[data-autofocus]");
      const first = auto ?? el.querySelector<HTMLElement>(`[data-dialog-body] ${FOCUSABLE}`) ?? el.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  // Kembalikan fokus ke pemicu setiap kali dialog tertutup (termasuk saat komponen dilepas).
  useEffect(() => {
    if (!open) return;
    return () => {
      const t = trigger.current;
      trigger.current = null;
      if (t && document.contains(t)) requestAnimationFrame(() => t.focus());
    };
  }, [open]);

  function onKeyDown(e: React.KeyboardEvent<HTMLDialogElement>) {
    if (e.key !== "Tab" || !ref.current) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  return (
    <dialog
      ref={ref}
      id={id}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      className={clsx("app-dialog p-0 overflow-hidden", VARIANT[variant], className)}
      onCancel={(e) => { e.preventDefault(); closeRef.current(); }}
      onClose={() => { if (open) closeRef.current(); }}
      onKeyDown={onKeyDown}
      // Klik di latar (di luar kotak isi) menutup dialog.
      onClick={(e) => { if (e.target === e.currentTarget) closeRef.current(); }}
    >
      {open && (
        <div className={clsx("flex flex-col", variant === "drawer" ? "h-full" : "max-h-[inherit]")}>
          <div className={clsx("flex items-center justify-between gap-3 px-5 pt-4", hideTitle ? "sr-only" : "pb-1")}>
            <h2 id={titleId} className="font-bold text-[15px]">{title}</h2>
            {!hideTitle && (
              <button type="button" className="btn-ghost h-8 px-2 -mr-2" onClick={() => closeRef.current()} aria-label="Tutup">
                <X className="size-4" />
              </button>
            )}
          </div>
          {description && <p id={descId} className="px-5 text-sm text-muted">{description}</p>}
          <div data-dialog-body className={clsx("min-h-0 flex-1 overflow-y-auto", variant === "drawer" ? "flex flex-col" : "")}>{children}</div>
        </div>
      )}
    </dialog>
  );
}
