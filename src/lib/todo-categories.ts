/** Kategori to-do bawaan; dipakai halaman To-do dan Laporan Harian. */
export const DEFAULT_CATEGORIES = [
  "Konten", "Desain Grafis", "Video Editing", "Copywriting / Naskah",
  "Riset & Ide", "Quality Control (QC)", "Administrasi",
  "Meeting & Koordinasi", "Request", "Campaign / Event", "Eksperimen / Trend",
];

import type { SupabaseClient } from "@supabase/supabase-js";

/** Gabung kategori bawaan + kategori milik user (tabel todo_categories) + yang pernah dipakai; tanpa dobel (abaikan huruf besar). */
export function mergeCategories(...lists: (string | null | undefined)[][]): string[] {
  const seen = new Set<string>(); const out: string[] = [];
  for (const list of lists) for (const raw of list) {
    const c = (raw ?? "").trim(); const k = c.toLowerCase();
    if (c && !seen.has(k)) { seen.add(k); out.push(c); }
  }
  return out;
}

/** Kategori yang disimpan user. Bila tabel belum ada / gagal, kembalikan [] agar halaman tetap jalan. */
export async function loadSavedCategories(db: SupabaseClient, userId: string): Promise<string[]> {
  const res = await db.from("todo_categories").select("name").eq("user_id", userId).order("created_at");
  return res.error ? [] : (res.data ?? []).map((r: { name: string }) => r.name);
}

/** Simpan kategori baru milik user yang login. Dobel (sudah ada) dianggap berhasil. */
export async function saveCategory(db: SupabaseClient, name: string): Promise<string | null> {
  const n = name.trim();
  if (!n) return "Nama kategori kosong.";
  const { error } = await db.from("todo_categories").insert({ name: n.slice(0, 60) });
  return error && error.code !== "23505" ? error.message : null;
}
