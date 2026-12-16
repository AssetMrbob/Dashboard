"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { usePhone } from "@/lib/use-phone";

const PEEK_CARD = "fixed left-1/2 top-[max(56px,calc(env(safe-area-inset-top)+24px))] z-50 flex max-h-[75dvh] w-[calc(100vw-24px)] max-w-[440px] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-text)] shadow-[0_30px_80px_-24px_rgb(0_0_0/0.5)] outline-none font-sans";

/**
 * Form pop-up "center peek" untuk HP: kartu ringkas di tengah atas layar (tidak tertutup keyboard),
 * latar gelap, tombol Simpan dan Batal. Dipakai untuk isian singkat (tambah to-do, dll).
 */
export function PeekForm({ open, onOpenChange, title, children, submitLabel = "Simpan", busy = false, canSubmit = true, onSubmit }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  submitLabel?: string;
  busy?: boolean;
  canSubmit?: boolean;
  onSubmit: () => void | Promise<void>;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(v) => { if (!busy) onOpenChange(v); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[var(--s3-overlay,rgb(0_0_0/0.5))]" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={PEEK_CARD}
        >
          <form className="flex min-h-0 flex-col" onSubmit={(e) => { e.preventDefault(); if (canSubmit && !busy) void onSubmit(); }}>
            <div className="flex items-center justify-between gap-3 border-b border-[var(--s3-border)] px-4 py-3">
              <DialogPrimitive.Title className="text-[15px] font-bold">{title}</DialogPrimitive.Title>
              <DialogPrimitive.Close type="button" aria-label="Tutup" className="s3-focus -mr-1 grid size-9 place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]"><X className="size-5" aria-hidden /></DialogPrimitive.Close>
            </div>
            <div className="min-h-0 space-y-3 overflow-y-auto px-4 py-3">{children}</div>
            <div className="flex justify-end gap-2 border-t border-[var(--s3-border)] px-4 py-3">
              <DialogPrimitive.Close type="button" disabled={busy} className="s3-focus h-10 rounded-xl border border-[var(--s3-border)] px-4 text-[13px] font-semibold">Batal</DialogPrimitive.Close>
              <button type="submit" disabled={busy || !canSubmit} className="s3-focus h-10 rounded-xl bg-[var(--s3-action)] px-4 text-[13px] font-bold text-[var(--s3-on-action)] disabled:opacity-50">{busy ? "Menyimpan…" : submitLabel}</button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * Form yang di laptop tampil di dalam halaman, tetapi di HP dipindah ke pop-up tengah atas (center peek).
 * Isi form (termasuk tombol Simpan/Batal) tetap sama persis; hanya wadahnya yang berbeda.
 */
export function PhonePeek({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const phone = usePhone();
  if (!open) return null;
  if (!phone) return <>{children}</>;
  return (
    <DialogPrimitive.Root open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[var(--s3-overlay,rgb(0_0_0/0.5))]" />
        <DialogPrimitive.Content aria-describedby={undefined} className={PEEK_CARD}>
          <div className="flex items-center justify-between gap-3 border-b border-[var(--s3-border)] px-4 py-3">
            <DialogPrimitive.Title className="text-[15px] font-bold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close type="button" aria-label="Tutup" className="s3-focus -mr-1 grid size-9 place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]"><X className="size-5" aria-hidden /></DialogPrimitive.Close>
          </div>
          <div className="min-h-0 overflow-y-auto p-3">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
