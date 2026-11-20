"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { nowWib, REPORT_DEADLINE_MIN, REPORT_REMINDER_MIN } from "@/lib/date";

const START = 8 * 60;  // 08.00
const END = 17 * 60;   // 17.00
const pct = (m: number) => `${Math.min(100, Math.max(0, ((m - START) / (END - START)) * 100))}%`;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;

/** Garis hari kerja 08.00–17.00 dengan posisi sekarang, pengingat 16.00, dan batas laporan 16.30. */
export function DayStrip({ done }: { done: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(nowWib().minutes);
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  const n = now ?? START;
  const late = n > REPORT_DEADLINE_MIN;
  const left = REPORT_DEADLINE_MIN - n;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-2.5">
        <span className="text-sm font-semibold">
          {now === null ? " " : done ? "Laporan hari ini sudah terkirim" : late ? `Lewat batas 16.30, ${-left} menit` : left <= 60 ? `${left} menit lagi sampai batas laporan` : `${Math.floor(left / 60)} jam ${left % 60} menit lagi sampai batas laporan`}
        </span>
        <span className="text-xs text-muted tabular-nums">{now !== null && `Sekarang ${hhmm(n)} WIB`}</span>
      </div>
      <div className="relative h-2.5 rounded-full bg-sunken border border-line overflow-hidden">
        <div className="absolute inset-y-0 bg-merah-soft" style={{ left: pct(REPORT_DEADLINE_MIN), right: 0 }} />
        <div className={clsx("absolute inset-y-0 left-0 rounded-full transition-[width] duration-700", done ? "bg-hijau" : late ? "bg-merah" : n >= REPORT_REMINDER_MIN ? "bg-kunyit" : "bg-kobalt")} style={{ width: pct(n) }} />
      </div>
      <div className="relative h-5 mt-1 text-[11px] text-muted tabular-nums">
        <span className="absolute left-0">08.00</span>
        <span className="absolute -translate-x-1/2" style={{ left: pct(12 * 60) }}>12.00</span>
        <span className="absolute -translate-x-full font-semibold text-[#9a6a00] dark:text-kunyit" style={{ left: pct(REPORT_REMINDER_MIN) }}>16.00</span>
        <span className="absolute font-semibold text-merah pl-1" style={{ left: pct(REPORT_DEADLINE_MIN) }}>16.30</span>
      </div>
    </div>
  );
}
