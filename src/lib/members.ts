import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "@/lib/types";

/** Orang yang datanya boleh dilihat pengguna ini (RLS sudah membatasi), yang mengisi kerja harian. */
export async function visibleMembers(supabase: SupabaseClient, onlyDaily = true) {
  let q = supabase.from("profiles").select("*").eq("active", true).eq("qa_only", false).order("role", { ascending: false }).order("nickname");
  if (onlyDaily) q = q.eq("fills_daily", true);
  const { data, error } = await q.returns<Profile[]>();
  if (error) throw new Error(`Gagal memuat anggota: ${error.message}`);
  return data ?? [];
}
