"use client";

import * as React from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { ELAPSED, MEMBERS, REPORTS, TODAY } from "./fixtures";
import type { DailyReport, Profile } from "@/lib/types";
import { dayLabel, hhmm } from "./stats";
import { ABSENCE_LABEL, absenceOn, type Absence } from "@/lib/absences";

export type TimelineCellData = {
  date: string;
  report?: DailyReport;
  status: "tepat" | "telat" | "kosong" | "hari_ini_belum" | "absen";
  label: string;
  timeText: string;
  delayText?: string;
};

export function getMemberTimelineData(userId: string, dates = ELAPSED, reports = REPORTS, today = TODAY, absences: Absence[] = []): TimelineCellData[] {
  return dates.map((date) => {
    const report = reports.find((r) => r.user_id === userId && r.date === date);
    const isToday = date === today;

    if (report) {
      if (report.on_time) {
        return {
          date,
          report,
          status: "tepat",
          label: "Tepat Waktu",
          timeText: hhmm(report.submitted_at),
        };
      }
      return {
        date,
        report,
        status: "telat",
        label: "Terlambat",
        timeText: hhmm(report.submitted_at),
        delayText: "lewat batas 16:30 WIB",
      };
    }

    const off = absenceOn(absences, userId, date);
    if (off) {
      return {
        date,
        status: "absen",
        label: ABSENCE_LABEL[off.kind],
        timeText: ABSENCE_LABEL[off.kind],
        delayText: off.note ? off.note : "tercatat tidak masuk, tidak wajib lapor",
      };
    }

    if (isToday) {
      return {
        date,
        status: "hari_ini_belum",
        label: "Belum lapor hari ini",
        timeText: "—",
        delayText: "laporan belum dikirim hingga saat ini",
      };
    }

    return {
      date,
      status: "kosong",
      label: "Tidak mengirim laporan",
      timeText: "—",
      delayText: "tidak ada rekaman laporan",
    };
  });
}

