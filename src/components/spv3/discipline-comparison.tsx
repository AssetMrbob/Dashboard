"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";

export type ComparisonItem = {
  id?: string;
  name: string;
  value: number;
  sub: string;
  isBenchmark?: boolean;
};

export function DisciplineComparison({
  items,
  benchmark = 87,
  onSelectMember,
}: {
  items: ComparisonItem[];
  benchmark?: number;
  onSelectMember?: (id: string) => void;
}) {
  return (
    <div className="s3-surface flex flex-col gap-4 rounded-[16px] p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--s3-border)] pb-2.5">
        <div>
          <h4 className="m-0 text-[13px] font-bold text-[var(--s3-text)]">Perbandingan Disiplin vs Benchmark Tim</h4>
          <p className="m-0 text-[11.5px] text-[var(--s3-muted)]">Skor dihitung dari akumulasi laporan tepat waktu &divide; hari wajib periode berjalan</p>
        </div>
        <span className="rounded-full bg-[var(--s3-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--s3-action-text)]">
          Benchmark Tim: {benchmark}%
        </span>
      </div>

      <div className="flex flex-col gap-3.5">
        {items.map((it) => {
          const isBelow = it.value < benchmark;
          return (
            <div key={it.name} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <div className="flex items-center gap-2">
                  {it.id && onSelectMember ? (
                    <button
                      type="button"
                      onClick={() => onSelectMember(it.id!)}
                      className="s3-focus font-semibold text-[var(--s3-text)] hover:text-[var(--s3-action-text)] cursor-pointer"
                    >
                      {it.name}
                    </button>
                  ) : (
                    <span className="font-semibold text-[var(--s3-text)]">{it.name}</span>
                  )}
                  {it.isBenchmark ? (
                    <span className="rounded bg-[var(--s3-nested)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--s3-muted)]">
                      Rata-rata Tim
                    </span>
                  ) : (
                    <span className={cn("text-[11px] font-medium", isBelow ? "text-[var(--s3-bad)]" : "text-[var(--s3-action-text)]")}>
                      {isBelow ? `-${benchmark - it.value} pp dari rata-rata` : `+${it.value - benchmark} pp di atas rata-rata`}
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1.5">
                  <strong className="s3-tnum text-[15px] font-bold text-[var(--s3-text)]">
                    <CountUp value={it.value} suffix="%" />
                  </strong>
                </div>
              </div>

              {/* Progress track */}
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[var(--s3-track)]">
                {/* Benchmark marker indicator line */}
                <div
                  className="absolute top-0 bottom-0 z-10 w-[2px] bg-[var(--s3-text)] opacity-40"
                  style={{ left: `${benchmark}%` }}
                  title={`Benchmark rata-rata tim (${benchmark}%)`}
                />
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    it.isBenchmark
                      ? "bg-[var(--s3-muted)] opacity-80"
                      : isBelow
                      ? "bg-[var(--s3-brand)]"
                      : "bg-[var(--s3-action)]"
                  )}
                  style={{ width: `${Math.min(100, Math.max(0, it.value))}%` }}
                />
              </div>

              <div className="text-[11px] text-[var(--s3-muted)]">{it.sub}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
