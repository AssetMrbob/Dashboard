"use client";

import React, { useState } from "react";
import clsx from "clsx";
import {
  Trophy,
  Users,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Video,
  Megaphone,
  Check,
  Flame,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
} from "lucide-react";
import type { DayPoint, MemberStat } from "@/lib/dashboard";
import { Avatar } from "@/components/avatar";
import { formatDate } from "@/lib/date";

export type ChartTone = "kobalt" | "hijau" | "kunyit" | "merah" | "sosmed" | "marketing" | "neutral" | "purple";

const TONE_COLORS: Record<ChartTone, string> = {
  kobalt: "var(--color-kobalt, #0b6bcb)",
  hijau: "var(--color-hijau, #0f7a4f)",
  kunyit: "var(--color-kunyit, #e9a516)",
  merah: "var(--color-merah, #b42f2f)",
  sosmed: "var(--color-sosmed, #0369a1)",
  marketing: "var(--color-marketing, #1e4f8c)",
  purple: "#8b5cf6",
  neutral: "var(--border-control, #7f8ba0)",
};

const TONE_BG_CLASSES: Record<ChartTone, string> = {
  kobalt: "bg-kobalt",
  hijau: "bg-hijau",
  kunyit: "bg-kunyit",
  merah: "bg-merah",
  sosmed: "bg-sosmed",
  marketing: "bg-marketing",
  purple: "bg-purple-500",
  neutral: "bg-sunken",
};

/** Cincin progres kecil / sedang dengan gradient & animasi halus. */
export function Ring({
  value,
  total,
  size = 64,
  strokeWidth = 7,
  tone = "kobalt",
  showValue = false,
  valueText,
}: {
  value: number;
  total: number;
  size?: number;
  strokeWidth?: number;
  tone?: "kobalt" | "hijau" | "kunyit" | "merah" | "sosmed";
  showValue?: boolean;
  valueText?: string;
}) {
  const r = (size - strokeWidth - 2) / 2;
  const c = 2 * Math.PI * r;
  const p = total > 0 ? Math.min(1, Math.max(0, value / total)) : 0;
  const strokeDashoffset = c * (1 - p);
  const color = TONE_COLORS[tone] || TONE_COLORS.kobalt;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90 overflow-visible" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border)"
          strokeWidth={strokeWidth}
          className="opacity-60 dark:opacity-40"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      {showValue && (
        <span className="absolute inset-0 grid place-items-center text-xs font-extrabold tabular-nums">
          {valueText ?? `${Math.round(p * 100)}%`}
        </span>
      )}
    </div>
  );
}

/** Garis tren mini 10 hari kerja terakhir dengan area gradient lembut. */
export function Sparkline({
  values,
  width = 96,
  height = 32,
  tone = "kobalt",
}: {
  values: number[];
  width?: number;
  height?: number;
  tone?: string;
}) {
  if (values.length < 2) return <svg width={width} height={height} aria-hidden />;
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const range = max - min || 1;
  const step = (width - 4) / (values.length - 1);
  const padY = 4;
  const usableH = height - padY * 2;

  const pts: [number, number][] = values.map((v, i) => [
    2 + i * step,
    height - padY - ((v - min) / range) * usableH,
  ]);

  // Smooth bezier curve generator
  let path = `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i === 0 ? 0 : i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];

    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;

    path += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }

  const fillPath = `${path} L ${pts[pts.length - 1][0].toFixed(1)},${height} L ${pts[0][0].toFixed(1)},${height} Z`;
  const last = pts[pts.length - 1];
  const color = tone.startsWith("var") ? tone : `var(--color-${tone})`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="overflow-visible">
      <defs>
        <linearGradient id={`spark-${tone}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={fillPath} fill={`url(#spark-${tone})`} />
      <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={3} fill={color} className="ring-2 ring-surface" />
    </svg>
  );
}

export type DonutSegment = {
  label: string;
  value: number;
  tone?: ChartTone;
  color?: string;
  hint?: string;
};

