"use client";

import * as React from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "motion/react";
import { ChartContainer, ChartLegendContent, ChartTooltipContent, type ChartConfig, type TipItem } from "@/components/ui/chart";
import { DUR } from "./motion";

type Row = Record<string, string | number>;

/**
 * Grafik garis halus + arsiran (Recharts, kurva monotone: tidak membuat puncak palsu di antara titik).
 * Sumbu Y selalu mulai dari 0. Crosshair vertikal, tooltip kustom, titik aktif, klik titik untuk detail.
 */
export function SmoothAreaChart({
  data, xKey, yKey, label, height = 220, xFormatter = (v) => String(v), tooltipLabel, valueFormatter, onPointClick, target, yMax, ariaLabel,
}: {
  data: Row[]; xKey: string; yKey: string; label: string; height?: number;
  xFormatter?: (v: string | number) => string; tooltipLabel?: (v: string | number) => string;
  valueFormatter?: (v: number | string) => React.ReactNode; onPointClick?: (row: Row, index: number) => void;
  target?: { value: number; label: string }; yMax?: number; ariaLabel: string;
}) {
  const reduce = useReducedMotion();
  const id = React.useId().replace(/:/g, "");
  const lastTouch = React.useRef<number | null>(null);
  const config: ChartConfig = { [yKey]: { label, color: "var(--s3-brand)" } };
  return (
    <div role="img" aria-label={ariaLabel}>
      <ChartContainer config={config} style={{ height }} className={onPointClick ? "[&_.recharts-surface]:cursor-pointer" : undefined}>
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
          onClick={(s, e) => {
            const i = Number(s?.activeTooltipIndex);
            if (!onPointClick || !Number.isFinite(i) || !data[i]) return;
            // Sentuhan: tap pertama hanya menampilkan tooltip, tap kedua di titik yang sama membuka detail.
            const native = (e as unknown as { nativeEvent?: { pointerType?: string } })?.nativeEvent;
            if (native?.pointerType === "touch" && lastTouch.current !== i) { lastTouch.current = i; return; }
            lastTouch.current = null;
            onPointClick(data[i], i);
          }}
        >
          <defs>
            <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--s3-brand)" stopOpacity={0.26} />
              <stop offset="100%" stopColor="var(--s3-brand)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="0" />
          <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} tickFormatter={xFormatter} tick={{ fill: "var(--s3-muted)", fontSize: 12 }} />
          <YAxis width={34} tickLine={false} axisLine={false} allowDecimals={false} domain={[0, yMax ?? "auto"]} tick={{ fill: "var(--s3-muted)", fontSize: 12 }} />
          {target ? <ReferenceLine y={target.value} stroke="var(--s3-muted)" strokeDasharray="4 4" label={{ value: target.label, position: "insideTopRight", fill: "var(--s3-muted)", fontSize: 11 }} /> : null}
          <Tooltip
            cursor={{ stroke: "var(--s3-action)", strokeWidth: 1, strokeDasharray: "3 3" }}
            content={({ active, payload, label: l }) => (
              <ChartTooltipContent active={active} payload={payload as unknown as TipItem[]} label={l as string}
                labelFormatter={(v) => (tooltipLabel ? tooltipLabel(v ?? "") : String(v))} valueFormatter={valueFormatter} />
            )}
          />
          <Area
            dataKey={yKey} type="monotone" stroke="var(--s3-brand)" strokeWidth={3} fill={`url(#fill-${id})`}
            dot={false} activeDot={{ r: 6, fill: "var(--s3-action)", stroke: "var(--s3-card)", strokeWidth: 3 }}
            isAnimationActive={!reduce} animationDuration={DUR.chart} animationEasing="ease-out"
          />
        </AreaChart>
      </ChartContainer>
    </div>
  );
}

