import { addDays } from "@/lib/date";
import type { Project } from "@/lib/types";

export type DeadlineFilter = "semua" | "hari_ini" | "7_hari" | "30_hari" | "lewat" | "tanpa" | "rentang";
export const DEADLINE_FILTER_LABEL: Record<DeadlineFilter, string> = {
  semua: "Semua deadline", hari_ini: "Hari ini", "7_hari": "7 hari ke depan", "30_hari": "30 hari ke depan",
  lewat: "Lewat deadline", tanpa: "Tanpa deadline", rentang: "Rentang tanggal",
};
export type DeadlineRange = { from: string; to: string };

/** Filter deadline REV-006. "Lewat" hanya untuk project yang belum selesai. Tanggal format yyyy-mm-dd (WIB). */
export function matchesDeadline(p: Pick<Project, "deadline" | "status">, f: DeadlineFilter, today: string, range?: DeadlineRange): boolean {
  const d = p.deadline;
  switch (f) {
    case "semua": return true;
    case "tanpa": return !d;
    case "hari_ini": return d === today;
    case "7_hari": return !!d && d >= today && d <= addDays(today, 7);
    case "30_hari": return !!d && d >= today && d <= addDays(today, 30);
    case "lewat": return !!d && d < today && p.status !== "selesai";
    case "rentang": return !!d && (!range?.from || d >= range.from) && (!range?.to || d <= range.to);
  }
}

export type ProjectSort = "deadline" | "manual";
/** "Deadline terdekat" (default): deadline paling awal dulu, tanpa deadline paling akhir; urutan manual memakai sort_order. */
export function sortProjects<T extends Pick<Project, "deadline" | "sort_order">>(list: T[], mode: ProjectSort): T[] {
  const copy = [...list];
  if (mode === "manual") return copy.sort((a, b) => a.sort_order - b.sort_order);
  return copy.sort((a, b) => (a.deadline ?? "9999-12-31").localeCompare(b.deadline ?? "9999-12-31") || a.sort_order - b.sort_order);
}
