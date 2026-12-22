import { NextResponse, type NextRequest } from "next/server";
import { configured, fail, guard, json, loadQuota } from "@/lib/creative-ai/server";

export const dynamic = "force-dynamic";

/** Identitas tampilan, kuota, dan saklar memory. Tidak memanggil OpenAI. */
export async function GET(request: NextRequest) {
  // Dinonaktifkan sementara (16 Des 2026), termasuk untuk tab lama. Kembali sebelum menyentuh database.
  if (true as boolean) return fail("not_configured", 503);
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  const [quota, settings] = await Promise.all([loadQuota(s.db), s.db.from("ai_user_settings").select("memory_enabled").maybeSingle<{ memory_enabled: boolean }>()]);
  if (!quota || settings.error) return fail("not_configured", 503);
  const { profile, teams } = s;
  return json({
    user: { id: profile.id, name: profile.nickname || profile.full_name, avatar: profile.avatar_url, role: profile.role, teamSlug: teams.find((t) => t.id === profile.team_id)?.slug ?? null },
    quota, memoryEnabled: settings.data?.memory_enabled ?? true, ready: configured(),
  });
}