/** Grafik batang (vertikal atau horizontal) untuk rincian di modal. */
export function SimpleBarChart({
  data, xKey, bars, height = 240, horizontal = false, xFormatter = (v) => String(v), tooltipLabel, valueFormatter, onBarClick, yMax, ariaLabel, stacked = false,
}: {
  data: Row[]; xKey: string; bars: { key: string; label: string; color: string }[]; height?: number; horizontal?: boolean;
  xFormatter?: (v: string | number) => string; tooltipLabel?: (v: string | number) => string; valueFormatter?: (v: number | string) => React.ReactNode;
  onBarClick?: (row: Row) => void; yMax?: number; ariaLabel: string; stacked?: boolean;
}) {
  const reduce = useReducedMotion();
  const config: ChartConfig = Object.fromEntries(bars.map((b) => [b.key, { label: b.label, color: b.color }]));
  return (
    <div role="img" aria-label={ariaLabel}>
      <ChartContainer config={config} style={{ height }}>
        <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 12, left: horizontal ? 8 : 0, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={horizontal} horizontal={!horizontal} />
          {horizontal ? (
            <>
              <XAxis type="number" tickLine={false} axisLine={false} domain={[0, yMax ?? "auto"]} allowDecimals={false} tick={{ fill: "var(--s3-muted)", fontSize: 12 }} />
              <YAxis type="category" dataKey={xKey} tickLine={false} axisLine={false} width={84} tickFormatter={xFormatter} tick={{ fill: "var(--s3-muted)", fontSize: 12 }} />
            </>
          ) : (
            <>
              <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} tickFormatter={xFormatter} tick={{ fill: "var(--s3-muted)", fontSize: 12 }} />
              <YAxis width={34} tickLine={false} axisLine={false} allowDecimals={false} domain={[0, yMax ?? "auto"]} tick={{ fill: "var(--s3-muted)", fontSize: 12 }} />
            </>
          )}
          <Tooltip
            cursor={{ fill: "var(--s3-soft)" }}
            content={({ active, payload, label: l }) => (
              <ChartTooltipContent active={active} payload={payload as unknown as TipItem[]} label={l as string}
                labelFormatter={(v) => (tooltipLabel ? tooltipLabel(v ?? "") : String(v))} valueFormatter={valueFormatter} />
            )}
          />
          {bars.map((b, i) => (
            <Bar key={b.key} dataKey={b.key} stackId={stacked ? "s" : undefined} fill={b.color}
              radius={stacked && i < bars.length - 1 ? 0 : horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]}
              isAnimationActive={!reduce} animationDuration={DUR.chart}
              onClick={onBarClick ? (d) => onBarClick((d as unknown as { payload: Row }).payload) : undefined}
              className={onBarClick ? "cursor-pointer" : undefined} />
          ))}
        </BarChart>
      </ChartContainer>
    </div>
  );
}

export type Slice = { key: string; label: string; value: number; color: string };

/**
 * Donut (Recharts Pie). Segmen tumbuh saat muncul, segmen yang disorot ditebalkan,
 * tooltip dan legenda menampilkan nilai + persen. Legenda bisa diklik.
 */
export function DonutChart({
  data, size = 150, center, onSelect, ariaLabel, showLegend = true,
}: { data: Slice[]; size?: number; center?: React.ReactNode; onSelect?: (key: string) => void; ariaLabel: string; showLegend?: boolean }) {
  const reduce = useReducedMotion();
  const [hover, setHover] = React.useState<string | null>(null);
  const total = data.reduce((a, b) => a + b.value, 0);
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  const config: ChartConfig = Object.fromEntries(data.map((d) => [d.key, { label: d.label, color: d.color }]));
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div role="img" aria-label={ariaLabel} className="relative shrink-0" style={{ width: size, height: size }}>
        <ChartContainer config={config} style={{ width: size, height: size }}>
          <PieChart>
            <Tooltip
              content={({ active, payload }) => {
                const p = (payload as unknown as { payload: Slice }[] | undefined)?.[0]?.payload;
                if (!active || !p) return null;
                return (
                  <div className="rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 py-2 text-[12px] shadow-[0_14px_30px_-14px_rgb(0_0_0/0.4)]">
                    <strong>{p.label}</strong>
                    <div className="s3-tnum">{p.value} dari {total} · {pct(p.value)}%</div>
                  </div>
                );
              }}
            />
            <Pie
              data={data} dataKey="value" nameKey="label" innerRadius="70%" outerRadius="96%" paddingAngle={data.length > 1 ? 2 : 0}
              cornerRadius={4} stroke="none" startAngle={90} endAngle={-270}
              isAnimationActive={!reduce} animationDuration={DUR.chart}
              onMouseEnter={(_, i) => setHover(data[i]?.key ?? null)} onMouseLeave={() => setHover(null)}
              onClick={onSelect ? (_, i) => data[i] && onSelect(data[i].key) : undefined}
            >
              {data.map((d) => (
                <Cell key={d.key} fill={d.color} opacity={hover && hover !== d.key ? 0.35 : 1} style={{ transition: "opacity 160ms", cursor: onSelect ? "pointer" : "default", outline: "none" }} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        {center ? <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{center}</div> : null}
      </div>
      {showLegend ? (
        <div className="min-w-[180px] flex-1">
          <ChartLegendContent
            items={data.map((d) => ({ key: d.key, label: d.label, color: d.color, value: <>{d.value} <span className="font-normal text-[var(--s3-muted)]">· {pct(d.value)}%</span></> }))}
            active={hover}
            onHover={setHover}
            onSelect={onSelect}
          />
        </div>
      ) : null}
    </div>
  );
}