export function ReportingTimeline({
  userIds,
  onSelectReport,
  onSelectDate,
  membersData = MEMBERS,
  dates = ELAPSED,
  reports = REPORTS,
  today = TODAY,
  absences = [],
}: {
  userIds: string[];
  onSelectReport: (userId: string, date: string) => void;
  onSelectDate?: (date: string) => void;
  membersData?: Profile[];
  dates?: string[];
  reports?: DailyReport[];
  today?: string;
  absences?: Absence[];
}) {
  const members = userIds
    .map((id) => membersData.find((m) => m.id === id))
    .filter((member): member is Profile => Boolean(member));

  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex flex-col gap-3">
        {/* Scrollable Timeline Grid */}
        <div className="s3-surface overflow-hidden rounded-[16px]">
          <div className="overflow-x-auto overscroll-contain">
            <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-[var(--s3-border)] bg-[var(--s3-nested)] text-[11px] font-semibold text-[var(--s3-muted)]">
                  <th scope="col" className="sticky left-0 z-10 w-[140px] bg-[var(--s3-nested)] px-4 py-3 shadow-[1px_0_0_var(--s3-border)]">
                    Anggota
                  </th>
                  {dates.map((d) => {
                    const isToday = d === today;
                    return (
                      <th
                        key={d}
                        scope="col"
                        className={cn(
                          "px-1.5 py-2.5 text-center font-medium",
                          isToday && "bg-[var(--s3-soft)] text-[var(--s3-action-text)] font-bold"
                        )}
                      >
                        {onSelectDate ? (
                          <button
                            type="button"
                            onClick={() => onSelectDate(d)}
                            title={`Lihat seluruh laporan tim pada ${dayLabel(d, { dateStyle: "medium" })}`}
                            className="s3-focus group inline-flex flex-col items-center rounded-md px-1 py-0.5 transition-colors hover:text-[var(--s3-action-text)] cursor-pointer"
                          >
                            <span className="text-[10px] text-[var(--s3-muted)] group-hover:text-[var(--s3-action-text)]">
                              {dayLabel(d, { weekday: "narrow" })}
                            </span>
                            <span className="s3-tnum text-[11px] font-semibold">{dayLabel(d, { day: "numeric" })}</span>
                          </button>
                        ) : (
                          <div className="flex flex-col items-center">
                            <span className="text-[10px] text-[var(--s3-muted)]">{dayLabel(d, { weekday: "narrow" })}</span>
                            <span className="s3-tnum text-[11px] font-semibold">{dayLabel(d, { day: "numeric" })}</span>
                          </div>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--s3-border)]">
                {members.map((m) => {
                  const timeline = getMemberTimelineData(m.id, dates, reports, today, absences);
                  return (
                    <tr key={m.id} className="transition-colors hover:bg-[var(--s3-nested)]/50">
                      <td className="sticky left-0 z-10 bg-[var(--s3-card)] px-4 py-3 shadow-[1px_0_0_var(--s3-border)]">
                        <div className="flex items-center gap-2">
                          <Avatar name={m.nickname} src={m.avatar_url} size={24} />
                          <span className="min-w-0 whitespace-normal break-words font-semibold leading-tight text-[var(--s3-text)]">{m.nickname}</span>
                        </div>
                      </td>
                      {timeline.map((cell) => {
                        const isToday = cell.date === today;
                        const hasReport = !!cell.report;

                        const content = (
                          <button
                            type="button"
                            disabled={!hasReport}
                            onClick={() => hasReport && onSelectReport(m.id, cell.date)}
                            className={cn(
                              "s3-focus s3-tnum mx-auto flex h-9 w-[44px] items-center justify-center rounded-lg text-[11.5px] transition-transform",
                              hasReport ? "cursor-pointer hover:scale-105" : "cursor-default opacity-85",
                              cell.status === "tepat" && "bg-[var(--s3-soft)] text-[var(--s3-action-text)] font-semibold",
                              cell.status === "telat" && "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)] font-bold",
                              cell.status === "kosong" && "bg-[var(--s3-bad-soft)] text-[var(--s3-bad)] font-bold",
                              cell.status === "hari_ini_belum" && "border border-dashed border-[var(--s3-bad)] bg-[var(--s3-bad-soft)]/40 text-[var(--s3-bad)] font-bold",
                              cell.status === "absen" && "bg-[var(--s3-nested)] text-[var(--s3-muted)] font-semibold text-[10.5px]",
                              isToday && "ring-1.5 ring-[var(--s3-brand)]"
                            )}
                            aria-label={`${m.nickname}, ${dayLabel(cell.date, { dateStyle: "medium" })}: ${cell.label} (${cell.timeText})`}
                          >
                            {cell.timeText}
                          </button>
                        );

                        return (
                          <td key={cell.date} className="p-1.5 text-center">
                            <Tooltip>
                              <TooltipTrigger asChild>{content}</TooltipTrigger>
                              <TooltipContent side="top" className="max-w-[220px] text-[11.5px] leading-snug">
                                <strong className="block text-[var(--s3-text)]">{m.nickname}</strong>
                                <span className="block text-[var(--s3-muted)]">{dayLabel(cell.date, { weekday: "long", day: "numeric", month: "short" })}</span>
                                <div className="mt-1 flex items-center gap-1.5 font-semibold">
                                  <span
                                    className={cn(
                                      "size-2 rounded-full",
                                      cell.status === "tepat" && "bg-[var(--s3-brand)]",
                                      cell.status === "telat" && "bg-[var(--s3-warn)]",
                                      (cell.status === "kosong" || cell.status === "hari_ini_belum") && "bg-[var(--s3-bad)]",
                                      cell.status === "absen" && "bg-[var(--s3-muted)]"
                                    )}
                                  />
                                  <span>{cell.label} ({cell.timeText})</span>
                                </div>
                                {cell.delayText ? (
                                  <span className="block text-[10.5px] text-[var(--s3-muted)] mt-0.5">{cell.delayText}</span>
                                ) : null}
                                {hasReport ? (
                                  <span className="mt-1 block text-[10.5px] text-[var(--s3-action-text)] font-medium">
                                    Klik untuk membuka laporan
                                  </span>
                                ) : (
                                  <span className="mt-1 block text-[10.5px] text-[var(--s3-muted)] italic">
                                    Tidak ada dokumen laporan
                                  </span>
                                )}
                              </TooltipContent>
                            </Tooltip>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-[11.5px] text-[var(--s3-muted)]">
          <span className="font-semibold text-[var(--s3-text)]">Keterangan:</span>
          <div className="flex items-center gap-1.5">
            <span className="size-3 rounded bg-[var(--s3-soft)] border border-[var(--s3-action)]/30" />
            <span>Tepat waktu (&le; 16:30 WIB)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-3 rounded bg-[var(--s3-warn-soft)] border border-[var(--s3-warn)]/30" />
            <span>Terlambat (&gt; 16:30 WIB)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-3 rounded bg-[var(--s3-bad-soft)] border border-[var(--s3-bad)]/30" />
            <span>Kosong / Belum lapor (—)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-3 rounded bg-[var(--s3-nested)] border border-[var(--s3-border)]" />
            <span>Sakit / Izin / Cuti</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-3 rounded border-1.5 border-[var(--s3-brand)]" />
            <span>Hari ini ({dayLabel(today, { day: "numeric", month: "short" })})</span>
          </div>
          <span className="text-[11px] italic ml-auto max-sm:ml-0">
            *Klik sel bertanggal untuk membaca dokumen laporan asli.
          </span>
        </div>
      </div>
    </TooltipProvider>
  );
}
