"use client";

import { useEffect, useState } from "react";
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { EASE } from "./motion";

const polar = (r: number, degrees: number) => {
  const a = degrees * Math.PI / 180;
  return { x: 150 + r * Math.cos(a), y: 135 + r * Math.sin(a) };
};
const arc = (r: number, start: number, end: number) => {
  const p = polar(r, start), q = polar(r, end);
  return `M ${p.x} ${p.y} A ${r} ${r} 0 ${end - start > 180 ? 1 : 0} 1 ${q.x} ${q.y}`;
};
const fmt = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Owner-approved 4s gauge. Motion value retains its current position when interrupted.
 * Scale ends at 120 visually; the displayed score is never capped.
 */
export function KpiGauge({ score, hasData = true }: { score: number; hasData?: boolean }) {
  const target = Number.isFinite(score) ? Math.max(0, score) : 0;
  const reduce = useReducedMotion();
  const value = useMotionValue(0);
  const [animated, setAnimated] = useState(0);
  useMotionValueEvent(value, "change", setAnimated);
  useEffect(() => {
    if (reduce || !hasData) { value.set(hasData ? target : 0); return; }
    const controls = animate(value, target, { duration: 4, ease: EASE });
    return () => controls.stop();
  }, [target, value, reduce, hasData]);
  const shown = reduce ? target : animated;
  const angle = 135 + Math.min(100, shown) * 2.4 + Math.min(20, Math.max(0, shown - 100)) * 1.5;
  const tip = polar(76, angle), tail = polar(10, angle + 180);
  const overEnd = Math.max(380, Math.min(405, angle));
  return (
    <svg role="img" aria-label={hasData ? `Skor KPI ${fmt(target)} dari target 100` : "Belum ada indikator KPI"} viewBox="0 0 300 235" className="mx-auto block h-auto w-full max-w-[300px]">
      <path d={arc(100, 135, 375)} fill="none" stroke="var(--s3-track)" strokeWidth="10" strokeLinecap="round" />
      {shown > 0 && <path d={arc(100, 135, Math.min(375, angle))} fill="none" stroke="var(--s3-brand)" strokeWidth="10" strokeLinecap="round" />}
      <path d={arc(100, 380, 405)} fill="none" stroke="var(--s3-track)" strokeWidth="10" strokeLinecap="round" />
      {shown > 100 && <path d={arc(100, 380, Math.max(380.1, overEnd))} fill="none" stroke="var(--s3-output-2)" strokeWidth="10" strokeLinecap="round" />}
      {Array.from({ length: 51 }, (_, i) => i * 2).map(t => {
        const a = 135 + t * 2.4, p = polar(t % 20 === 0 ? 77 : 83, a), q = polar(89, a);
        return <line key={t} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={t % 20 === 0 ? "var(--s3-muted)" : "var(--s3-border)"} strokeWidth={t % 20 === 0 ? 1.8 : 1.1} />;
      })}
      {[0, 20, 40, 60, 80, 100].map(t => { const p = polar(122, 135 + t * 2.4); return <text key={t} x={p.x} y={p.y + 4} textAnchor="middle" fontSize="11" fill="var(--s3-muted)">{t}</text>; })}
      <text x={polar(124, 400).x} y={polar(124, 400).y + 4} textAnchor="middle" fontSize="10" fill={shown > 100 ? "var(--s3-action-text)" : "var(--s3-muted)"}>100+</text>
      <line x1={tail.x} y1={tail.y} x2={tip.x} y2={tip.y} stroke="var(--s3-text)" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="150" cy="135" r="8" fill="var(--s3-text)" /><circle cx="150" cy="135" r="3.5" fill="var(--s3-brand)" />
      <text x="150" y="176" fontSize="31" fontWeight="700" textAnchor="middle" fill="var(--s3-text)" className="s3-tnum">{hasData ? fmt(shown) : "—"}</text>
      <text x="150" y="195" fontSize="10" textAnchor="middle" fill={shown >= 100 ? "var(--s3-action-text)" : "var(--s3-muted)"}>{!hasData ? "Belum ada indikator" : shown > 100 ? "Overachieved" : shown >= 100 ? "Target tercapai" : "Skor sementara"}</text>
    </svg>
  );
}