/** Donut / Pie Chart modern interaktif berbasis SVG dengan legend dan center metric. */
export function DonutChart({
  segments,
  size = 180,
  thickness = 24,
  centerValue,
  centerLabel,
  showLegend = true,
  legendLayout = "vertical",
  className,
}: {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  centerValue?: React.ReactNode;
  centerLabel?: React.ReactNode;
  showLegend?: boolean;
  legendLayout?: "vertical" | "grid";
  className?: string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);

  const cx = size / 2;
  const cy = size / 2;
  const outerR = (size - 10) / 2;
  const innerR = outerR - thickness;

  // Siapkan arc data
  let currentAngle = -Math.PI / 2; // Mulai dari atas jam 12 (-90 deg)
  const validSegments = segments.filter((s) => s.value > 0);
  const hasMultiple = validSegments.length > 1;
  const gapRad = hasMultiple ? 0.045 : 0; // Celah tipis estetis antar potongan

  const arcs = segments.map((seg, idx) => {
    const val = Math.max(0, seg.value);
    const fraction = total > 0 ? val / total : 0;
    const angleSpan = fraction * 2 * Math.PI;

    const start = currentAngle + (val > 0 ? gapRad / 2 : 0);
    const end = currentAngle + angleSpan - (val > 0 ? gapRad / 2 : 0);
    currentAngle += angleSpan;

    const color = seg.color || (seg.tone ? TONE_COLORS[seg.tone] : TONE_COLORS.kobalt);
    const pct = total > 0 ? Math.round(fraction * 100) : 0;

    let path = "";
    if (val > 0) {
      if (!hasMultiple && fraction >= 0.999) {
        // Lingkaran utuh tanpa patahan
        path = "";
      } else {
        const x1 = cx + outerR * Math.cos(start);
        const y1 = cy + outerR * Math.sin(start);
        const x2 = cx + outerR * Math.cos(end);
        const y2 = cy + outerR * Math.sin(end);

        const ix1 = cx + innerR * Math.cos(end);
        const iy1 = cy + innerR * Math.sin(end);
        const ix2 = cx + innerR * Math.cos(start);
        const iy2 = cy + innerR * Math.sin(start);

        const largeArc = angleSpan - gapRad > Math.PI ? 1 : 0;
        path = `M ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
      }
    }

    return {
      seg,
      idx,
      fraction,
      pct,
      path,
      color,
      isFull: !hasMultiple && fraction >= 0.999,
    };
  });

  return (
    <div className={clsx("flex flex-col sm:flex-row items-center gap-5 sm:gap-6", className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible select-none"
          role="img"
          aria-label={segments.map((s) => `${s.label}: ${s.value}`).join(", ")}
        >
          {/* Cincin background jika kosong */}
          {total === 0 ? (
            <circle
              cx={cx}
              cy={cy}
              r={(outerR + innerR) / 2}
              fill="none"
              stroke="var(--border)"
              strokeWidth={thickness}
              strokeDasharray="4 4"
            />
          ) : (
            arcs.map(({ seg, idx, path, color, isFull, pct }) => {
              if (seg.value <= 0) return null;
              const isHovered = activeIdx === idx;
              if (isFull) {
                return (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={(outerR + innerR) / 2}
                    fill="none"
                    stroke={color}
                    strokeWidth={thickness}
                    className="transition-all duration-300"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseLeave={() => setActiveIdx(null)}
                  >
                    <title>{`${seg.label}: ${seg.value} (${pct}%)`}</title>
                  </circle>
                );
              }
              return (
                <path
                  key={idx}
                  d={path}
                  fill={color}
                  className={clsx(
                    "cursor-pointer transition-all duration-200",
                    isHovered ? "brightness-110 filter drop-shadow(0 2px 8px rgba(0,0,0,0.2))" : "opacity-95 hover:opacity-100"
                  )}
                  style={{
                    transformOrigin: `${cx}px ${cy}px`,
                    transform: isHovered ? "scale(1.03)" : "scale(1)",
                  }}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                >
                  <title>{`${seg.label}: ${seg.value} (${pct}%)`}</title>
                </path>
              );
            })
          )}
        </svg>

        {/* Nilai tengah (Center metrics) */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
          {activeIdx !== null && segments[activeIdx] ? (
            <>
              <div className="text-xl sm:text-2xl font-black tabular-nums tracking-tight animate-in fade-in duration-150">
                {segments[activeIdx].value}
              </div>
              <div className="text-[11px] font-semibold text-muted max-w-[85px] truncate">
                {segments[activeIdx].label}
              </div>
            </>
          ) : (
            <>
              {centerValue !== undefined && (
                <div className="text-xl sm:text-2xl font-black tabular-nums tracking-tight">{centerValue}</div>
              )}
              {centerLabel !== undefined && (
                <div className="text-[11px] font-semibold text-muted leading-tight mt-0.5">{centerLabel}</div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Legenda (Legend) */}
      {showLegend && (
        <div
          className={clsx(
            "min-w-0 flex-1 w-full",
            legendLayout === "grid" ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2"
          )}
        >
          {segments.map((seg, i) => {
            const fraction = total > 0 ? seg.value / total : 0;
            const pct = Math.round(fraction * 100);
            const color = seg.color || (seg.tone ? TONE_COLORS[seg.tone] : TONE_COLORS.kobalt);
            const isHovered = activeIdx === i;

            return (
              <div
                key={i}
                onMouseEnter={() => setActiveIdx(i)}
                onMouseLeave={() => setActiveIdx(null)}
                className={clsx(
                  "flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer",
                  isHovered ? "bg-sunken font-bold" : "hover:bg-sunken/60 text-main"
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <span className="truncate text-[13px]">{seg.label}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                  <span className="font-extrabold text-[13px]">{seg.value}</span>
                  <span className="text-[11px] text-muted">({pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Meteran Setengah Lingkaran (Gauge Arc) untuk mengukur disiplin atau skor KPI. */
export function GaugeMeter({
  value,
  max = 100,
  label = "Disiplin Laporan",
  sublabel,
  size = 170,
  tone,
}: {
  value: number;
  max?: number;
  label?: string;
  sublabel?: string;
  size?: number;
  tone?: ChartTone;
}) {
  const p = Math.min(1, Math.max(0, value / (max || 1)));
  const r = (size - 24) / 2;
  const cx = size / 2;
  const cy = size / 2 + 10;
  const arcLength = Math.PI * r;
  const offset = arcLength * (1 - p);

  const calculatedTone: ChartTone = tone || (p >= 0.95 ? "hijau" : p >= 0.8 ? "kobalt" : p >= 0.6 ? "kunyit" : "merah");
  const strokeColor = TONE_COLORS[calculatedTone];

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative" style={{ width: size, height: size * 0.62 }}>
        <svg width={size} height={size * 0.68} viewBox={`0 0 ${size} ${size * 0.68}`} className="overflow-visible" aria-hidden>
          {/* Latar belakang lengkungan */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="var(--border)"
            strokeWidth={14}
            strokeLinecap="round"
            className="opacity-70 dark:opacity-40"
          />
          {/* Lengkungan isi */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke={strokeColor}
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={arcLength}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <div className="text-3xl font-black tracking-tight tabular-nums" style={{ color: strokeColor }}>
            {value}%
          </div>
          <div className="text-[12px] font-bold text-main mt-0.5">{label}</div>
        </div>
      </div>
      {sublabel && <div className="text-xs text-muted mt-1">{sublabel}</div>}
    </div>
  );
}

/** Grafik harian periode yang ditingkatkan: batang to-do selesai vs total + kurva laporan masuk + ringkasan performa. */
export function TrendChart({ points, today }: { points: DayPoint[]; today: string }) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const max = Math.max(5, ...points.map((p) => p.total));
  const H = 200;
  const ticks = [0, Math.round(max / 2), max];
  const past = points.filter((p) => p.day <= today);
  const sumDone = past.reduce((s, p) => s + p.done, 0);
  const sumTotal = past.reduce((s, p) => s + p.total, 0);
  const sumReports = past.reduce((s, p) => s + p.reports, 0);
  const sumExpected = past.reduce((s, p) => s + p.expected, 0);

  const avgDone = past.length ? (sumDone / past.length).toFixed(1) : "0";
  const overallRate = sumTotal ? Math.round((sumDone / sumTotal) * 100) : 0;
  const bestDay = past.reduce((best, p) => (p.done > (best?.done ?? -1) ? p : best), past[0]);

  return (
    <div className="space-y-4">
      {/* Kartu Ringkasan Cepat di atas Grafik */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pb-1">
        <div className="rounded-xl bg-sunken/80 border border-line p-2.5">
          <div className="text-[11px] font-semibold text-muted">Total Selesai</div>
          <div className="text-lg font-black tabular-nums text-kobalt mt-0.5">{sumDone} <span className="text-xs font-normal text-muted">to-do</span></div>
        </div>
        <div className="rounded-xl bg-sunken/80 border border-line p-2.5">
          <div className="text-[11px] font-semibold text-muted">Rata-rata Harian</div>
          <div className="text-lg font-black tabular-nums text-main mt-0.5">{avgDone} <span className="text-xs font-normal text-muted">/ hari</span></div>
        </div>
        <div className="rounded-xl bg-sunken/80 border border-line p-2.5">
          <div className="text-[11px] font-semibold text-muted">Tingkat Tuntas</div>
          <div className="text-lg font-black tabular-nums text-hijau mt-0.5">{overallRate}%</div>
        </div>
        <div className="rounded-xl bg-sunken/80 border border-line p-2.5">
          <div className="text-[11px] font-semibold text-muted">Puncak Produktif</div>
          <div className="text-lg font-black tabular-nums text-main mt-0.5 truncate">
            {bestDay ? `${bestDay.done} (${Number(bestDay.day.slice(8))})` : "–"}
          </div>
        </div>
      </div>

      <p className="sr-only">
        Ringkasan {past.length} hari kerja berjalan: {sumDone} dari {sumTotal} to-do selesai ({overallRate}%), {sumReports} dari {sumExpected} laporan masuk.
      </p>

      {/* Area Visual Grafik Batang & Garis */}
      <div aria-hidden className="relative">
        <div className="flex gap-3">
          {/* Sumbu Y Angka */}
          <div className="flex flex-col justify-between text-[11px] text-muted tabular-nums text-right w-6 shrink-0 font-medium" style={{ height: H }}>
            {[...ticks].reverse().map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>

          {/* Area Batang & Grid */}
          <div className="relative flex-1 min-w-0">
            {/* Garis Grid Horizontal Lembut */}
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-[color-mix(in_srgb,var(--border)_80%,transparent)]" />
            <div className="absolute inset-x-0 border-t border-dashed border-[color-mix(in_srgb,var(--border)_80%,transparent)]" style={{ top: H / 2 }} />
            <div className="absolute inset-x-0 bottom-0 border-t border-line" />

            {/* Kolom Tiap Hari */}
            <div className="relative flex items-end gap-1.5 sm:gap-2 h-full" style={{ height: H }}>
              {points.map((p) => {
                const future = p.day > today;
                const isToday = p.day === today;
                const isHovered = hoveredDay === p.day;
                const doneHeight = p.total > 0 ? (p.done / max) * 100 : 0;
                const totalHeight = (p.total / max) * 100;

                return (
                  <div
                    key={p.day}
                    className="flex-1 h-full flex flex-col justify-end items-center group relative cursor-pointer"
                    onMouseEnter={() => setHoveredDay(p.day)}
                    onMouseLeave={() => setHoveredDay(null)}
                  >
                    {/* Tooltip Mengambang */}
                    {isHovered && (
                      <div className="absolute bottom-full mb-2 z-20 pointer-events-none rounded-lg bg-[var(--surface)] border border-line shadow-lg px-2.5 py-1.5 text-xs whitespace-nowrap min-w-32 animate-in fade-in zoom-in-95 duration-100">
                        <div className="font-bold text-[11px]">
                          {formatDate(p.day, { weekday: "short", day: "numeric", month: "short" })}
                          {isToday && " (Hari Ini)"}
                        </div>
                        <div className="text-kobalt font-semibold mt-0.5">
                          ✓ {p.done} dari {p.total} to-do ({p.total ? Math.round((p.done / p.total) * 100) : 0}%)
                        </div>
                        <div className="text-muted text-[10px]">
                          ✉ {p.reports} dari {p.expected} laporan
                        </div>
                      </div>
                    )}

                    {/* Batang Visual */}
                    <div
                      className={clsx(
                        "relative w-full max-w-[28px] rounded-t-lg transition-all duration-300 overflow-hidden",
                        future ? "border border-dashed border-[color-mix(in_srgb,var(--border)_80%,transparent)] bg-sunken/40" : "bg-kobalt-soft/70 dark:bg-kobalt-soft/40",
                        isToday && "ring-2 ring-kobalt ring-offset-1 ring-offset-[var(--surface)]",
                        isHovered && "brightness-110"
                      )}
                      style={{ height: future ? 6 : `${Math.max(8, totalHeight)}%` }}
                    >
                      {!future && (
                        <div
                          className={clsx(
                            "absolute inset-x-0 bottom-0 rounded-t-md transition-all duration-500",
                            isToday ? "bg-gradient-to-t from-kobalt to-kobalt/80" : "bg-kobalt"
                          )}
                          style={{ height: `${(doneHeight / (totalHeight || 1)) * 100}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Baris Laporan Masuk di Bawah Batang */}
        <div className="flex gap-3 mt-2.5">
          <div className="w-6 shrink-0" />
          <div className="flex-1 flex gap-1.5 sm:gap-2">
            {points.map((p) => {
              const future = p.day > today;
              const isToday = p.day === today;
              const r = p.expected ? p.reports / p.expected : 0;
              return (
                <div key={p.day} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                  <div className="w-full max-w-[28px] h-2 rounded-full bg-sunken overflow-hidden border border-[color-mix(in_srgb,var(--border)_50%,transparent)]">
                    {!future && (
                      <div
                        className={clsx(
                          "h-full rounded-full transition-all duration-300",
                          r >= 1 ? "bg-hijau" : r >= 0.5 ? "bg-kunyit" : p.reports > 0 ? "bg-merah" : "bg-transparent"
                        )}
                        style={{ width: `${Math.max(r * 100, p.reports ? 15 : 0)}%` }}
                        title={`${p.reports}/${p.expected} laporan`}
                      />
                    )}
                  </div>
                  <span
                    className={clsx(
                      "text-[10px] tabular-nums transition-colors",
                      isToday ? "font-black text-kobalt bg-kobalt-soft px-1 rounded" : "text-muted font-medium"
                    )}
                  >
                    {Number(p.day.slice(8))}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legenda Keterangan */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2 border-t border-line text-xs text-muted">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-kobalt shadow-xs" /> To-do Selesai
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-kobalt-soft border border-line" /> Total To-do
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-full bg-hijau" /> Laporan Terkirim
          </span>
        </div>
        <div className="text-[11px] text-muted hidden sm:block">
          Sorot batang untuk detail per hari
        </div>
      </div>
    </div>
  );
}

type DayState = MemberStat["days"][string];
const CELL: Record<DayState, string> = {
  tepat: "bg-hijau text-white dark:text-black shadow-xs",
  telat: "bg-kunyit text-black shadow-xs",
  kosong: "bg-merah text-white dark:text-black shadow-xs",
  "hari-ini": "border-2 border-dashed border-kobalt bg-kobalt-soft/30 text-kobalt",
  nanti: "bg-sunken border border-line text-muted/40",
};
const SYMBOL: Record<DayState, string> = { tepat: "✓", telat: "!", kosong: "–", "hari-ini": "•", nanti: "" };
const STATE_LABEL: Record<DayState, string> = {
  tepat: "tepat waktu (sebelum 16.30)",
  telat: "terlambat (lewat 16.30)",
  kosong: "tidak lapor",
  "hari-ini": "hari ini",
  nanti: "belum berjalan",
};

/** Kalender disiplin laporan yang lebih rapi, modern, dengan sticky header dan kolom ringkasan. */
export function DisciplineGrid({
  stats,
  workdays,
  today,
}: {
  stats: MemberStat[];
  workdays: string[];
  today: string;
}) {
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto -mx-1 px-1 rounded-xl">
        <table className="w-full border-separate border-spacing-[3px] text-left">
          <thead>
            <tr>
              <th className="text-xs font-semibold text-muted pr-3 py-1">Anggota</th>
              {workdays.map((d) => (
                <th
                  key={d}
                  className={clsx(
                    "text-[10px] font-bold tabular-nums text-center w-6 py-1",
                    d === today ? "text-kobalt bg-kobalt-soft/50 rounded-t" : "text-muted"
                  )}
                >
                  {Number(d.slice(8))}
                </th>
              ))}
              <th className="text-xs font-semibold text-muted pl-3 text-right">Disiplin</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => {
              const vals = workdays.map((d) => s.days[d]);
              const onTimeCount = vals.filter((v) => v === "tepat").length;
              const lateCount = vals.filter((v) => v === "telat").length;
              const missedCount = vals.filter((v) => v === "kosong").length;

              return (
                <tr key={s.id} className="hover:bg-sunken/40 transition-colors rounded-lg">
                  <th scope="row" className="pr-3 py-1.5 font-normal whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Avatar name={s.nickname} url={s.avatar} size={24} />
                      <span className="text-[13px] font-bold tracking-tight">{s.nickname}</span>
                      <span className="sr-only">
                        : {onTimeCount} tepat, {lateCount} terlambat, {missedCount} tidak lapor.
                      </span>
                    </div>
                  </th>
                  {workdays.map((d) => (
                    <td
                      key={d}
                      title={`${s.nickname}, ${formatDate(d, { weekday: "long", day: "numeric", month: "short" })}: ${STATE_LABEL[s.days[d]]}`}
                      aria-hidden
                      className="p-0 text-center"
                    >
                      <div
                        className={clsx(
                          "size-6 rounded-md grid place-items-center text-[11px] font-extrabold leading-none transition-transform hover:scale-110",
                          CELL[s.days[d]]
                        )}
                      >
                        {SYMBOL[s.days[d]]}
                      </div>
                    </td>
                  ))}
                  <td className="pl-3 py-1.5 text-right whitespace-nowrap">
                    <span
                      className={clsx(
                        "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-black tabular-nums",
                        s.discipline >= 90
                          ? "bg-hijau-soft text-hijau"
                          : s.discipline >= 75
                          ? "bg-kobalt-soft text-kobalt"
                          : s.discipline >= 60
                          ? "bg-kunyit-soft text-kunyit-text"
                          : "bg-merah-soft text-merah"
                      )}
                    >
                      {s.discipline}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Legenda Bawah */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-line text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className={clsx("size-4 rounded grid place-items-center text-[10px] font-black", CELL.tepat)} aria-hidden>
            ✓
          </span>
          Tepat waktu
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className={clsx("size-4 rounded grid place-items-center text-[10px] font-black", CELL.telat)} aria-hidden>
            !
          </span>
          Lewat 16.30
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className={clsx("size-4 rounded grid place-items-center text-[10px] font-black", CELL.kosong)} aria-hidden>
            –
          </span>
          Tidak lapor
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-4 rounded border-2 border-dashed border-kobalt bg-kobalt-soft/40" aria-hidden />
          Hari ini
        </span>
      </div>
    </div>
  );
}

export interface TeamShowcaseItem {
  slug: string;
  name: string;
  membersCount: number;
  sentToday: number;
  donePeriod: number;
  discipline: number;
  todayDone?: number;
  todayTotal?: number;
  outputs?: number;
  approved?: number;
  topMemberName?: string;
  topMemberDone?: number;
  members?: {
    id: string;
    nickname: string;
    avatar: string | null;
    reported: boolean;
    onTime?: boolean;
  }[];
}

/** Tampilan Head-to-Head & Showcase Kinerja Tim (Sosmed vs Marketing) dengan kartu interaktif dan metrik komparasi. */
export function TeamComparisonShowcase({
  teams,
}: {
  teams: TeamShowcaseItem[];
}) {
  const maxDone = Math.max(1, ...teams.map((t) => t.donePeriod));
  const totalCombinedDone = teams.reduce((acc, t) => acc + t.donePeriod, 0);

  // Perbandingan Head-to-Head jika ada 2 tim (Sosmed vs Marketing)
  const isHeadToHead = teams.length === 2;
  const team1 = teams[0];
  const team2 = teams[1];

  const t1Pct = totalCombinedDone ? Math.round((team1.donePeriod / totalCombinedDone) * 100) : 50;
  const t2Pct = 100 - t1Pct;

  return (
    <div className="space-y-4">
      {/* 1. Komparasi Baris Head-to-Head (Jika 2 Tim) */}
      {isHeadToHead && totalCombinedDone > 0 && (
        <div className="rounded-2xl bg-sunken/60 border border-line p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-sosmed animate-pulse" />
              <span className="text-sosmed">{team1.name} ({t1Pct}%)</span>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--surface)] border border-line text-[11px] text-muted">
              <span>Total Volume Kerja:</span>
              <strong className="text-main font-black tabular-nums">{totalCombinedDone} To-do</strong>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-marketing">{team2.name} ({t2Pct}%)</span>
              <span className="size-2 rounded-full bg-marketing animate-pulse" />
            </div>
          </div>

          {/* Baris Pembagian Volume Kerja Head-to-Head */}
          <div className="h-3 rounded-full bg-sunken overflow-hidden flex border border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
            <div
              className="h-full bg-sosmed transition-all duration-700 relative group cursor-pointer"
              style={{ width: `${t1Pct}%` }}
              title={`${team1.name}: ${team1.donePeriod} to-do (${t1Pct}%)`}
            />
            <div
              className="h-full bg-marketing transition-all duration-700 relative group cursor-pointer"
              style={{ width: `${t2Pct}%` }}
              title={`${team2.name}: ${team2.donePeriod} to-do (${t2Pct}%)`}
            />
          </div>

          {/* Label Keunggulan Masing-masing */}
          <div className="flex flex-wrap items-center justify-between text-[11px] text-muted pt-0.5">
            <div className="flex items-center gap-1">
              {team1.discipline >= team2.discipline ? (
                <span className="text-hijau font-semibold flex items-center gap-1">
                  <ShieldCheck className="size-3" /> Unggul Disiplin ({team1.discipline}%)
                </span>
              ) : (
                <span>Disiplin: {team1.discipline}%</span>
              )}
            </div>

            <div className="text-center font-medium">
              Selisih:{" "}
              <strong className="text-main">
                {Math.abs(team1.donePeriod - team2.donePeriod)} to-do
              </strong>
            </div>

            <div className="flex items-center gap-1">
              {team2.discipline >= team1.discipline ? (
                <span className="text-hijau font-semibold flex items-center gap-1">
                  <ShieldCheck className="size-3" /> Unggul Disiplin ({team2.discipline}%)
                </span>
              ) : (
                <span>Disiplin: {team2.discipline}%</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Kartu Showcase Tim (Sosmed vs Marketing) */}
      <div className="grid gap-4 md:grid-cols-2">
        {teams.map((t) => {
          const isSosmed = t.slug === "sosmed";
          const accentColor = isSosmed ? "text-sosmed" : "text-marketing";
          const borderAccent = isSosmed ? "border-sosmed/30 hover:border-sosmed/60" : "border-marketing/30 hover:border-marketing/60";
          const bgGlow = isSosmed
            ? "bg-gradient-to-br from-sosmed/[0.08] via-[var(--surface)] to-[var(--surface)]"
            : "bg-gradient-to-br from-marketing/[0.08] via-[var(--surface)] to-[var(--surface)]";
          const barColor = isSosmed ? "bg-sosmed" : "bg-marketing";

          const allReported = t.sentToday === t.membersCount && t.membersCount > 0;
          const todayPct = t.todayTotal ? Math.round(((t.todayDone ?? 0) / t.todayTotal) * 100) : 0;

          return (
            <div
              key={t.slug}
              className={clsx(
                "card p-5 space-y-4 border transition-all duration-300 hover:shadow-md relative overflow-hidden",
                borderAccent,
                bgGlow
              )}
            >
              {/* Header Kartu: Ikon Tim, Nama, dan Status Laporan */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={clsx(
                      "size-11 rounded-2xl grid place-items-center text-white dark:text-black shadow-xs shrink-0",
                      barColor
                    )}
                  >
                    {isSosmed ? <Video className="size-5.5" /> : <Megaphone className="size-5.5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-base tracking-tight text-main">{t.name}</h3>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sunken text-muted border border-line">
                        {t.membersCount} Anggota
                      </span>
                    </div>
                    <div className="text-xs text-muted mt-0.5">
                      {isSosmed ? "Konten, Video, & Media Sosial" : "Kampanye, Iklan, & Akuisisi"}
                    </div>
                  </div>
                </div>

                {/* Badge Status Laporan Masuk Hari Ini */}
                <span
                  className={clsx(
                    "px-2.5 py-1 rounded-full text-xs font-extrabold tabular-nums shrink-0 flex items-center gap-1.5",
                    allReported
                      ? "bg-hijau-soft text-hijau"
                      : t.sentToday > 0
                      ? "bg-kunyit-soft text-kunyit-text"
                      : "bg-merah-soft text-merah"
                  )}
                >
                  <span
                    className={clsx(
                      "size-1.5 rounded-full",
                      allReported ? "bg-hijau" : t.sentToday > 0 ? "bg-kunyit" : "bg-merah"
                    )}
                  />
                  {t.sentToday}/{t.membersCount} Lapor
                </span>
              </div>

              {/* Grid 4 Metrik Kinerja Tim */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                {/* 1. To-do Periode Selesai */}
                <div className="p-3 rounded-xl bg-sunken/70 border border-line space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-muted uppercase tracking-wider">
                    <span>To-do Periode</span>
                    <TrendingUp className="size-3 text-kobalt" />
                  </div>
                  <div className="text-2xl font-black text-main tabular-nums">
                    {t.donePeriod}{" "}
                    <span className="text-xs font-semibold text-muted font-sans">selesai</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--surface)] overflow-hidden border border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
                    <div
                      className={clsx("h-full rounded-full transition-all duration-700", barColor)}
                      style={{ width: `${(t.donePeriod / maxDone) * 100}%` }}
                    />
                  </div>
                </div>

                {/* 2. Disiplin Laporan */}
                <div className="p-3 rounded-xl bg-sunken/70 border border-line space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-muted uppercase tracking-wider">
                    <span>Disiplin Laporan</span>
                    <ShieldCheck className={clsx("size-3", t.discipline >= 90 ? "text-hijau" : "text-kunyit-text")} />
                  </div>
                  <div className="text-2xl font-black tabular-nums" style={{ color: t.discipline >= 90 ? "var(--color-hijau)" : t.discipline >= 75 ? "var(--color-kobalt)" : "var(--color-kunyit)" }}>
                    {t.discipline}%
                  </div>
                  <div className="text-[11px] font-semibold text-muted">
                    {t.discipline >= 90 ? "Kepatuhan Sangat Baik" : t.discipline >= 75 ? "Kepatuhan Baik" : "Perlu Ditingkatkan"}
                  </div>
                </div>

                {/* 3. To-do Hari Ini */}
                <div className="p-3 rounded-xl bg-sunken/70 border border-line space-y-1">
                  <div className="text-[11px] font-bold text-muted uppercase tracking-wider">
                    Hari Ini
                  </div>
                  <div className="text-lg font-black text-main tabular-nums">
                    {t.todayDone ?? 0}
                    <span className="text-muted text-xs font-medium">/{t.todayTotal ?? 0} to-do</span>
                  </div>
                  <div className="text-[11px] text-muted font-medium">
                    {todayPct}% tuntas hari ini
                  </div>
                </div>

                {/* 4. Output & Inovasi */}
                <div className="p-3 rounded-xl bg-sunken/70 border border-line space-y-1">
                  <div className="text-[11px] font-bold text-muted uppercase tracking-wider">
                    Output & ACC
                  </div>
                  <div className="text-lg font-black text-main tabular-nums">
                    {t.outputs ?? 0}{" "}
                    <span className="text-hijau text-xs font-bold">({t.approved ?? 0} ACC)</span>
                  </div>
                  <div className="text-[11px] text-muted font-medium">
                    {t.outputs ? Math.round(((t.approved ?? 0) / t.outputs) * 100) : 0}% approval rate
                  </div>
                </div>
              </div>

              {/* MVP / Top Contributor Banner */}
              {t.topMemberName && t.topMemberDone ? (
                <div className="p-2.5 rounded-xl bg-sunken/50 border border-line flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Trophy className="size-4 text-amber-500 shrink-0" />
                    <span className="text-muted">Top Performer:</span>
                    <strong className="text-main font-extrabold">{t.topMemberName}</strong>
                  </div>
                  <span className="font-black text-kobalt tabular-nums">
                    {t.topMemberDone} to-do
                  </span>
                </div>
              ) : null}

              {/* Anggota & Status Lapor Hari Ini (Avatar Stack) */}
              {t.members && t.members.length > 0 && (
                <div className="pt-2 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)]">
                  <div className="flex items-center justify-between text-[11px] font-bold text-muted mb-2">
                    <span>Roster Anggota ({t.members.length})</span>
                    <span>
                      {t.sentToday} / {t.members.length} lapor
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {t.members.map((m) => (
                      <div
                        key={m.id}
                        className="relative group"
                        title={`${m.nickname}: ${
                          m.reported
                            ? m.onTime
                              ? "Lapor tepat waktu"
                              : "Lapor terlambat"
                            : "Belum lapor hari ini"
                        }`}
                      >
                        <Avatar name={m.nickname} url={m.avatar} size={30} dim={!m.reported} />
                        <span
                          className={clsx(
                            "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-[var(--surface)]",
                            m.reported
                              ? m.onTime
                                ? "bg-hijau"
                                : "bg-kunyit"
                              : "bg-merah"
                          )}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Alias untuk backward compatibility */
export const TeamComparisonBars = TeamComparisonShowcase;
