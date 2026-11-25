"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  Check,
  Circle,
  AlertCircle,
  Search,
  Trophy,
  Medal,
  LayoutGrid,
  Table2,
} from "lucide-react";
import { Avatar, TeamPill } from "@/components/avatar";
import { formatTime } from "@/lib/date";
import type { MemberStat } from "@/lib/dashboard";
import { useSort } from "@/lib/use-sort";
import { SortTh } from "@/components/sort-th";

export function TeamTable({
  rows,
  showTeam,
}: {
  rows: MemberStat[];
  elapsed?: number;
  showTeam: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid"); // Default ke Card Grid!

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

  // Peringkat tetap dari urutan bawaan (selesai terbanyak), walau tabel diurutkan kolom lain.
  const rankOf = useMemo(() => new Map(filteredRows.map((r, i) => [r.id, i + 1])), [filteredRows]);
  const tabel = useSort<MemberStat>(filteredRows, {
    rank: (r) => -(rankOf.get(r.id) ?? 0),
    anggota: (r) => r.nickname,
    tim: (r) => r.teamName,
    projects: (r) => r.periodTotal || r.periodDone,
    noRevisi: (r) => r.periodDone,
    acc: (r) => r.approved,
    disiplin: (r) => r.discipline,
    hariIni: (r) => (r.todayReport ? r.todayReport.submitted_at : null),
  });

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

            return (
              <div
                key={r.id}
                className={clsx(
                  "card p-5 sm:p-6 rounded-3xl border transition-all duration-300 hover:border-emerald-500/50 hover:shadow-[0_4px_24px_rgba(16,185,129,0.08)] flex flex-col justify-between gap-4 relative overflow-hidden group bg-[var(--surface)]",
                  isExpanded ? "border-emerald-500/50 ring-2 ring-emerald-500/20" : "border-line"
                )}
              >
                {/* 1. Header Kartu: Nama & Tim + Avatar Bulat */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-xl sm:text-2xl font-black text-main tracking-tight leading-none truncate">
                      {r.nickname}
                    </h3>
                    <div className="text-xs font-bold text-muted truncate mt-1.5">
                      {r.job || "Anggota Tim"} {showTeam && `· ${r.teamName}`}
                    </div>
                  </div>

                  <Avatar
                    name={r.nickname}
                    url={r.avatar}
                    size={48}
                    className="ring-2 ring-emerald-500/30 shrink-0"
                  />
                </div>

                {/* 2. Skor KPI Sementara (Bersih & Fokus: Misal 94/100) */}
                <div className="rounded-2xl bg-sunken/80 border border-line p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                        Skor KPI Sementara
                      </div>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="text-3xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {r.discipline}
                        </span>
                        <span className="text-muted font-bold text-sm">/ 100</span>
                      </div>
                    </div>

                    <span
                      className={clsx(
                        "px-3 py-1 rounded-full text-[11px] font-black tracking-wider uppercase border",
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

                  {/* Satu Progress Bar Halus */}
                  <div className="mt-3">
                    <div className="h-2 rounded-full bg-sunken overflow-hidden border border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                        style={{ width: `${Math.min(100, Math.max(0, r.discipline))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Ringkasan Kinerja Esensial: To-do Tuntas & Output ACC */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-sunken/60 border border-[color-mix(in_srgb,var(--border)_80%,transparent)] p-2.5">
                    <div className="text-[10px] font-bold text-muted uppercase tracking-wider">
                      To-do Tuntas
                    </div>
                    <div className="font-black text-main mt-0.5 tabular-nums">
                      <span className="text-emerald-700 dark:text-emerald-400 font-black">{r.periodDone}</span>
                      <span className="text-muted font-medium ml-1">/ {r.periodTotal || r.periodDone}</span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-sunken/60 border border-[color-mix(in_srgb,var(--border)_80%,transparent)] p-2.5">
                    <div className="text-[10px] font-bold text-muted uppercase tracking-wider">
                      Output ACC
                    </div>
                    <div className="font-black text-amber-500 dark:text-amber-400 mt-0.5 tabular-nums">
                      {r.approved} <span className="text-muted font-medium text-[11px]">revisi</span>
                    </div>
                  </div>
                </div>

                {/* 4. Footer: Alert Status & Tombol Detail */}
                <div className="pt-2 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)] space-y-2">
                  <div className="text-xs text-muted truncate">
                    {r.todayReport?.problems ? (
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="text-merah font-bold shrink-0">⚠ Kendala:</span>
                        <span className="text-merah font-medium truncate">{r.todayReport.problems}</span>
                      </div>
                    ) : r.todayReport ? (
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold shrink-0">✓</span>
                        <span className="truncate">
                          Lapor: <strong className="text-main font-semibold">{formatTime(r.todayReport.submitted_at)} WIB</strong> ({r.todayReport.on_time ? "Tepat" : "Telat"})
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
                                  <Check className="size-3 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" strokeWidth={3} />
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
                <SortTh className="font-semibold pl-5 py-3 w-10 text-center" label="#" k="rank" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="font-semibold py-3 pr-3" label="Anggota" k="anggota" sort={tabel.sort} onSort={tabel.toggle} />
                {showTeam && <SortTh className="font-semibold py-3 pr-3" label="Tim" k="tim" sort={tabel.sort} onSort={tabel.toggle} />}
                <SortTh className="font-semibold py-3 pr-3 text-center" label="Projects" k="projects" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="font-semibold py-3 pr-3 text-center" label="No Revisi" k="noRevisi" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="font-semibold py-3 pr-3 text-center" label="Revisi (ACC)" k="acc" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="font-semibold py-3 pr-3" label="Nilai Disiplin" k="disiplin" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="font-semibold py-3 pr-3" label="Hari Ini" k="hariIni" sort={tabel.sort} onSort={tabel.toggle} />
                <th className="w-24 pr-5 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tabel.sorted.map((r) => {
                const rank = rankOf.get(r.id) ?? 0;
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
                            <div className="font-bold text-main tracking-tight group-hover:text-emerald-700 dark:text-emerald-400 transition-colors">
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

                      <td className="py-3 pr-3 text-center tabular-nums font-black text-emerald-700 dark:text-emerald-400">
                        {r.periodDone}
                      </td>

                      <td className="py-3 pr-3 text-center tabular-nums font-black text-amber-500 dark:text-amber-400">
                        {r.approved}
                      </td>

                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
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
                              r.todayReport.on_time ? "text-emerald-700 dark:text-emerald-400" : "text-amber-500"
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
