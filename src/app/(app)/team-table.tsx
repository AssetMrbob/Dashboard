"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  ChevronDown,
  Check,
  Circle,
  AlertCircle,
  Search,
  Trophy,
  Medal,
  LayoutGrid,
  Table2,
  ExternalLink,
} from "lucide-react";
import { Avatar, Pill, TeamPill } from "@/components/avatar";
import { formatTime } from "@/lib/date";
import type { MemberStat } from "@/lib/dashboard";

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
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid"); // Default ke Card Grid!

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
    <div className="space-y-4">
      {/* Filter Bar, Pencarian, & Toggle Tampilan */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div className="flex flex-wrap items-center gap-2">
          {showTeam && (
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-sunken border border-line text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTeamFilter("all")}
                className={clsx(
                  "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                  teamFilter === "all"
                    ? "bg-[var(--surface)] text-main font-bold shadow-xs"
                    : "text-muted hover:text-main"
                )}
              >
                Semua ({rows.length})
              </button>
              <button
                type="button"
                onClick={() => setTeamFilter("sosmed")}
                className={clsx(
                  "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                  teamFilter === "sosmed"
                    ? "bg-[var(--surface)] text-sosmed font-bold shadow-xs"
                    : "text-muted hover:text-main"
                )}
              >
                Sosmed ({rows.filter((r) => r.teamSlug === "sosmed").length})
              </button>
              <button
                type="button"
                onClick={() => setTeamFilter("marketing")}
                className={clsx(
                  "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                  teamFilter === "marketing"
                    ? "bg-[var(--surface)] text-marketing font-bold shadow-xs"
                    : "text-muted hover:text-main"
                )}
              >
                Marketing ({rows.filter((r) => r.teamSlug === "marketing").length})
              </button>
            </div>
          )}

          {/* Toggle View: Kartu vs Tabel */}
          <div className="inline-flex p-1 rounded-xl bg-sunken border border-line items-center gap-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={clsx(
                "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                viewMode === "grid"
                  ? "bg-[var(--surface)] text-kobalt font-black shadow-xs"
                  : "text-muted hover:text-main"
              )}
            >
              <LayoutGrid className="size-3.5" /> Kartu
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={clsx(
                "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                viewMode === "table"
                  ? "bg-[var(--surface)] text-kobalt font-black shadow-xs"
                  : "text-muted hover:text-main"
              )}
            >
              <Table2 className="size-3.5" /> Tabel
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative min-w-48 flex-1 sm:max-w-xs ml-auto">
          <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted pointer-events-none" />
          <input
            type="text"
            placeholder="Cari nama atau jabatan anggota..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-line bg-[var(--surface)] text-xs outline-none focus:border-kobalt transition-colors"
          />
        </div>
      </div>

      {/* ========================================================
          1. TAMPILAN KARTU (GRID OF MEMBER CARDS) - DEFAULT
          ======================================================== */}
      {viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRows.map((r) => {
            const isExpanded = open === r.id;
            const donePct = r.periodTotal
              ? Math.round((r.periodDone / r.periodTotal) * 100)
              : r.periodDone > 0
              ? 100
              : 0;
            const avgRate = elapsed > 0 ? (r.periodDone / elapsed).toFixed(1) : "0.0";

            return (
              <div
                key={r.id}
                className={clsx(
                  "card p-5 sm:p-6 rounded-3xl border transition-all duration-300 hover:border-emerald-500/50 hover:shadow-[0_4px_24px_rgba(16,185,129,0.08)] flex flex-col justify-between gap-4 relative overflow-hidden group bg-[var(--surface)]",
                  isExpanded ? "border-emerald-500/50 ring-2 ring-emerald-500/20" : "border-line"
                )}
              >
                {/* 1. Header Kartu: Nama Besar, Status Badge, dan Avatar Bulat */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-2xl font-black text-main tracking-tight leading-none truncate">
                      {r.nickname}
                    </h3>
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <span
                        className={clsx(
                          "px-3 py-0.5 rounded-full text-[11px] font-black tracking-wider uppercase border",
                          r.discipline >= 90
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                            : r.discipline >= 75
                            ? "bg-kobalt-soft text-kobalt border-kobalt/30"
                            : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                        )}
                      >
                        {r.discipline >= 90 ? "BAGUS" : r.discipline >= 75 ? "DISIPLIN" : "CUKUP"}
                      </span>
                      {showTeam && (
                        <span className="text-xs font-bold text-muted truncate">
                          · {r.teamName}
                        </span>
                      )}
                    </div>
                  </div>

                  <Avatar
                    name={r.nickname}
                    url={r.avatar}
                    size={52}
                    className="ring-2 ring-emerald-500/30 shrink-0"
                  />
                </div>

                {/* 2. Grid 4 Metrik Utama: PROJECTS, NO REVISI, REVISI, NILAI */}
                <div className="rounded-2xl bg-sunken/80 border border-line p-3.5 grid grid-cols-4 gap-1 text-center">
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-main tabular-nums">
                      {r.periodTotal || r.periodDone}
                    </div>
                    <div className="text-[10px] font-extrabold text-muted uppercase tracking-wider mt-1">
                      PROJECTS
                    </div>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-emerald-500 dark:text-emerald-400 tabular-nums">
                      {r.periodDone}
                    </div>
                    <div className="text-[10px] font-extrabold text-muted uppercase tracking-wider mt-1">
                      NO REVISI
                    </div>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-amber-500 dark:text-amber-400 tabular-nums">
                      {r.approved}
                    </div>
                    <div className="text-[10px] font-extrabold text-muted uppercase tracking-wider mt-1">
                      REVISI
                    </div>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-black text-emerald-500 dark:text-emerald-400 tabular-nums">
                      {r.discipline}%
                    </div>
                    <div className="text-[10px] font-extrabold text-muted uppercase tracking-wider mt-1">
                      NILAI
                    </div>
                  </div>
                </div>

                {/* 3. Dua Batang Progres Halus: No Revisi & Nilai Revisi */}
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between items-center text-xs font-semibold mb-1.5">
                      <span className="text-muted">No Revisi</span>
                      <span className="font-extrabold text-main tabular-nums">{donePct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-sunken overflow-hidden border border-line/40">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                        style={{ width: `${donePct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center text-xs font-semibold mb-1.5">
                      <span className="text-muted">Nilai Revisi</span>
                      <span className="font-extrabold text-emerald-500 dark:text-emerald-400 tabular-nums">
                        {r.discipline}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-sunken overflow-hidden border border-line/40">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                        style={{ width: `${r.discipline}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Banner Rata-Rata Revisi */}
                <div className="rounded-2xl bg-sunken/80 border border-line px-4 py-3 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
                    RATA-RATA REVISI
                  </span>
                  <span className="text-base font-black text-emerald-500 dark:text-emerald-400 tabular-nums">
                    {avgRate}x / project
                  </span>
                </div>

                {/* 5. Footer: Alert / Status & Tombol Lihat Detail */}
                <div className="pt-2 border-t border-line/60 space-y-2">
                  <div className="text-xs text-muted truncate">
                    {r.todayReport?.problems ? (
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="text-merah font-bold shrink-0">⚠ Kendala:</span>
                        <span className="text-merah font-medium truncate">{r.todayReport.problems}</span>
                      </div>
                    ) : r.todayReport ? (
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="text-emerald-500 font-bold shrink-0">✓</span>
                        <span className="truncate">
                          Laporan: <strong className="text-main font-semibold">{formatTime(r.todayReport.submitted_at)} WIB</strong> ({r.todayReport.on_time ? "Tepat" : "Telat"})
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="text-amber-500 font-bold shrink-0">⚠</span>
                        <span>Belum lapor hari ini</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <button
                      type="button"
                      onClick={() => setOpen(isExpanded ? null : r.id)}
                      className="text-amber-500 dark:text-amber-400 font-bold text-xs hover:underline cursor-pointer flex items-center gap-1"
                    >
                      {isExpanded ? "Tutup detail ←" : "Lihat detail →"}
                    </button>

                    <Link
                      href={`/todo?u=${r.id}`}
                      className="text-xs text-muted hover:text-main font-semibold"
                    >
                      Buka to-do →
                    </Link>
                  </div>
                </div>

                {/* 6. Drawer Laporan Hari Ini yang Terbuka Langsung di Kartu */}
                {isExpanded && (
                  <div className="pt-3 border-t border-line space-y-3 animate-in fade-in duration-200">
                    {r.todayReport ? (
                      <div className="space-y-3 text-xs">
                        <div className="font-extrabold text-main pb-1 border-b border-line flex items-center justify-between">
                          <span>Detail Laporan Hari Ini</span>
                          <span className="text-muted font-normal">{formatTime(r.todayReport.submitted_at)} WIB</span>
                        </div>

                        {/* To-do saat lapor */}
                        <div>
                          <div className="text-[11px] font-bold text-muted mb-1.5">
                            To-do Saat Lapor ({r.todayReport.todo_summary.length})
                          </div>
                          <ul className="space-y-1 max-h-32 overflow-y-auto pr-1">
                            {r.todayReport.todo_summary.map((t, i) => (
                              <li
                                key={i}
                                className={clsx(
                                  "flex items-start gap-1.5 text-[11px] leading-snug",
                                  !t.done && "text-muted"
                                )}
                              >
                                {t.done ? (
                                  <Check className="size-3 text-emerald-500 shrink-0 mt-0.5" strokeWidth={3} />
                                ) : (
                                  <Circle className="size-3 text-muted shrink-0 mt-0.5" />
                                )}
                                <span className={clsx(t.done && "font-semibold")}>{t.title}</span>
                              </li>
                            ))}
                            {!r.todayReport.todo_summary.length && (
                              <li className="text-muted italic">Tidak ada to-do terdata.</li>
                            )}
                          </ul>
                        </div>

                        {/* Catatan */}
                        {r.todayReport.notes && (
                          <div className="p-2.5 rounded-xl bg-sunken border border-line">
                            <div className="text-[10px] font-bold text-muted mb-0.5">Catatan</div>
                            <p className="text-[11px] text-main whitespace-pre-line leading-relaxed">
                              {r.todayReport.notes}
                            </p>
                          </div>
                        )}

                        {/* Problem */}
                        {r.todayReport.problems && (
                          <div className="p-2.5 rounded-xl bg-merah-soft/30 border border-merah/20">
                            <div className="text-[10px] font-bold text-merah mb-0.5 flex items-center gap-1">
                              <AlertCircle className="size-3" /> Kendala / Problem
                            </div>
                            <p className="text-[11px] text-merah font-medium whitespace-pre-line leading-relaxed">
                              {r.todayReport.problems}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-xs text-muted py-2 text-center">
                        {r.nickname} belum mengirim laporan hari ini.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* ========================================================
           2. TAMPILAN TABEL BERSIH & FOKUS PADA DATA PENTING
           ======================================================== */
        <div className="overflow-x-auto -mx-5 border-y border-line sm:border sm:rounded-2xl bg-[var(--surface)] shadow-xs">
          <table className="w-full text-sm min-w-[760px] border-collapse">
            <thead>
              <tr className="text-left text-xs text-muted border-b border-line bg-sunken/60">
                <th className="font-semibold pl-5 py-3 w-10 text-center">#</th>
                <th className="font-semibold py-3 pr-3">Anggota</th>
                {showTeam && <th className="font-semibold py-3 pr-3">Tim</th>}
                <th className="font-semibold py-3 pr-3 text-center">Projects</th>
                <th className="font-semibold py-3 pr-3 text-center">No Revisi</th>
                <th className="font-semibold py-3 pr-3 text-center">Revisi (ACC)</th>
                <th className="font-semibold py-3 pr-3">Nilai Disiplin</th>
                <th className="font-semibold py-3 pr-3">Hari Ini</th>
                <th className="w-24 pr-5 text-right font-semibold">Aksi</th>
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

                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={r.nickname} url={r.avatar} size={34} />
                          <div className="min-w-0">
                            <div className="font-bold text-main tracking-tight group-hover:text-emerald-500 transition-colors">
                              {r.nickname}
                            </div>
                            <div className="text-xs text-muted truncate max-w-[140px]">{r.job}</div>
                          </div>
                        </div>
                      </td>

                      {showTeam && (
                        <td className="py-3 pr-3">
                          <TeamPill slug={r.teamSlug} name={r.teamName} />
                        </td>
                      )}

                      <td className="py-3 pr-3 text-center tabular-nums font-black text-main">
                        {r.periodTotal || r.periodDone}
                      </td>

                      <td className="py-3 pr-3 text-center tabular-nums font-black text-emerald-500 dark:text-emerald-400">
                        {r.periodDone}
                      </td>

                      <td className="py-3 pr-3 text-center tabular-nums font-black text-amber-500 dark:text-amber-400">
                        {r.approved}
                      </td>

                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-emerald-500 dark:text-emerald-400 tabular-nums">
                            {r.discipline}%
                          </span>
                          <span
                            className={clsx(
                              "px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border",
                              r.discipline >= 90
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                : r.discipline >= 75
                                ? "bg-kobalt-soft text-kobalt border-kobalt/30"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                            )}
                          >
                            {r.discipline >= 90 ? "BAGUS" : r.discipline >= 75 ? "DISIPLIN" : "CUKUP"}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 pr-3">
                        {r.todayReport ? (
                          <span
                            className={clsx(
                              "text-xs font-bold",
                              r.todayReport.on_time ? "text-emerald-500" : "text-amber-500"
                            )}
                          >
                            {formatTime(r.todayReport.submitted_at)} ({r.todayReport.on_time ? "Tepat" : "Telat"})
                          </span>
                        ) : (
                          <span className="text-xs text-muted">Belum lapor</span>
                        )}
                      </td>

                      <td className="py-3 pr-5 text-right">
                        <button
                          type="button"
                          className="text-amber-500 dark:text-amber-400 font-bold text-xs hover:underline cursor-pointer inline-flex items-center gap-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpen(open === r.id ? null : r.id);
                          }}
                        >
                          {open === r.id ? "Tutup ←" : "Detail →"}
                        </button>
                      </td>
                    </tr>

                    {open === r.id && (
                      <tr id={`laporan-${r.id}`} className="bg-sunken/50 border-b border-line">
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
                                          <Check className="size-3.5 text-hijau shrink-0 mt-0.5" strokeWidth={3} />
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

                                <div className="rounded-xl bg-[var(--surface)] p-3 border border-line">
                                  <div className="text-xs font-bold text-muted mb-2">Catatan Harian</div>
                                  <p className="text-xs whitespace-pre-line text-main leading-relaxed">
                                    {r.todayReport.notes || "Tidak ada catatan tambahan."}
                                  </p>
                                </div>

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
      )}
    </div>
  );
}
