import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createLimiter } from "@/lib/rate-limit";

export const TOKEN = /^[0-9a-f]{64}$/;
const bacaLimiter = createLimiter({ max: 300, windowMs: 15 * 60 * 1000 });

export function anonDb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type NaskahBersama = { script_kind: "content" | "ad"; access: "view" | "edit"; title: string; subtitle: string | null; content: unknown[]; updated_at: string };

/** Dipakai halaman: baca naskah dari token (lewat server, dengan pembatas laju). */
export async function bacaNaskah(token: string, ip: string): Promise<NaskahBersama | null> {
  if (!TOKEN.test(token) || bacaLimiter.blocked(ip)) return null;
  bacaLimiter.fail(ip);
  const { data, error } = await anonDb().rpc("get_shared_script", { p_token: token });
  if (error || !Array.isArray(data) || !data.length) return null;
  return data[0] as NaskahBersama;
}
