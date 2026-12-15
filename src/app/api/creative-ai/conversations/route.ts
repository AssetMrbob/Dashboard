import { NextResponse, type NextRequest } from "next/server";
import { fail, guard, json } from "@/lib/creative-ai/server";

export const dynamic = "force-dynamic";

/** Daftar & pencarian percakapan milik sendiri (RLS). Gratis: hanya database. */
export async function GET(request: NextRequest) {
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100), archived = request.nextUrl.searchParams.get("archived") === "1";
  if (q.length >= 2) {
    const { data, error } = await s.db.rpc("creative_ai_search", { p_query: q, p_archived: archived });
    return error ? fail("server", 503) : json({ items: data ?? [] });
  }
  let query = s.db.from("ai_conversations").select("id,title,last_message_at,archived_at").eq("user_id", s.profile.id).order("last_message_at", { ascending: false }).limit(200);
  query = archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  const { data, error } = await query;
  return error ? fail("server", 503) : json({ items: data ?? [] });
}
