import clsx from "clsx";
import type { DayPoint, MemberStat } from "@/lib/dashboard";
import { Avatar } from "@/components/avatar";
import { formatDate } from "@/lib/date";

/** Cincin progres kecil, mis. laporan masuk 6/9. */
export function Ring({ value, total, size = 64, tone = "kobalt" }: { value: number; total: number; size?: number; tone?: "kobalt" | "hijau" | "kunyit" }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const p = total ? Math.min(1, value / total) : 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={7} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`var(--color-${tone})`} strokeWidth={7}
        strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} />
    </svg>
  );
}

/** Garis tren mini 10 hari kerja terakhir. */
export function Sparkline({ values, width = 96, height = 28, tone = "kobalt" }: { values: number[]; width?: number; height?: number; tone?: string }) {
  if (values.length < 2) return <svg width={width} height={height} aria-hidden />;
  const max = Math.max(1, ...values);
  const step = width / (values.length - 1);
  const pts = values.map((v, i) => [i * step, height - 3 - (v / max) * (height - 6)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="overflow-visible">
      <path d={`${d} L${width},${height} L0,${height} Z`} fill={`var(--color-${tone})`} opacity={0.1} />
      <path d={d} fill="none" stroke={`var(--color-${tone})`} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={2.5} fill={`var(--color-${tone})`} />
    </svg>
  );
}

/** Grafik harian periode: batang = to-do selesai (bayangan = total to-do), garis bawah = laporan masuk. */
export function TrendChart({ points, today }: { points: DayPoint[]; today: string }) {
  const max = Math.max(4, ...points.map((p) => p.total));
  const H = 220;
  const ticks = [0, Math.round(max / 2), max];
  const past = points.filter((p) => p.day <= today);
  const sum = (k: "done" | "total" | "reports" | "expected") => past.reduce((s, p) => s + p[k], 0);
  return (
    <div>
      <p className="sr-only">
        Ringkasan {past.length} hari kerja berjalan: {sum("done")} dari {sum("total")} to-do selesai, {sum("reports")} dari {sum("expected")} laporan masuk.
        {past.length > 0 && ` Hari terakhir (${formatDate(past[past.length - 1].day, { weekday: "long", day: "numeric", month: "long" })}): ${past[past.length - 1].done} dari ${past[past.length - 1].total} to-do selesai, ${past[past.length - 1].reports} dari ${past[past.length - 1].expected} laporan.`}
      </p>
      <div aria-hidden>
      <div className="flex gap-3">
        <div className="flex flex-col justify-between text-[11px] text-muted tabular-nums text-right w-6 shrink-0" style={{ height: H }}>
          {[...ticks].reverse().map((t) => <span key={t}>{t}</span>)}
        </div>
        <div className="relative flex-1 min-w-0">
          <div className="absolute inset-x-0 top-0 border-t border-dashed border-line" />
          <div className="absolute inset-x-0 border-t border-dashed border-line" style={{ top: H / 2 }} />
          <div className="relative flex items-end gap-[3px] sm:gap-1.5" style={{ height: H }}>
            {points.map((p) => {
              const future = p.day > today;
              const isToday = p.day === today;
              return (
                <div key={p.day} className="flex-1 h-full flex items-end justify-center group relative"
                  title={`${formatDate(p.day, { weekday: "short", day: "numeric", month: "short" })}: ${p.done}/${p.total} to-do selesai, ${p.reports}/${p.expected} laporan`}>
                  <div className={clsx("relative w-full max-w-7 rounded-t-md", future ? "border border-dashed border-line" : "bg-kobalt-soft")}
                    style={{ height: future ? 6 : `${(p.total / max) * 100}%` }}>
                    {!future && (
                      <div className={clsx("absolute inset-x-0 bottom-0 rounded-t-md", isToday ? "bg-kobalt/55" : "bg-kobalt")}
                        style={{ height: p.total ? `${(p.done / p.total) * 100}%` : 0 }} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="absolute inset-x-0 bottom-0 border-t border-line" />
        </div>
      </div>
      {/* Laporan masuk per hari */}
      <div className="flex gap-3 mt-2">
        <div className="w-6 shrink-0" />
        <div className="flex-1 flex gap-[3px] sm:gap-1.5">
          {points.map((p) => {
            const future = p.day > today;
            const r = p.expected ? p.reports / p.expected : 0;
            return (
              <div key={p.day} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full max-w-7 h-1.5 rounded-full bg-sunken overflow-hidden">
                  {!future && <div className={clsx("h-full rounded-full", r >= 1 ? "bg-hijau" : r >= 0.5 ? "bg-kunyit" : "bg-merah")} style={{ width: `${Math.max(r * 100, p.reports ? 8 : 0)}%` }} />}
                </div>
                <span className={clsx("text-[10px] tabular-nums", p.day === today ? "font-bold text-main" : "text-muted")}>{Number(p.day.slice(8))}</span>
              </div>
            );
          })}
        </div>
      </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-kobalt" />To-do selesai</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-kobalt-soft border border-line" />Total to-do</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-full bg-hijau" />Laporan masuk</span>
      </div>
    </div>
  );
}

type DayState = MemberStat["days"][string];
// Warna + simbol teks, supaya status terbaca tanpa membedakan warna.
const CELL: Record<DayState, string> = {
  tepat: "bg-hijau text-white dark:text-black",
  telat: "bg-kunyit text-black",
  kosong: "bg-merah text-white dark:text-black",
  "hari-ini": "border-2 border-dashed border-kobalt",
  nanti: "bg-sunken border border-line",
};
const SYMBOL: Record<DayState, string> = { tepat: "✓", telat: "!", kosong: "–", "hari-ini": "", nanti: "" };
const STATE_LABEL: Record<DayState, string> = { tepat: "tepat waktu", telat: "lewat 16.30", kosong: "tidak lapor", "hari-ini": "hari ini", nanti: "belum berjalan" };

/** Kalender disiplin laporan: baris = orang, kolom = hari kerja periode. */
export function DisciplineGrid({ stats, workdays, today }: { stats: MemberStat[]; workdays: string[]; today: string }) {
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="border-separate border-spacing-[3px]">
        <thead>
          <tr>
            <th />
            {workdays.map((d) => (
              <th key={d} className={clsx("text-[10px] font-semibold tabular-nums w-5", d === today ? "text-kobalt" : "text-muted")}>{Number(d.slice(8))}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => {
            const vals = workdays.map((d) => s.days[d]);
            const n = (k: DayState) => vals.filter((v) => v === k).length;
            return (
              <tr key={s.id}>
                <th scope="row" className="pr-3 text-left font-normal">
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <Avatar name={s.nickname} url={s.avatar} size={22} />
                    <span className="text-[13px] font-semibold">{s.nickname}</span>
                    <span className="sr-only">: {n("tepat")} hari tepat waktu, {n("telat")} hari lewat 16.30, {n("kosong")} hari tidak lapor.</span>
                  </div>
                </th>
                {workdays.map((d) => (
                  <td key={d} title={`${s.nickname}, ${formatDate(d, { weekday: "long", day: "numeric", month: "short" })}: ${STATE_LABEL[s.days[d]]}`} aria-hidden>
                    <div className={clsx("size-5 rounded-[5px] grid place-items-center text-[11px] font-extrabold leading-none", CELL[s.days[d]])}>{SYMBOL[s.days[d]]}</div>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className={clsx("size-4 rounded grid place-items-center text-[10px] font-extrabold", CELL.tepat)} aria-hidden>✓</span>Tepat waktu</span>
        <span className="inline-flex items-center gap-1.5"><span className={clsx("size-4 rounded grid place-items-center text-[10px] font-extrabold", CELL.telat)} aria-hidden>!</span>Lewat 16.30</span>
        <span className="inline-flex items-center gap-1.5"><span className={clsx("size-4 rounded grid place-items-center text-[10px] font-extrabold", CELL.kosong)} aria-hidden>–</span>Tidak lapor</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-4 rounded border-2 border-dashed border-kobalt" aria-hidden />Hari ini</span>
      </div>
    </div>
  );
}
