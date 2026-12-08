"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE, DUR } from "@/components/spv3/motion";

/**
 * Dialog shadcn/ui yang diubah menjadi modal analitis besar di tengah layar.
 * Radix mengurus fokus, Escape, kunci scroll latar, dan pengembalian fokus.
 * Ukuran: lg (laptop 80vw), xl (88vw). Tablet 94vw, HP layar penuh dengan safe area.
 */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

const SIZE = {
  lg: "md:w-[94vw] md:max-h-[94dvh] lg:w-[80vw] lg:max-h-[90dvh] lg:max-w-[1180px]",
  xl: "md:w-[94vw] md:max-h-[94dvh] lg:w-[88vw] lg:max-h-[90dvh] lg:max-w-[1440px]",
} as const;

export function DialogContent({
  open,
  size = "xl",
  title,
  description,
  className,
  children,
  onCloseAutoFocus,
  solidOverlay = false,
  bare = false,
  actions,
}: {
  /** Gaya halaman Notion: judul hanya untuk pembaca layar, header tipis berisi aksi + tombol tutup; isi mengatur judulnya sendiri. */
  bare?: boolean;
  /** Aksi kecil di kiri atas (mode bare), mis. tombol buka halaman penuh. */
  actions?: React.ReactNode;
  onCloseAutoFocus?: () => void;
  /** Latar gelap polos tanpa blur (lebih mudah dibaca). */
  solidOverlay?: boolean;
  open: boolean;
  size?: keyof typeof SIZE;
  title: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <DialogPrimitive.Portal forceMount>
          <DialogPrimitive.Overlay asChild forceMount>
            <motion.div
              className={solidOverlay ? "fixed inset-0 z-50 bg-[var(--s3-overlay)]" : "fixed inset-0 z-50 bg-[var(--s3-overlay)] backdrop-blur-[7px]"}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : DUR.modal }}
            />
          </DialogPrimitive.Overlay>
          <div className="fixed inset-0 z-50 grid place-items-center md:p-4 pointer-events-none">
            <DialogPrimitive.Content asChild forceMount onCloseAutoFocus={(e) => { if (onCloseAutoFocus) { e.preventDefault(); onCloseAutoFocus(); } }}>
              <motion.div
                className={cn(
                  "s3-glass-overlay pointer-events-auto flex flex-col overflow-hidden bg-[var(--s3-card)] text-[var(--s3-text)] font-sans outline-none",
                  "w-screen h-[100dvh] rounded-none md:h-auto md:rounded-[20px] md:border md:border-[var(--s3-border)] shadow-[0_30px_80px_-24px_rgb(0_0_0/0.45)]",
                  "pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] md:pt-0 md:pb-0",
                  SIZE[size],
                  className
                )}
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={{ duration: reduce ? 0 : DUR.modal, ease: EASE }}
              >
                {bare ? (
                <div className="flex items-center justify-between gap-2 px-3 pt-3 md:px-4">
                  <div className="flex min-w-0 items-center gap-1">{actions}</div>
                  <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
                  <DialogPrimitive.Description className="sr-only">{description ?? "Detail"}</DialogPrimitive.Description>
                  <DialogPrimitive.Close className="s3-focus grid size-10 shrink-0 place-items-center rounded-xl text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)] cursor-pointer" aria-label="Tutup">
                    <X className="size-5" aria-hidden />
                  </DialogPrimitive.Close>
                </div>
                ) : (
                <div className="flex items-start justify-between gap-4 border-b border-[var(--s3-border)] px-5 py-4 md:px-7 md:py-5 pl-[max(1.25rem,env(safe-area-inset-left))]">
                  <div className="min-w-0">
                    <DialogPrimitive.Title className="m-0 text-[20px] font-bold tracking-tight">{title}</DialogPrimitive.Title>
                    {description ? (
                      <DialogPrimitive.Description className="mt-1 text-[13px] text-[var(--s3-muted)]">{description}</DialogPrimitive.Description>
                    ) : (
                      <DialogPrimitive.Description className="sr-only">Detail analitis</DialogPrimitive.Description>
                    )}
                  </div>
                  <DialogPrimitive.Close
                    className="s3-focus grid size-11 shrink-0 place-items-center rounded-xl text-[var(--s3-text)] hover:bg-[var(--s3-soft)] cursor-pointer"
                    aria-label="Tutup"
                  >
                    <X className="size-5" aria-hidden />
                  </DialogPrimitive.Close>
                </div>
                )}
                <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", bare ? "px-5 pb-10 pt-2 md:px-10" : "px-5 py-5 md:px-7 md:py-6")}>{children}</div>
              </motion.div>
            </DialogPrimitive.Content>
          </div>
        </DialogPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}
