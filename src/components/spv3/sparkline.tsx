"use client";

import { motion, useReducedMotion } from "motion/react";

/** Garis tren kecil (SVG ringan). Skala dari 0 supaya tidak membesar-besarkan perubahan kecil. */
export function Sparkline({ values, width = 72, height = 30 }: { values: number[]; width?: number; height?: number }) {
  const reduce = useReducedMotion();
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  const d = values.map((v, i) => `${i ? "L" : "M"}${(i * step).toFixed(1)} ${(height - 2 - (v / max) * (height - 4)).toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="overflow-visible">
      <motion.path d={d} fill="none" stroke="var(--s3-brand)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : 0.9 }} />
    </svg>
  );
}
