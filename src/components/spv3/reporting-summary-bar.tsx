"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fadeUp } from "./motion";

export function ReportingSummaryBar({
  time, isPastDeadline, sent, members, missing, pending, onOpenReports, onOpenPending, actions,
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
      <button type="button" onClick={onOpenReports} className="s3-focus cursor-pointer rounded-lg text-left">
        <strong className="s3-tnum text-[22px]">{sent}/{members}</strong>{" "}
        <span className="text-[13px] text-[var(--s3-muted)]">lapor</span>
      </button>
      <button type="button" onClick={onOpenReports} className="s3-focus cursor-pointer rounded-lg text-left">
        <strong className="s3-tnum text-[22px] text-[var(--s3-bad)]">{missing}</strong>{" "}
        <span className="text-[13px] text-[var(--s3-muted)]">belum</span>
      </button>
      <Button size="pill" onClick={onOpenPending}>{pending} menunggu ACC</Button>
      {actions ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
    </motion.section>
  );
}
