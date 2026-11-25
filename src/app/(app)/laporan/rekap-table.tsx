"use client";

import clsx from "clsx";
import { Avatar } from "@/components/avatar";
import { useSort } from "@/lib/use-sort";
import { SortTh } from "@/components/sort-th";

/** Baris tabel "Performa & Disiplin per Anggota" (dihitung di server, diurutkan di browser). */
export type RekapRow = {
  id: string; nickname: string; avatar: string | null; job: string;
  sent: boolean; prob: number; periodDone: number; periodTotal: number;
  approved: number; outputs: number; discipline: number;
};

export function RekapTable({ rows, isWorkday, pastDone }: { rows: RekapRow[]; isWorkday: boolean; pastDone: boolean }) {
  const tabel = useSort<RekapRow>(rows, {
    anggota: (s) => s.nickname,
    hariIni: (s) => (isWorkday ? (s.sent ? 1 : 0) : null),
    selesai: (s) => s.periodDone,
    acc: (s) => s.approved,
    disiplin: (s) => s.discipline,
    problem: (s) => s.prob,
  });
  return (
    <table className="w-full text-sm min-w-[700px] border-collapse">
      <thead>
        <tr className="border-b border-line text-muted text-xs uppercase tracking-wider text-left bg-sunken/40">
          <SortTh className="py-3 px-3 font-semibold" label="Anggota" k="anggota" sort={tabel.sort} onSort={tabel.toggle} />
          <SortTh className="py-3 px-3 font-semibold" label="Hari Ini" k="hariIni" sort={tabel.sort} onSort={tabel.toggle} />
          <SortTh className="py-3 px-3 font-semibold" label="No Revisi (Selesai)" k="selesai" sort={tabel.sort} onSort={tabel.toggle} />
          <SortTh className="py-3 px-3 font-semibold text-center" label="Output ACC" k="acc" sort={tabel.sort} onSort={tabel.toggle} />
          <SortTh className="py-3 px-3 font-semibold" label="Nilai Disiplin" k="disiplin" sort={tabel.sort} onSort={tabel.toggle} />
          <SortTh className="py-3 px-3 font-semibold text-right" label="Problem (14 Hari)" k="problem" sort={tabel.sort} onSort={tabel.toggle} />
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {tabel.sorted.map((s) => {
          const prob = s.prob;
          const sent = s.sent;
          const isBagus = s.discipline >= 90;
          const isDisiplin = s.discipline >= 75;

          return (
            <tr key={s.id} className="hover:bg-sunken/40 transition-colors">
              <th scope="row" className="py-3 px-3 text-left font-normal">
                <span className="inline-flex items-center gap-3">
                  <Avatar name={s.nickname} url={s.avatar} size={32} className="ring-1 ring-emerald-500/30 shrink-0" />
                  <span className="min-w-0">
                    <span className="font-extrabold text-main block leading-tight truncate">{s.nickname}</span>
                    <span className="text-xs text-muted truncate block">{s.job}</span>
                  </span>
                </span>
              </th>

              <td className="py-3 px-3">
                {!isWorkday ? (
                  <span className="text-xs text-muted font-medium">Libur</span>
                ) : sent ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    ✓ Sudah lapor
                  </span>
                ) : (
                  <span
                    className={clsx(
                      "inline-flex items-center gap-1 text-xs font-bold",
                      pastDone ? "text-merah" : "text-amber-500"
                    )}
                  >
                    {pastDone ? "⚠ Lewat 16.30" : "Belum lapor"}
                  </span>
                )}
              </td>

              <td className="py-3 px-3 tabular-nums">
                <span className="font-black text-emerald-700 dark:text-emerald-400">
                  {s.periodDone}
                </span>
                <span className="text-xs text-muted font-medium ml-1">
                  / {s.periodTotal || s.periodDone} to-do
                </span>
              </td>

              <td className="py-3 px-3 tabular-nums text-center">
                <span className="font-black text-amber-500 dark:text-amber-400">
                  {s.approved}
                </span>
                <span className="text-xs text-muted font-medium ml-1">
                  / {s.outputs}
                </span>
              </td>

              <td className="py-3 px-3">
                <div className="flex items-center gap-2">
                  <span className="font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {s.discipline}%
                  </span>
                  <span
                    className={clsx(
                      "px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border",
                      isBagus
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                        : isDisiplin
                        ? "bg-kobalt-soft text-kobalt border-kobalt/30"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                    )}
                  >
                    {isBagus ? "BAGUS" : isDisiplin ? "DISIPLIN" : "CUKUP"}
                  </span>
                </div>
              </td>

              <td className="py-3 px-3 tabular-nums text-right">
                {prob > 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-merah">
                    ⚠ {prob} kendala
                  </span>
                ) : (
                  <span className="text-xs text-muted font-medium">Nihil</span>
                )}
              </td>
            </tr>
          );
        })}
        {rows.length === 0 && (
          <tr>
            <td colSpan={6} className="py-8 text-center text-muted text-xs">
              Belum ada anggota yang wajib lapor.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
