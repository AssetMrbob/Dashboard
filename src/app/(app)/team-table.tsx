"use client";
import { Fragment, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ChevronDown, Check, Circle } from "lucide-react";
import { Avatar, Pill, TeamPill } from "@/components/avatar";
import { formatTime } from "@/lib/date";
import type { MemberStat } from "@/lib/dashboard";

const tone = (p: number): "good" | "info" | "warn" | "bad" => (p >= 100 ? "good" : p >= 80 ? "info" : p >= 60 ? "warn" : "bad");

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-[2px] h-6" aria-hidden>
      {values.map((v, i) => (
        <span key={i} className={clsx("w-[5px] rounded-sm", v ? "bg-kobalt" : "bg-sunken border border-line")} style={{ height: v ? `${Math.max(15, (v / max) * 100)}%` : 4 }} />
      ))}
    </div>
  );
}

export function TeamTable({ rows, elapsed, showTeam }: { rows: MemberStat[]; elapsed: number; showTeam: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const maxDone = Math.max(1, ...rows.map((r) => r.periodDone));
  const sorted = [...rows].sort((a, b) => b.periodDone - a.periodDone || b.discipline - a.discipline);
  const cols = showTeam ? 8 : 7;

  return (
    <div className="overflow-x-auto -mx-5">
      <table className="w-full text-sm min-w-[760px]">
        <thead>
          <tr className="text-left text-xs text-muted border-y border-line bg-sunken">
            <th className="font-semibold pl-5 py-2.5">Anggota</th>
            {showTeam && <th className="font-semibold py-2.5 pr-3">Tim</th>}
            <th className="font-semibold py-2.5 pr-3">Hari ini</th>
            <th className="font-semibold py-2.5 pr-3 w-48">To-do selesai periode</th>
            <th className="font-semibold py-2.5 pr-3 text-right">Output</th>
            <th className="font-semibold py-2.5 pr-3">10 hari</th>
            <th className="font-semibold py-2.5 pr-3">Disiplin laporan</th>
            <th className="w-12"><span className="sr-only">Laporan</span></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <Fragment key={r.id}>
              <tr className="border-b border-line hover:bg-sunken/60 cursor-pointer" onClick={() => setOpen(open === r.id ? null : r.id)}>
                <td className="pl-5 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={r.nickname} url={r.avatar} size={34} />
                    <div className="min-w-0">
                      <div className="font-bold">{r.nickname}</div>
                      <div className="text-xs text-muted truncate">{r.job}</div>
                    </div>
                  </div>
                </td>
                {showTeam && <td className="py-3 pr-3"><TeamPill slug={r.teamSlug} name={r.teamName} /></td>}
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2">
                    {r.todayReport
                      ? <Pill tone={r.todayReport.on_time ? "good" : "warn"}>{formatTime(r.todayReport.submitted_at)}<span className="sr-only">{r.todayReport.on_time ? ", tepat waktu" : ", terlambat"}</span></Pill>
                      : <Pill>Belum lapor</Pill>}
                    <span className="text-xs text-muted tabular-nums">{r.todayDone}/{r.todayTotal}</span>
                  </div>
                </td>
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex-1 h-2 rounded-full bg-sunken overflow-hidden">
                      <div className="h-full rounded-full bg-kobalt" style={{ width: `${(r.periodDone / maxDone) * 100}%` }} />
                    </div>
                    <span className="font-bold tabular-nums w-7 text-right">{r.periodDone}</span>
                  </div>
                </td>
                <td className="py-3 pr-3 text-right tabular-nums">
                  <span className="font-semibold">{r.outputs}</span>
                  {r.approved > 0 && <span className="text-xs text-hijau ml-1">({r.approved} ACC)</span>}
                </td>
                <td className="py-3 pr-3"><Spark values={r.spark} /></td>
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2">
                    <Pill tone={tone(r.discipline)}>{r.discipline}%</Pill>
                    <span className="text-xs text-muted tabular-nums">{r.reported}/{elapsed}</span>
                  </div>
                </td>
                <td className="py-1 pr-3 text-muted">
                  {/* Tombol untuk keyboard & pembaca layar; klik baris tetap berfungsi untuk mouse. */}
                  <button type="button" className="btn-ghost h-9 px-2" aria-expanded={open === r.id} aria-controls={`laporan-${r.id}`}
                    aria-label={`${open === r.id ? "Tutup" : "Buka"} laporan ${r.nickname}`}
                    onClick={(e) => { e.stopPropagation(); setOpen(open === r.id ? null : r.id); }}>
                    <ChevronDown className={clsx("size-4 transition-transform", open === r.id && "rotate-180")} aria-hidden />
                  </button>
                </td>
              </tr>
              {open === r.id && (
                <tr id={`laporan-${r.id}`} className="border-b border-line bg-sunken/60">
                  <td colSpan={cols} className="px-5 py-4">
                    {r.todayReport ? (
                      <div className="grid sm:grid-cols-3 gap-5 text-sm">
                        <div>
                          <div className="label">To-do saat lapor</div>
                          <ul className="space-y-1.5">
                            {r.todayReport.todo_summary.map((t, i) => (
                              <li key={i} className={clsx("flex gap-2", !t.done && "text-muted")}>
                                {t.done ? <Check className="size-4 text-hijau shrink-0 mt-0.5" strokeWidth={3} aria-label="Selesai" /> : <Circle className="size-4 shrink-0 mt-0.5 opacity-40" aria-label="Belum selesai" />}{t.title}
                              </li>
                            ))}
                            {!r.todayReport.todo_summary.length && <li className="text-muted">Tidak ada</li>}
                          </ul>
                        </div>
                        <div><div className="label">Catatan</div><p className="whitespace-pre-line">{r.todayReport.notes || "Tidak ada"}</p></div>
                        <div><div className="label">Problem</div><p className="whitespace-pre-line">{r.todayReport.problems || "Tidak ada"}</p></div>
                      </div>
                    ) : <p className="text-sm text-muted">{r.nickname} belum mengirim laporan hari ini.</p>}
                    <Link href={`/todo?u=${r.id}`} className="inline-block mt-3 text-xs font-semibold text-kobalt">Buka to-do {r.nickname}</Link>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
