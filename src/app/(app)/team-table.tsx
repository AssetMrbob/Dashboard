"use client";
import { Fragment, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import { Avatar } from "@/components/sidebar";
import { formatTime } from "@/lib/date";
import type { DailyReport } from "@/lib/types";

export type TeamRow = {
  id: string; nickname: string; avatar: string | null; job: string; team: string;
  todoDone: number; todoTotal: number; report: DailyReport | null; periodReports: number;
};

export function TeamTable({ rows, workdaysElapsed, showTeam }: { rows: TeamRow[]; workdaysElapsed: number; showTeam: boolean; today: string }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="card overflow-hidden">
      <div className="px-5 pt-4 pb-2 text-[13px] font-medium">Hari ini</div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-line">
              <th className="font-medium px-5 py-2">Anggota</th>
              {showTeam && <th className="font-medium py-2 pr-3">Tim</th>}
              <th className="font-medium py-2 pr-3 text-right">To-do</th>
              <th className="font-medium py-2 pr-3">Laporan</th>
              <th className="font-medium py-2 pr-5 text-right whitespace-nowrap">Lapor periode</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.id}>
                <tr className="border-b border-line last:border-0 hover:bg-black/[.015] dark:hover:bg-white/[.02] cursor-pointer" onClick={() => setOpen(open === r.id ? null : r.id)}>
                  <td className="px-5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={r.nickname} url={r.avatar} size={26} />
                      <div className="min-w-0">
                        <div className="font-medium">{r.nickname}</div>
                        <div className="text-xs text-muted truncate">{r.job}</div>
                      </div>
                    </div>
                  </td>
                  {showTeam && <td className="py-2.5 pr-3 text-muted">{r.team}</td>}
                  <td className="py-2.5 pr-3 text-right tabular-nums">{r.todoDone}/{r.todoTotal}</td>
                  <td className="py-2.5 pr-3">
                    {r.report
                      ? <span className={clsx("chip", r.report.on_time ? "!bg-emerald-50 !text-emerald-700 dark:!bg-emerald-950/50 dark:!text-emerald-300" : "!bg-amber-50 !text-amber-800 dark:!bg-amber-950/50 dark:!text-amber-300")}>{formatTime(r.report.submitted_at)}{!r.report.on_time && " · telat"}</span>
                      : <span className="chip">Belum</span>}
                  </td>
                  <td className="py-2.5 pr-5 text-right tabular-nums text-muted">
                    <span className="inline-flex items-center gap-1">{r.periodReports}/{workdaysElapsed}<ChevronDown className={clsx("size-3.5 transition-transform", open === r.id && "rotate-180")} /></span>
                  </td>
                </tr>
                {open === r.id && (
                  <tr className="border-b border-line bg-black/[.015] dark:bg-white/[.02]">
                    <td colSpan={showTeam ? 5 : 4} className="px-5 py-4">
                      {r.report ? (
                        <div className="grid sm:grid-cols-3 gap-4 text-sm">
                          <div>
                            <div className="label">To-do saat lapor</div>
                            <ul className="space-y-1">
                              {r.report.todo_summary.map((t, i) => <li key={i} className={clsx(!t.done && "text-muted")}>{t.done ? "✓" : "○"} {t.title}</li>)}
                              {!r.report.todo_summary.length && <li className="text-muted">-</li>}
                            </ul>
                          </div>
                          <div><div className="label">Catatan</div><p className="whitespace-pre-line">{r.report.notes || "-"}</p></div>
                          <div><div className="label">Problem</div><p className="whitespace-pre-line">{r.report.problems || "-"}</p></div>
                        </div>
                      ) : <p className="text-sm text-muted">Belum mengirim laporan hari ini.</p>}
                      <Link href={`/todo?u=${r.id}`} className="inline-block mt-3 text-xs underline text-muted hover:text-main">Lihat to-do {r.nickname} →</Link>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
