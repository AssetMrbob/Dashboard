"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import clsx from "clsx";
import type { SortState } from "@/lib/use-sort";

/**
 * Judul kolom yang bisa diklik untuk mengurutkan. Gaya <th> tidak berubah:
 * className dari tabel asal dipakai apa adanya, tombolnya mewarisi huruf & warna.
 */
export function SortTh({
  label,
  k,
  sort,
  onSort,
  className,
  scope = "col",
}: {
  label: React.ReactNode;
  k: string;
  sort: SortState;
  onSort: (k: string) => void;
  className?: string;
  scope?: "col";
}) {
  const aktif = sort?.key === k;
  const Icon = !aktif ? ChevronsUpDown : sort!.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      scope={scope}
      className={className}
      aria-sort={aktif ? (sort!.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(k)}
        className="inline-flex items-center gap-1 cursor-pointer select-none [font:inherit] [letter-spacing:inherit] [text-transform:inherit] [color:inherit] hover:opacity-80"
        title="Klik untuk mengurutkan"
      >
        {label}
        <Icon className={clsx("size-3 shrink-0", !aktif && "opacity-40")} aria-hidden />
      </button>
    </th>
  );
}
