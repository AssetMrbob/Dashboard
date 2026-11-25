"use client";

import { useMemo, useState } from "react";

/**
 * Urutkan tabel dengan klik judul kolom (permintaan Owner 25 Nov 2026).
 * Klik pertama: angka/tanggal dari yang tertinggi/terbaru, teks A–Z.
 * Klik kedua: kebalikannya. Klik ketiga: kembali ke urutan bawaan.
 * Nilai kosong selalu di bawah.
 */
export type SortDir = "asc" | "desc";
export type SortState = { key: string; dir: SortDir } | null;
export type SortValue = string | number | boolean | null | undefined;
export type SortGetters<T> = Record<string, (row: T) => SortValue>;

const kosong = (v: SortValue) => v === null || v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v));

export function compareSortValues(a: SortValue, b: SortValue): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return String(a).localeCompare(String(b), "id", { numeric: true, sensitivity: "base" });
}

export function sortRows<T>(rows: T[], getter: (row: T) => SortValue, dir: SortDir): T[] {
  const arah = dir === "asc" ? 1 : -1;
  return rows
    .map((row, i) => ({ row, i, v: getter(row) }))
    .sort((x, y) => {
      const kx = kosong(x.v), ky = kosong(y.v);
      if (kx && ky) return x.i - y.i;
      if (kx) return 1;
      if (ky) return -1;
      return compareSortValues(x.v, y.v) * arah || x.i - y.i;
    })
    .map((x) => x.row);
}

export function useSort<T>(rows: T[], getters: SortGetters<T>) {
  const [sort, setSort] = useState<SortState>(null);

  const sorted = useMemo(() => {
    const g = sort && getters[sort.key];
    return g ? sortRows(rows, g, sort.dir) : rows;
    // getters dibuat ulang tiap render; yang penting rows & sort.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort]);

  function toggle(key: string) {
    setSort((s) => {
      if (!s || s.key !== key) {
        const contoh = rows.map((r) => getters[key]?.(r)).find((v) => !kosong(v));
        const teks = typeof contoh === "string" && !/^\d{4}-\d{2}-\d{2}/.test(contoh);
        return { key, dir: teks ? "asc" : "desc" };
      }
      const awal: SortDir = (() => {
        const contoh = rows.map((r) => getters[key]?.(r)).find((v) => !kosong(v));
        return typeof contoh === "string" && !/^\d{4}-\d{2}-\d{2}/.test(contoh) ? "asc" : "desc";
      })();
      return s.dir === awal ? { key, dir: awal === "asc" ? "desc" : "asc" } : null;
    });
  }

  return { sorted, sort, toggle };
}
