"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fadeUp } from "./motion";

export function ReportingSummaryBar({
  time, isPastDeadline, sent, members, missing, pending, onOpenReports, onOpenPending, actions, onTime, late,
}: {
  time: string;
  isPastDeadline: boolean;
  sent: number;
  members: number;
  missing: number;
  pending: number;
  onOpenReports: () => void;
  onOpenPending: () => void;
  actions?: ReactNode;
  /** Opsional: rincian tepat/terlambat. Bila diisi, tampil sebagai bar bertingkat (menggantikan kartu Laporan hari ini). */
  onTime?: number;
  late?: number;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.section
      variants={reduce ? undefined : fadeUp}
      aria-label="Ringkasan laporan hari ini"
      className="s3-surface flex flex-wrap items-center gap-x-7 gap-y-3 px-5 py-3.5"
    >
      <div className="flex flex-1 basis-[220px] items-center gap-2.5">
        <span aria-hidden className={cn("size-2.5 rounded-full", isPastDeadline ? "bg-[var(--s3-warn-fill)]" : "bg-[var(--s3-action)]")} />
        <span>
          <strong className="text-[15px]">{time}</strong>{" "}
          <span className="text-[13px] text-[var(--s3-muted)]">
            · {isPastDeadline ? "lewat batas 16:30" : "batas kirim 16:30"}
          </span>
        </span>
      </div>
      {onTime !== undefined && late !== undefined ? (
        <button type="button" onClick={onOpenReports} aria-label={`Laporan ${sent} dari ${members}: ${onTime} tepat, ${late} terlambat, ${missing} belum. Buka rincian`}
          className="s3-focus flex min-w-[260px] flex-[1.4] cursor-pointer flex-col gap-1.5 rounded-lg text-left">
          <span className="flex items-baseline gap-1.5"><strong className="s3-tnum text-[22px] leading-none">{sent}/{members}</strong><span className="text-[13px] text-[var(--s3-muted)]">lapor</span></span>
          <span aria-hidden className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
            <span className="h-full rounded-full bg-[var(--s3-action)]" style={{ flex: onTime }} />
            {late > 0 && <span className="h-full rounded-full bg-[var(--s3-warn-fill)]" style={{ flex: late }} />}
            {missing > 0 && <span className="h-full rounded-full bg-[var(--s3-bad)] opacity-70" style={{ flex: missing }} />}
          </span>
          <span className="s3-tnum flex flex-wrap gap-x-3 text-[12px] text-[var(--s3-muted)]">
            <span><strong className="text-[var(--s3-text)]">{onTime}</strong> tepat</span>
            <span><strong className="text-[var(--s3-warn)]">{late}</strong> terlambat</span>
            <span><strong className="text-[var(--s3-bad)]">{missing}</strong> belum</span>
          </span>
        </button>
      ) : (<>
      <button type="button" onClick={onOpenReports} className="s3-focus cursor-pointer rounded-lg text-left">
        <strong className="s3-tnum text-[22px]">{sent}/{members}</strong>{" "}
        <span className="text-[13px] text-[var(--s3-muted)]">lapor</span>
      </button>
      <button type="button" onClick={onOpenReports} className="s3-focus cursor-pointer rounded-lg text-left">
        <strong className="s3-tnum text-[22px] text-[var(--s3-bad)]">{missing}</strong>{" "}
        <span className="text-[13px] text-[var(--s3-muted)]">belum</span>
      </button>
      </>)}
      <Button size="pill" onClick={onOpenPending}>{pending} menunggu ACC</Button>
      {actions ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
    </motion.section>
  );
}
