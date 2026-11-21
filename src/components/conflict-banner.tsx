"use client";
import { RotateCw } from "lucide-react";

/** Pemberitahuan bentrok edit: simpan otomatis sudah dihentikan. */
export function ConflictBanner({ onReload }: { onReload: () => void }) {
  return (
    <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-kunyit/40 bg-kunyit-soft px-4 py-3 text-sm text-kunyit-text">
      <span className="flex-1 min-w-48 font-medium">Halaman ini baru diubah orang lain. Muat ulang untuk melihat versi terbaru.</span>
      <button type="button" className="btn-outline text-main" onClick={onReload}><RotateCw className="size-4" />Muat ulang</button>
    </div>
  );
}
