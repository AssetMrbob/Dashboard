"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ChevronDown, Check, Circle, AlertCircle, Search, Trophy, Medal } from "lucide-react";
import { Avatar, Pill, TeamPill } from "@/components/avatar";
import { formatTime } from "@/lib/date";
import type { MemberStat } from "@/lib/dashboard";

const tone = (p: number): "good" | "info" | "warn" | "bad" =>
  p >= 100 ? "good" : p >= 80 ? "info" : p >= 60 ? "warn" : "bad";

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-[2px] h-6" aria-hidden>
      {values.map((v, i) => (
        <span
          key={i}
          className={clsx("w-[5px] rounded-xs transition-all duration-300", v ? "bg-kobalt" : "bg-sunken border border-line")}
          style={{ height: v ? `${Math.max(18, (v / max) * 100)}%` : 4 }}
          title={`${v} to-do`}
        />
      ))}
    </div>
  );
}

export function TeamTable({
  rows,
  elapsed,
  showTeam,
}: {
  rows: MemberStat[];
  elapsed: number;
  showTeam: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const maxDone = Math.max(1, ...rows.map((r) => r.periodDone));

  // Filter & sort
  const filteredRows = useMemo(() => {
    let result = [...rows];
    if (teamFilter !== "all") {
      result = result.filter((r) => r.teamSlug === teamFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (r) => r.nickname.toLowerCase().includes(q) || r.job.toLowerCase().includes(q)
      );
    }
    return result.sort((a, b) => b.periodDone - a.periodDone || b.discipline - a.discipline);
  }, [rows, teamFilter, searchQuery]);

  const cols = showTeam ? 9 : 8;

  return (
    <div className="space-y-3">
      {/* Filter Bar & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        {showTeam && (
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-sunken border border-line text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTeamFilter("all")}
              className={clsx(
                "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                teamFilter === "all" ? "bg-[var(--surface)] text-main font-bold shadow-xs" : "text-muted hover:text-main"
              )}
            >
              Semua Tim ({rows.length})
            </button>
            <button
              type="button"
              onClick={() => setTeamFilter("sosmed")}
              className={clsx(
                "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                teamFilter === "sosmed" ? "bg-[var(--surface)] text-sosmed font-bold shadow-xs" : "text-muted hover:text-main"
              )}
            >
              Sosmed ({rows.filter((r) => r.teamSlug === "sosmed").length})
            </button>
            <button
              type="button"
              onClick={() => setTeamFilter("marketing")}
              className={clsx(
                "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                teamFilter === "marketing" ? "bg-[var(--surface)] text-marketing font-bold shadow-xs" : "text-muted hover:text-main"
              )}
            >
              Marketing ({rows.filter((r) => r.teamSlug === "marketing").length})
            </button>
          </div>
        )}

        <div className="relative min-w-48 flex-1 sm:max-w-xs ml-auto">
          <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted pointer-events-none" />
          <input
            type="text"
            placeholder="Cari anggota atau peran..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-line bg-[var(--surface)] text-xs outline-none focus:border-kobalt transition-colors"
          />
        </div>
      </div>

      {/* Tabel Kinerja */}
      <div className="overflow-x-auto -mx-5 border-y border-line sm:border sm:rounded-2xl bg-[var(--surface)]">
        <table className="w-full text-sm min-w-[800px] border-collapse">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-line bg-sunken/60">
              <th className="font-semibold pl-5 py-3 w-10 text-center">#</th>
              <th className="font-semibold py-3 pr-3">Anggota</th>
              {showTeam && <th className="font-semibold py-3 pr-3">Tim</th>}
              <th className="font-semibold py-3 pr-3">Hari Ini</th>
              <th className="font-semibold py-3 pr-3 w-48">To-do Selesai Periode</th>
              <th className="font-semibold py-3 pr-3 text-right">Output</th>
              <th className="font-semibold py-3 pr-3">10 Hari</th>
              <th className="font-semibold py-3 pr-3">Disiplin</th>
              <th className="w-12 pr-4 text-center">
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredRows.map((r, rankIdx) => {
              const rank = rankIdx + 1;
              const isTop1 = rank === 1;
              const isTop2 = rank === 2;
              const isTop3 = rank === 3;

              return (
                <Fragment key={r.id}>
                  <tr
                    className={clsx(
                      "hover:bg-sunken/60 transition-colors cursor-pointer group",
                      open === r.id && "bg-sunken/40"
                    )}
                    onClick={() => setOpen(open === r.id ? null : r.id)}
                  >
                    {/* Ranking Rank */}
                    <td className="pl-5 py-3 text-center">
                      {isTop1 ? (
                        <span className="size-6 rounded-full bg-amber-400/20 text-amber-500 font-black text-xs inline-flex items-center justify-center">
                          <Trophy className="size-3.5" />
                        </span>
                      ) : isTop2 ? (
                        <span className="size-6 rounded-full bg-slate-300/30 text-slate-500 font-black text-xs inline-flex items-center justify-center">
                          <Medal className="size-3.5" />
                        </span>
                      ) : isTop3 ? (
                        <span className="size-6 rounded-full bg-amber-700/20 text-amber-700 dark:text-amber-500 font-black text-xs inline-flex items-center justify-center">
                          <Medal className="size-3.5" />
                        </span>
                      ) : (
                        <span className="text-xs text-muted font-bold tabular-nums">{rank}</span>
                      )}
                    </td>

                    {/* Info Anggota */}
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={r.nickname} url={r.avatar} size={34} />
                        <div className="min-w-0">
                          <div className="font-bold text-main tracking-tight group-hover:text-kobalt transition-colors">
                            {r.nickname}
                          </div>
                          <div className="text-xs text-muted truncate max-w-[150px]">{r.job}</div>
                        </div>
                      </div>
                    </td>

                    {/* Tim (Admin Only) */}
                    {showTeam && (
                      <td className="py-3 pr-3">
                        <TeamPill slug={r.teamSlug} name={r.teamName} />
                      </td>
                    )}

                    {/* Status Laporan Hari Ini */}
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        {r.todayReport ? (
                          <Pill tone={r.todayReport.on_time ? "good" : "warn"}>
                            {formatTime(r.todayReport.submitted_at)}
                            <span className="sr-only">
                              {r.todayReport.on_time ? ", tepat waktu" : ", terlambat"}
                            </span>
                          </Pill>
                        ) : (
                          <Pill tone="neutral">Belum lapor</Pill>
                        )}
                        <span className="text-xs text-muted tabular-nums font-semibold">
                          {r.todayDone}/{r.todayTotal}
                        </span>
                      </div>
                    </td>

                    {/* Progress To-do Selesai */}
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-sunken overflow-hidden border border-line/40">
                          <div
                            className="h-full rounded-full bg-kobalt transition-all duration-500"
                            style={{ width: `${(r.periodDone / maxDone) * 100}%` }}
                          />
                        </div>
                        <span className="font-extrabold tabular-nums w-8 text-right text-main">
                          {r.periodDone}
                        </span>
                      </div>
                    </td>

                    {/* Output & ACC */}
                    <td className="py-3 pr-3 text-right tabular-nums">
                      <span className="font-bold text-main">{r.outputs}</span>
                      {r.approved > 0 && (
                        <span className="text-xs text-hijau font-semibold ml-1.5">
                          ({r.approved} ACC)
                        </span>
                      )}
                    </td>

                    {/* Sparkline 10 Hari */}
                    <td className="py-3 pr-3">
                      <Spark values={r.spark} />
                    </td>

                    {/* Disiplin */}
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <Pill tone={tone(r.discipline)}>{r.discipline}%</Pill>
                        <span className="text-xs text-muted tabular-nums">
                          {r.reported}/{elapsed}
                        </span>
                      </div>
                    </td>

                    {/* Tombol Expand */}
                    <td className="py-1 pr-4 text-center">
                      <button
                        type="button"
                        className="btn-ghost size-8 p-0 rounded-lg"
                        aria-expanded={open === r.id}
                        aria-controls={`laporan-${r.id}`}
                        aria-label={`${open === r.id ? "Tutup" : "Buka"} laporan ${r.nickname}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpen(open === r.id ? null : r.id);
                        }}
                      >
                        <ChevronDown
                          className={clsx(
                            "size-4 text-muted transition-transform duration-200",
                            open === r.id && "rotate-180 text-kobalt"
                          )}
                          aria-hidden
                        />
                      </button>
                    </td>
                  </tr>

                  {/* Panel Detail Laporan Hari Ini yang Terbuka */}
                  {open === r.id && (
                    <tr id={`laporan-${r.id}`} className="bg-sunken/50 border-b border-line animate-in fade-in duration-200">
                      <td colSpan={cols} className="px-5 py-4">
                        {r.todayReport ? (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between text-xs pb-2 border-b border-line">
                              <span className="font-bold text-main">
                                Laporan Harian {r.nickname} (
                                {formatTime(r.todayReport.submitted_at)} WIB -{" "}
                                {r.todayReport.on_time ? "Tepat Waktu" : "Terlambat"})
                              </span>
                              <Link
                                href={`/todo?u=${r.id}`}
                                className="font-bold text-kobalt hover:underline inline-flex items-center gap-1"
                              >
                                Buka Semua To-do →
                              </Link>
                            </div>

                            <div className="grid sm:grid-cols-3 gap-4 text-sm">
                              {/* Ringkasan To-do saat lapor */}
                              <div className="rounded-xl bg-[var(--surface)] p-3 border border-line">
                                <div className="text-xs font-bold text-muted mb-2">
                                  To-do Saat Lapor ({r.todayReport.todo_summary.length})
                                </div>
                                <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                  {r.todayReport.todo_summary.map((t, i) => (
                                    <li
                                      key={i}
                                      className={clsx(
                                        "flex items-start gap-2 text-xs leading-snug",
                                        !t.done && "text-muted"
                                      )}
                                    >
                                      {t.done ? (
                                        <Check
                                          className="size-3.5 text-hijau shrink-0 mt-0.5"
                                          strokeWidth={3}
                                        />
                                      ) : (
                                        <Circle className="size-3.5 text-muted shrink-0 mt-0.5" />
                                      )}
                                      <span className={clsx(t.done && "font-semibold")}>
                                        {t.title}
                                      </span>
                                    </li>
                                  ))}
                                  {!r.todayReport.todo_summary.length && (
                                    <li className="text-xs text-muted">Tidak ada to-do tercatat.</li>
                                  )}
                                </ul>
                              </div>

                              {/* Catatan */}
                              <div className="rounded-xl bg-[var(--surface)] p-3 border border-line">
                                <div className="text-xs font-bold text-muted mb-2">Catatan Harian</div>
                                <p className="text-xs whitespace-pre-line text-main leading-relaxed">
                                  {r.todayReport.notes || "Tidak ada catatan tambahan."}
                                </p>
                              </div>

                              {/* Problem / Kendala */}
                              <div
                                className={clsx(
                                  "rounded-xl p-3 border",
                                  r.todayReport.problems
                                    ? "bg-merah-soft/30 border-merah/20"
                                    : "bg-[var(--surface)] border border-line"
                                )}
                              >
                                <div className="flex items-center gap-1.5 text-xs font-bold mb-2 text-muted">
                                  {r.todayReport.problems && (
                                    <AlertCircle className="size-3.5 text-merah" />
                                  )}
                                  <span>Problem & Kendala</span>
                                </div>
                                <p
                                  className={clsx(
                                    "text-xs whitespace-pre-line leading-relaxed",
                                    r.todayReport.problems ? "text-merah font-medium" : "text-muted"
                                  )}
                                >
                                  {r.todayReport.problems || "Tidak ada kendala yang dilaporkan."}
                                </p>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between py-2 text-xs">
                            <span className="text-muted">
                              {r.nickname} belum mengirim laporan harian untuk hari ini.
                            </span>
                            <Link
                              href={`/todo?u=${r.id}`}
                              className="font-bold text-kobalt hover:underline"
                            >
                              Buka to-do {r.nickname} →
                            </Link>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
