import { NextResponse, type NextRequest } from "next/server";
import { fail, guard, json } from "@/lib/creative-ai/server";
import { loadViewer, publicContext, resolveContext } from "@/lib/creative-ai/context";

export const dynamic = "force-dynamic";

/** Konteks halaman yang sudah divalidasi server (periode, anggota, konten lewat RLS) + saran pertanyaan. */
export async function GET(request: NextRequest) {
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  try {
    const viewer = await loadViewer(s.db, s.profile, s.teams);
    return json({ context: publicContext(await resolveContext(viewer, request.nextUrl.searchParams.get("path")), viewer) });
  } catch { return fail("server", 503); }
}
