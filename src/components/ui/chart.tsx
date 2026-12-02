"use client";

import * as React from "react";
import { ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";

/**
 * Chart shadcn/ui (dibangun di atas Recharts), disesuaikan dengan token SPV v3.
 * config: { kunci: { label, color } } -> variabel CSS --color-<kunci> untuk seri grafik.
 */
export type ChartConfig = Record<string, { label: string; color: string }>;

const ChartContext = React.createContext<ChartConfig | null>(null);
export function useChartConfig() {
  const c = React.useContext(ChartContext);
  if (!c) throw new Error("useChartConfig harus di dalam <ChartContainer>");
  return c;
}

export function ChartContainer({
  config,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { config: ChartConfig; children: React.ReactElement }) {
  const vars = Object.fromEntries(Object.entries(config).map(([k, v]) => [`--color-${k}`, v.color])) as React.CSSProperties;
  return (
    <ChartContext.Provider value={config}>
      <div
        data-slot="chart"
        className={cn(
          "w-full text-[12px] [&_.recharts-cartesian-axis-tick_text]:!fill-[var(--s3-muted)] [&_.recharts-cartesian-grid_line]:stroke-[var(--s3-border)] [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none",
          className
        )}
        style={vars}
        {...props}
      >
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

export type TipItem = { name?: string | number; value?: number | string; dataKey?: string | number; color?: string; payload?: Record<string, unknown> };

/** Isi tooltip grafik: tanggal/label, nama metrik, nilai asli. */
export function ChartTooltipContent({
  active,
  payload,
  label,
  labelFormatter,
  valueFormatter = (v) => String(v),
}: {
  active?: boolean;
  payload?: TipItem[];
  label?: string | number;
  labelFormatter?: (label: string | number | undefined, payload?: TipItem[]) => React.ReactNode;
  valueFormatter?: (v: number | string, item: TipItem) => React.ReactNode;
}) {
  const config = React.useContext(ChartContext);
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[150px] rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 py-2.5 text-[12px] text-[var(--s3-text)] shadow-[0_14px_30px_-14px_rgb(0_0_0/0.4)]">
      <div className="mb-1.5 font-bold">{labelFormatter ? labelFormatter(label, payload) : label}</div>
      {payload.map((p, i) => {
        const key = String(p.dataKey ?? p.name ?? i);
        const cfg = config?.[key];
        return (
          <div key={key} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-[var(--s3-muted)]">
              <span className="size-2.5 rounded-[3px]" style={{ background: cfg?.color ?? p.color }} />
              {cfg?.label ?? p.name}
            </span>
            <strong className="s3-tnum">{p.value !== undefined ? valueFormatter(p.value, p) : "-"}</strong>
          </div>
        );
      })}
    </div>
  );
}

/** Legenda grafik yang bisa diklik (mis. untuk menyorot / membuka detail seri). */
export function ChartLegendContent({
  items,
  active,
  onSelect,
  onHover,
}: {
  items: { key: string; label: string; color: string; value?: React.ReactNode }[];
  active?: string | null;
  onSelect?: (key: string) => void;
  onHover?: (key: string | null) => void;
}) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {items.map((it) => (
        <li key={it.key}>
          <button
            type="button"
            onClick={() => onSelect?.(it.key)}
            onMouseEnter={() => onHover?.(it.key)}
            onMouseLeave={() => onHover?.(null)}
            onFocus={() => onHover?.(it.key)}
            onBlur={() => onHover?.(null)}
            aria-pressed={active === it.key}
            className={cn(
              "s3-focus flex min-h-10 w-full items-center justify-between gap-3 rounded-[10px] px-2.5 text-left text-[13px] transition-colors duration-150 cursor-pointer hover:bg-[var(--s3-nested)]",
              active === it.key && "bg-[var(--s3-nested)]"
            )}
          >
            <span className="flex items-center gap-2 text-[var(--s3-muted)]">
              <span className="size-2.5 rounded-[3px]" style={{ background: it.color }} />
              {it.label}
            </span>
            {it.value !== undefined ? <strong className="s3-tnum text-[var(--s3-text)]">{it.value}</strong> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
