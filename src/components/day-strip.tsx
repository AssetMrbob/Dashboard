"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { Clock, CheckCircle2, AlertTriangle, AlertCircle } from "lucide-react";
import { nowWib, REPORT_DEADLINE_MIN, REPORT_REMINDER_MIN } from "@/lib/date";

const START = 8 * 60; // 08.00
const END = 17 * 60; // 17.00
const pct = (m: number) => `${Math.min(100, Math.max(0, ((m - START) / (END - START)) * 100))}%`;
const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;

/**
 * Garis hari kerja visual 08.00–17.00 dengan indikator waktu nyata (WIB),
 * zona pengingat 16.00, dan zona batas laporan 16.30.
 */
export function DayStrip({ done }: { done: boolean }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(nowWib().minutes);
    tick();
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, []);

  const n = now ?? START;
  const isBeforeWork = n < START;
  const isAfterWork = n > END;
  const isLate = n > REPORT_DEADLINE_MIN;
  const isReminder = n >= REPORT_REMINDER_MIN && !isLate;
  const left = REPORT_DEADLINE_MIN - n;

  // Status visual icon & message
  const statusInfo = () => {
    if (now === null) return { text: "Memuat waktu...", icon: Clock, tone: "text-muted" };
    if (done) {
      return {
        text: "Semua laporan hari ini sudah terkirim",
        badge: "Tuntas Tepat Waktu",
        badgeClass: "bg-hijau-soft text-hijau border-hijau/20",
        icon: CheckCircle2,
        tone: "text-hijau",
      };
    }
    if (isLate) {
      return {
        text: `Melewati batas 16.30 (${Math.abs(left)} menit lalu)`,
        badge: "Terlambat",
        badgeClass: "bg-merah-soft text-merah border-merah/20",
        icon: AlertCircle,
        tone: "text-merah",
      };
    }
    if (isReminder) {
      return {
        text: `${left} menit lagi menuju batas 16.30`,
        badge: "Segera Kirim",
        badgeClass: "bg-kunyit-soft text-kunyit-text border-kunyit/20",
        icon: AlertTriangle,
        tone: "text-kunyit-text",
      };
    }
    if (isBeforeWork) {
      return {
        text: "Sebelum jam kerja dimulai (08.00 WIB)",
        badge: "Persiapan",
        badgeClass: "bg-sunken text-muted border-line",
        icon: Clock,
        tone: "text-muted",
      };
    }
    const hoursLeft = Math.floor(left / 60);
    const minsLeft = left % 60;
    return {
      text: `${hoursLeft > 0 ? `${hoursLeft} jam ` : ""}${minsLeft} menit lagi hingga batas laporan 16.30`,
      badge: "Waktu Normal",
      badgeClass: "bg-kobalt-soft text-kobalt border-kobalt/20",
      icon: Clock,
      tone: "text-kobalt",
    };
  };

  const status = statusInfo();
  const Icon = status.icon;

  return (
    <div className="rounded-2xl bg-surface p-4 border border-line shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className={clsx("size-4 shrink-0", status.tone)} />
          <span className="text-xs sm:text-[13px] font-bold text-main truncate">
            {status.text}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {status.badge && (
            <span
              className={clsx(
                "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border",
                status.badgeClass
              )}
            >
              {status.badge}
            </span>
          )}
          <span className="text-xs font-semibold tabular-nums text-muted bg-sunken px-2 py-0.5 rounded-md border border-line">
            {now !== null ? `${hhmm(n)} WIB` : "WIB"}
          </span>
        </div>
      </div>

      {/* Baris Timeline Utama */}
      <div className="relative h-3 rounded-full bg-sunken border border-line overflow-hidden">
        {/* Zona Pengingat (16.00 - 16.30) */}
        <div
          className="absolute inset-y-0 bg-kunyit/20"
          style={{ left: pct(REPORT_REMINDER_MIN), right: `${100 - parseFloat(pct(REPORT_DEADLINE_MIN))}%` }}
          title="Zona Pengingat: 16.00 - 16.30"
        />
        {/* Zona Batas Merah (16.30 - 17.00) */}
        <div
          className="absolute inset-y-0 bg-merah/25"
          style={{ left: pct(REPORT_DEADLINE_MIN), right: 0 }}
          title="Zona Terlambat: lewat 16.30"
        />

        {/* Progress Waktu Berjalan */}
        <div
          className={clsx(
            "absolute inset-y-0 left-0 rounded-full transition-all duration-700",
            done
              ? "bg-gradient-to-r from-hijau/80 to-hijau"
              : isLate
              ? "bg-gradient-to-r from-merah/80 to-merah"
              : isReminder
              ? "bg-gradient-to-r from-kunyit/80 to-kunyit"
              : "bg-gradient-to-r from-kobalt/80 to-kobalt"
          )}
          style={{ width: pct(n) }}
        />
      </div>

      {/* Label Titik-titik Jam Kerja */}
      <div className="relative h-5 mt-1.5 text-[10px] text-muted tabular-nums select-none">
        <span className="absolute left-0 font-medium">08.00 Mulai</span>
        <span className="absolute -translate-x-1/2 font-medium" style={{ left: pct(12 * 60) }}>
          12.00
        </span>
        <span
          className="absolute -translate-x-full font-bold text-kunyit-text"
          style={{ left: pct(REPORT_REMINDER_MIN) }}
        >
          16.00 Ingatkan
        </span>
        <span
          className="absolute font-black text-merah pl-1"
          style={{ left: pct(REPORT_DEADLINE_MIN) }}
        >
          16.30 Batas
        </span>
      </div>
    </div>
  );
}
