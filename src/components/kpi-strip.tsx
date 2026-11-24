import clsx from "clsx";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { Insight, Tile, Tone } from "@/lib/insight";

const BAR: Record<Tone, string> = { good: "bg-hijau", info: "bg-kobalt", warn: "bg-kunyit", bad: "bg-merah" };
const TEXT: Record<Tone, string> = { good: "text-hijau", info: "text-kobalt", warn: "text-kunyit-text", bad: "text-merah" };
const ICON = { good: CircleCheck, info: Info, warn: TriangleAlert, bad: CircleAlert } as const;

/**
 * Baris angka ringkas di atas halaman (gaya Target KPI): angka besar, batang kemajuan,
 * target, dan kata status. Warna hanya pelengkap: selalu ada teks dan ikon.
 */
export function KpiStrip({ tiles, label }: { tiles: Tile[]; label: string }) {
  return (
    <ul aria-label={label} className={clsx("grid gap-3 grid-cols-1 sm:grid-cols-2", tiles.length >= 5 ? "lg:grid-cols-5" : "lg:grid-cols-4")}>
      {tiles.map((t) => {
        const Icon = ICON[t.tone];
        return (
          <li key={t.label} className="card p-4 min-w-0">
            <div className="text-[13px] text-muted font-medium">{t.label}</div>
            <div className="mt-2 text-[26px] sm:text-[28px] leading-none font-extrabold tracking-tight tabular-nums">{t.value}</div>
            {t.pct !== undefined && (
              <div className="mt-3 h-1.5 rounded-full bg-sunken overflow-hidden" role="presentation">
                <div className={clsx("h-full rounded-full", BAR[t.tone])} style={{ width: `${Math.max(0, Math.min(100, t.pct))}%` }} />
              </div>
            )}
            <div className={clsx("mt-2 flex items-center gap-1.5 text-xs font-semibold", TEXT[t.tone])}>
              <Icon className="size-3.5 shrink-0" aria-hidden />{t.status}
            </div>
            {(t.sub || t.target) && (
              <div className="mt-1 text-xs text-muted">
                {t.sub}{t.sub && t.target && " · "}{t.target}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Daftar insight singkat. Urutan: yang paling mendesak dulu (diurutkan oleh pemanggil). */
export function InsightList({ items, title = "Insight" }: { items: Insight[]; title?: string }) {
  if (!items.length) return null;
  return (
    <section className="card p-4 sm:p-5" aria-label={title}>
      <h2 className="text-[15px] font-bold tracking-tight mb-3">{title}</h2>
      <ul className="space-y-2.5">
        {items.map((i, n) => {
          const Icon = ICON[i.tone];
          return (
            <li key={n} className="flex items-start gap-2.5 text-sm leading-snug">
              <Icon className={clsx("size-4 mt-0.5 shrink-0", TEXT[i.tone])} aria-hidden />
              <span>{i.text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
