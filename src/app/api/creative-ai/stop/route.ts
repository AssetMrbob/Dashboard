import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { admin, configured, fail, guard, json } from "@/lib/creative-ai/server";

export const dynamic = "force-dynamic";
const schema = z.object({ requestId: z.uuid() }).strict();

/** Hentikan generation milik sendiri. Filter user_id dari sesi, bukan dari browser. */
export async function POST(request: NextRequest) {
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  if (!configured()) return fail("not_configured", 503);
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("invalid", 400);
  const { error } = await admin().from("ai_usage_events").update({ cancel_requested_at: new Date().toISOString() })
    .eq("feature", "creative_ai").eq("user_id", s.profile.id).eq("request_id", body.data.requestId).eq("status", "pending");
  return error ? fail("server", 503) : json({ ok: true });
}
