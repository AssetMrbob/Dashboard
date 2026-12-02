"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

/** Angka naik dari 0 ke nilai akhir SEKALI saat muncul (tidak diputar ulang saat scroll/hover). */
export function useCountUp(target: number, duration = 900) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);
  return reduce ? target : v;
}

export function CountUp({ value, suffix = "", decimals = 0 }: { value: number; suffix?: string; decimals?: number }) {
  const v = useCountUp(value);
  return <span className="s3-tnum">{v.toLocaleString("id-ID", { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}{suffix}</span>;
}
