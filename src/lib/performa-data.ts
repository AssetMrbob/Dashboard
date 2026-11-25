import type { SupabaseClient } from "@supabase/supabase-js";
import { cekError } from "@/lib/query-error";
import type { AudienceRow, Jaringan, SocialDaily } from "@/lib/performa";

/** true bila tabelnya belum dibuat (migrasi 0018 belum dijalankan). */
const belumAda = (e: { code?: string } | null) => e?.code === "PGRST205" || e?.code === "42P01";

/**
 * Angka akun harian + potret penonton. Bila tabel 0018 belum ada, halaman tetap
 * tampil dan bagian yang butuh data itu menulis "belum ada data".
 */
export async function muatDataAkun(supabase: SupabaseClient, platform: Jaringan) {
  const [harian, penonton] = await Promise.all([
    supabase
      .from("social_daily")
      .select("*")
      .eq("platform", platform)
      .order("metric_date", { ascending: false })
      .limit(400),
    supabase
      .from("social_audience")
      .select("platform,snapshot_date,dimension,label,sub_label,value,likes,views")
      .eq("platform", platform)
      .order("snapshot_date", { ascending: false })
      .limit(1000),
  ]);
  if (!belumAda(harian.error)) cekError(harian.error, "angka akun harian");
  if (!belumAda(penonton.error)) cekError(penonton.error, "data penonton");
  return {
    daily: (harian.data ?? []) as SocialDaily[],
    audience: (penonton.data ?? []) as AudienceRow[],
  };
}
