import type { SupabaseClient } from "@supabase/supabase-js";

/** Ketidakhadiran anggota yang dicatat Leader/SPV. Hari tidak masuk tidak dihitung wajib lapor. */
export type AbsenceKind = "sakit" | "izin" | "cuti";
export type Absence = { id: string; user_id: string; date_from: string; date_to: string; kind: AbsenceKind; note: string };

export const ABSENCE_KINDS: AbsenceKind[] = ["sakit", "izin", "cuti"];
export const ABSENCE_LABEL: Record<AbsenceKind, string> = { sakit: "Sakit", izin: "Izin", cuti: "Cuti" };

export function isAbsenceKind(v: unknown): v is AbsenceKind {
  return v === "sakit" || v === "izin" || v === "cuti";
}

/** Catatan tidak masuk untuk anggota pada tanggal tertentu, atau null. */
export function absenceOn(list: readonly Absence[] | undefined, userId: string, date: string): Absence | null {
  if (!list?.length) return null;
  return list.find((a) => a.user_id === userId && a.date_from <= date && date <= a.date_to) ?? null;
}

/**
 * Ambil catatan tidak masuk yang beririsan dengan rentang tanggal. RLS menentukan yang terlihat.
 * Gagal (mis. tabel belum ada) = daftar kosong, supaya dashboard tetap jalan seperti sebelumnya.
 */
export async function loadAbsences(supabase: SupabaseClient, userIds: string[], start: string, end: string): Promise<Absence[]> {
  if (!userIds.length) return [];
  const res = await supabase
    .from("member_absences")
    .select("id,user_id,date_from,date_to,kind,note")
    .in("user_id", userIds)
    .lte("date_from", end)
    .gte("date_to", start);
  if (res.error) return [];
  return ((res.data ?? []) as Absence[]).filter((a) => isAbsenceKind(a.kind));
}
