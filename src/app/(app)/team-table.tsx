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

const tone = (p: number): "good" | "info" | "warn" | "bad" =>
  p >= 100 ? "good" : p >= 80 ? "info" : p >= 60 ? "warn" : "bad";

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-[2px] h-6" aria-hidden>
      {values.map((v, i) => (
        <span
          key={i}
          className={clsx(
            "w-[5px] rounded-xs transition-all duration-300",
            v ? "bg-kobalt" : "bg-sunken border border-line"
          )}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRows.map((r, rankIdx) => {
            const rank = rankIdx + 1;
            const isTop1 = rank === 1;
            const isTop2 = rank === 2;
            const isTop3 = rank === 3;
            const isExpanded = open === r.id;
            const todayPct = r.todayTotal
              ? Math.round((r.todayDone / r.todayTotal) * 100)
              : 0;
            const periodPct = Math.round((r.periodDone / maxDone) * 100);

            return (
              <div
                key={r.id}
                className={clsx(
                  "card p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-md relative overflow-hidden group",
                  isExpanded && "ring-2 ring-kobalt/60 shadow-md",
                  isTop1 && "border-amber-400/40 bg-gradient-to-br from-amber-400/[0.04] via-surface to-surface",
                  isTop2 && "border-slate-300/40",
                  isTop3 && "border-amber-700/30"
                )}
              >
                {/* Header Kartu: Peringkat, Avatar, Nama, Tim */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <Avatar name={r.nickname} url={r.avatar} size={44} />
                      {/* Badge Peringkat */}
                      <span
                        className={clsx(
                          "absolute -top-1.5 -left-1.5 size-5 rounded-full text-[10px] font-black grid place-items-center ring-2 ring-[var(--surface)]",
                          isTop1
                            ? "bg-amber-400 text-black shadow-xs"
                            : isTop2
                            ? "bg-slate-300 text-black shadow-xs"
                            : isTop3
                            ? "bg-amber-700 text-white shadow-xs"
                            : "bg-sunken text-muted border border-line"
                        )}
                      >
                        {isTop1 ? (
                          <Trophy className="size-3" />
                        ) : isTop2 || isTop3 ? (
                          <Medal className="size-3" />
                        ) : (
                          rank
                        )}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="font-extrabold text-sm text-main truncate tracking-tight group-hover:text-kobalt transition-colors">
                        {r.nickname}
                      </div>
                      <div className="text-xs text-muted truncate mt-0.5">{r.job}</div>
                    </div>
                  </div>

                  {showTeam && <TeamPill slug={r.teamSlug} name={r.teamName} />}
                </div>

                {/* Status Laporan Hari Ini & To-do Hari Ini */}
                <div className="p-3 rounded-xl bg-sunken/70 border border-line space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted font-medium">Laporan Hari Ini:</span>
                    {r.todayReport ? (
                      <span
                        className={clsx(
                          "px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums",
                          r.todayReport.on_time
                            ? "bg-hijau-soft text-hijau"
                            : "bg-kunyit-soft text-kunyit-text"
                        )}
                      >
                        {formatTime(r.todayReport.submitted_at)} WIB (
                        {r.todayReport.on_time ? "Tepat" : "Telat"})
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sunken text-muted border border-line">
                        Belum lapor
                      </span>
                    )}
                  </div>

                  {/* To-do Hari Ini */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-muted font-medium">To-do Hari Ini</span>
                      <span className="font-extrabold text-main tabular-nums">
                        {r.todayDone}/{r.todayTotal} ({todayPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--surface)] overflow-hidden border border-line/40">
                      <div
                        className="h-full rounded-full bg-kobalt transition-all duration-500"
                        style={{ width: `${todayPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Statistik Periode Berjalan (3 Kolom Ringkas) */}
                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                  <div className="p-2 rounded-xl bg-sunken/40 border border-line/60">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Periode
                    </div>
                    <div className="text-base font-black text-main mt-0.5 tabular-nums">
                      {r.periodDone}
                    </div>
                    <div className="text-[10px] text-muted">{periodPct}% vol</div>
                  </div>

                  <div className="p-2 rounded-xl bg-sunken/40 border border-line/60">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Output
                    </div>
                    <div className="text-base font-black text-main mt-0.5 tabular-nums">
                      {r.outputs}
                    </div>
                    <div className="text-[10px] text-hijau font-semibold">
                      {r.approved > 0 ? `${r.approved} ACC` : "output"}
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-sunken/40 border border-line/60">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Disiplin
                    </div>
                    <div
                      className={clsx(
                        "text-base font-black mt-0.5 tabular-nums",
                        r.discipline >= 90
                          ? "text-hijau"
                          : r.discipline >= 75
                          ? "text-kobalt"
                          : "text-kunyit-text"
                      )}
                    >
                      {r.discipline}%
                    </div>
                    <div className="text-[10px] text-muted">
                      {r.reported}/{elapsed} hari
                    </div>
                  </div>
                </div>

                {/* Tren 10 Hari & Tombol Laporan */}
                <div className="pt-2 border-t border-line/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted font-medium">Tren:</span>
                    <Spark values={r.spark} />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOpen(isExpanded ? null : r.id)}
                      className={clsx(
                        "btn-outline h-7 px-2.5 text-xs font-bold transition-all",
                        isExpanded && "bg-sunken text-kobalt"
                      )}
                    >
                      {isExpanded ? "Tutup Laporan" : "Laporan"}
                      <ChevronDown
                        className={clsx(
                          "size-3 transition-transform duration-200",
                          isExpanded && "rotate-180"
                        )}
                      />
                    </button>
                    <Link
                      href={`/todo?u=${r.id}`}
                      className="btn-ghost size-7 p-0 rounded-lg hover:text-kobalt"
                      title={`Buka to-do ${r.nickname}`}
                    >
                      <ExternalLink className="size-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Drawer Laporan Hari Ini yang Terbuka Langsung di Kartu */}
                {isExpanded && (
                  <div className="pt-3 border-t border-line space-y-3 animate-in fade-in duration-200">
                    {r.todayReport ? (
                      <div className="space-y-3 text-xs">
                        <div className="font-extrabold text-main pb-1 border-b border-line">
                          Laporan Hari Ini ({formatTime(r.todayReport.submitted_at)} WIB)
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
                                  <Check className="size-3 text-hijau shrink-0 mt-0.5" strokeWidth={3} />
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
                          <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-line">
                            <div className="text-[10px] font-bold text-muted mb-0.5">Catatan</div>
                            <p className="text-[11px] text-main whitespace-pre-line leading-relaxed">
                              {r.todayReport.notes}
                            </p>
                          </div>
                        )}

                        {/* Problem */}
                        {r.todayReport.problems && (
                          <div className="p-2.5 rounded-lg bg-merah-soft/30 border border-merah/20">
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
           2. TAMPILAN TABEL (OPTIONAL VIA TOGGLE)
           ======================================================== */
        <div className="overflow-x-auto -mx-5 border-y border-line sm:border sm:rounded-2xl bg-[var(--surface)] shadow-xs">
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
                            <div className="font-bold text-main tracking-tight group-hover:text-kobalt transition-colors">
                              {r.nickname}
                            </div>
                            <div className="text-xs text-muted truncate max-w-[150px]">{r.job}</div>
                          </div>
                        </div>
                      </td>

                      {showTeam && (
                        <td className="py-3 pr-3">
                          <TeamPill slug={r.teamSlug} name={r.teamName} />
                        </td>
                      )}

                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          {r.todayReport ? (
                            <Pill tone={r.todayReport.on_time ? "good" : "warn"}>
                              {formatTime(r.todayReport.submitted_at)}
                            </Pill>
                          ) : (
                            <Pill tone="neutral">Belum lapor</Pill>
                          )}
                          <span className="text-xs text-muted tabular-nums font-semibold">
                            {r.todayDone}/{r.todayTotal}
                          </span>
                        </div>
                      </td>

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

                      <td className="py-3 pr-3 text-right tabular-nums">
                        <span className="font-bold text-main">{r.outputs}</span>
                        {r.approved > 0 && (
                          <span className="text-xs text-hijau font-semibold ml-1.5">
                            ({r.approved} ACC)
                          </span>
                        )}
                      </td>

                      <td className="py-3 pr-3">
                        <Spark values={r.spark} />
                      </td>

                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <Pill tone={tone(r.discipline)}>{r.discipline}%</Pill>
                          <span className="text-xs text-muted tabular-nums">
                            {r.reported}/{elapsed}
                          </span>
                        </div>
                      </td>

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
