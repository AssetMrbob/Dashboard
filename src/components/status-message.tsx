"use client";
import clsx from "clsx";
import { X } from "lucide-react";

/**
 * Area pesan singkat (gagal/berhasil). Selalu dirender supaya pembaca layar
 * mengumumkan perubahan isinya (role="status", aria-live="polite").
 */
export function StatusMessage({ message, tone = "error", onClose, className }: {
  message: string; tone?: "error" | "info"; onClose?: () => void; className?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={clsx(!message && "sr-only", className)}>
      {message && (
        <div className={clsx("flex items-start gap-2 rounded-xl px-3 py-2 text-sm",
          tone === "error" ? "bg-merah-soft text-merah" : "bg-kobalt-soft text-kobalt")}>
          <span className="flex-1 py-0.5">{message}</span>
          {onClose && (
            <button type="button" className="btn-ghost h-7 px-1.5 -my-0.5 text-current" onClick={onClose} aria-label="Tutup pesan">
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
