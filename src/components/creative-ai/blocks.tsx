"use client";

import { SimpleBarChart, SmoothAreaChart } from "@/components/spv3/charts";
import type { Block } from "@/lib/creative-ai/types";

const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const TONE = { ok: "text-[var(--s3-ok)]", warn: "text-[var(--s3-warn)]", bad: "text-[var(--s3-bad)]" } as const;

/** Visual dari data dashboard yang dikirim server (skema tervalidasi). Model tidak dapat membuat angka di sini. */
export function AiBlock({ block: b }: { block: Block }) {
  return <figure className="min-w-0 rounded-[14px] border border-[var(--s3-border)] p-3">
    <figcaption className="mb-2 text-[12px] font-semibold text-[var(--s3-muted)]">{b.title}</figcaption>
    {b.type === "metrics" && <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(110px,1fr))]">{b.items.map((m) => <div key={m.label} className="min-w-0"><dt className="text-[12px] text-[var(--s3-muted)]">{m.label}</dt>
      <dd className={`s3-tnum text-[19px] font-bold leading-tight tracking-tight ${m.tone ? TONE[m.tone] : ""}`}>{m.value}</dd>{m.sub && <dd className="text-[11px] leading-snug text-[var(--s3-muted)]">{m.sub}</dd>}</div>)}</dl>}
    {b.type === "progress" && <ul className="!list-none space-y-2.5 !pl-0">{b.items.map((m, i) => <li key={i} className="min-w-0"><div className="flex items-baseline justify-between gap-3 text-[12.5px]"><span className="min-w-0">{m.label}</span><span className="s3-tnum shrink-0 text-[var(--s3-muted)]"><strong className="font-semibold text-[var(--s3-text)]">{m.value}</strong> / {m.target}</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--s3-track)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.pct ?? undefined} aria-valuetext={m.pct === null ? "Belum ada data" : undefined} aria-label={m.label}>{m.pct !== null && <div className="h-full rounded-full bg-[var(--s3-brand)]" style={{ width: `${m.pct}%` }} />}</div></li>)}</ul>}
    {b.type === "line" && <SmoothAreaChart data={b.points} xKey="x" yKey="y" label={b.series} height={170} yMax={b.unit === "%" ? Math.max(100, ...b.points.map((p) => Math.ceil(p.y / 10) * 10)) : undefined} valueFormatter={(v) => nf.format(Number(v)) + (b.unit ?? "")} ariaLabel={`${b.title}: ${b.points.length} titik, dari ${nf.format(b.points[0].y)} ke ${nf.format(b.points[b.points.length - 1].y)}`} />}
    {b.type === "bar" && <HBars points={b.points} label={b.series} title={b.title} />}
    {b.type === "compare" && <div className="space-y-2.5"><div className="flex justify-between gap-3 text-[12px] font-semibold"><span className="flex min-w-0 items-center gap-1.5"><i className="size-2.5 shrink-0 rounded-full bg-[var(--s3-brand)]" />{b.left}</span><span className="flex min-w-0 items-center gap-1.5">{b.right}<i className="size-2.5 shrink-0 rounded-full bg-[#f5c542]" /></span></div>
      {b.rows.map((r) => { const t = r.left + r.right, l = t ? (r.left / t) * 100 : 50; return <div key={r.label}><div className="s3-tnum flex justify-between gap-2 text-[12.5px]"><strong className="font-semibold">{nf.format(r.left)}{r.unit}</strong><span className="text-[var(--s3-muted)]">{r.label}</span><strong className="font-semibold">{nf.format(r.right)}{r.unit}</strong></div>
        <div className="mt-1 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`${r.label}: ${b.left} ${nf.format(r.left)}${r.unit ?? ""}, ${b.right} ${nf.format(r.right)}${r.unit ?? ""}`}><div className="bg-[var(--s3-brand)]" style={{ width: `${l}%` }} /><div className="flex-1 bg-[#f5c542]" /></div></div>; })}</div>}
  </figure>;
}

/** Banyak kategori berlabel panjang → batang mendatar sederhana; deret tanggal → batang Recharts existing. */
function HBars({ points, label, title }: { points: { x: string; y: number }[]; label: string; title: string }) {
  if (points.length > 8) return <SimpleBarChart data={points} xKey="x" bars={[{ key: "y", label, color: "var(--s3-chart)" }]} height={180} ariaLabel={title} valueFormatter={(v) => nf.format(Number(v))} />;
  const max = Math.max(...points.map((p) => p.y), 1);
  return <ul className="!list-none space-y-2 !pl-0" aria-label={title}>{points.map((p, i) => <li key={i} className="!mt-0 min-w-0"><div className="flex justify-between gap-3 text-[12.5px]"><span className="min-w-0 truncate" title={p.x}>{p.x}</span><span className="s3-tnum shrink-0 font-semibold">{nf.format(p.y)}</span></div><div className="mt-1 h-1.5 rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-brand)]" style={{ width: `${(Math.max(0, p.y) / max) * 100}%` }} /></div></li>)}</ul>;
}
