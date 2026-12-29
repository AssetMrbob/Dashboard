export const QC_SEEK_STEP = 5;

export type QcVideoShortcut = "toggle" | "back" | "forward";
type KeyInfo = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

/** Spasi = putar/jeda, panah kiri/kanan = mundur/maju. Kombinasi dengan tombol lain dibiarkan untuk browser. */
export function qcVideoShortcut(e: KeyInfo): QcVideoShortcut | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null;
  if (e.key === " ") return "toggle";
  if (e.key === "ArrowLeft") return "back";
  if (e.key === "ArrowRight") return "forward";
  return null;
}

/** Detik tujuan, tidak pernah keluar dari awal/akhir video. */
export function qcSeekTarget(current: number, duration: number, direction: "back" | "forward"): number {
  const next = current + (direction === "back" ? -QC_SEEK_STEP : QC_SEEK_STEP);
  return Math.max(0, Math.min(next, duration));
}
