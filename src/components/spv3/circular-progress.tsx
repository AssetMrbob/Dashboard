"use client";

import { motion, useReducedMotion } from "motion/react";
import { Hint } from "@/components/ui/tooltip";
import { EASE } from "./motion";

/**
 * Cincin progres satu warna (SVG ringan). Pembilang/penyebut/persen muncul di tooltip.
 * Dipakai untuk "laporan terkirim" dan indikator kecil di kartu angka.
 */
export function CircularProgress({
  value, total, size = 140, stroke = 10, label, center, hint = true, color = "var(--s3-brand)",
}: { value: number; total: number; size?: number; stroke?: number; label?: string; center?: React.ReactNode; hint?: boolean; color?: string }) {
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = total ? Math.min(1, value / total) : 0;
  const pct = Math.round(frac * 100);
  const ring = (
    <span role="img" aria-label={`${label ?? "Progres"}: ${value} dari ${total} (${pct}%)`} className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} tabIndex={hint ? 0 : undefined}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--s3-track)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? c * (1 - frac) : c }}
          animate={{ strokeDashoffset: c * (1 - frac) }}
          transition={{ duration: reduce ? 0 : 0.9, ease: EASE }}
        />
      </svg>
      {center ? <span className="relative grid place-items-center text-center">{center}</span> : null}
    </span>
  );
  if (!hint) return ring;
  return <Hint label={<span><strong>{value} dari {total}</strong> · {pct}%{label ? <span className="block text-[var(--s3-muted)]">{label}</span> : null}</span>}>{ring}</Hint>;
}
