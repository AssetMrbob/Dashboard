"use client";
import type { createClient } from "./client";

/**
 * Pengguna yang sedang masuk di browser, dibaca dari sesi lokal (tanpa bertanya ke server Auth).
 * Dipakai untuk polling/pemuatan rutin di sisi klien. Keamanan data tetap dijaga RLS di database,
 * karena setiap query membawa token sesi. Bentuk hasil sama dengan auth.getUser().
 */
export async function sessionUser(db: ReturnType<typeof createClient>) {
  const { data, error } = await db.auth.getSession();
  return { data: { user: data.session?.user ?? null }, error };
}
