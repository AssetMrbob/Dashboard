import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { legacyOpenRequests } from "@/lib/legacy-request-import";
import { originDitolak } from "@/lib/origin";

const LEGACY_CSV = "https://docs.google.com/spreadsheets/d/11rh-szHcxA9mdA4XmQ8R6lsWDQQba68FUhrucag2JQ0/export?format=csv&gid=451876461";

export async function POST(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (originDitolak(request.headers.get("origin"), host)) return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan login." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role,team_id").eq("id", user.id).single();
  const { data: marketing } = await supabase.from("teams").select("id").eq("slug", "marketing").single();
  if (!profile || !marketing || !(profile.role === "super_admin" || (profile.role === "leader" && profile.team_id === marketing.id)))
    return NextResponse.json({ error: "Hanya leader Marketing yang boleh mengimpor antrean." }, { status: 403 });

  let items: ReturnType<typeof legacyOpenRequests>;
  try {
    const response = await fetch(LEGACY_CSV, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    items = legacyOpenRequests(await response.text());
  } catch {
    return NextResponse.json({ error: "Sheet lama tidak bisa dibaca saat ini." }, { status: 502 });
  }

  const { data: existing, error: readError } = await supabase.from("marketing_requests").select("external_id").eq("external_source", "sheet_2026");
  if (readError) return NextResponse.json({ error: "Gagal memeriksa request yang sudah diimpor." }, { status: 500 });
  const known = new Set((existing ?? []).map((r) => r.external_id));
  const fresh = items.filter((r) => !known.has(r.external_id));
  if (!fresh.length) return NextResponse.json({ imported: 0, totalOpen: items.length });
  const { data, error } = await supabase.from("marketing_requests").insert(fresh).select("id");
  if (error) {
    console.error("[request-import] insert failed", error.code);
    return NextResponse.json({ error: "Impor gagal disimpan." }, { status: 500 });
  }
  return NextResponse.json({ imported: data?.length ?? fresh.length, totalOpen: items.length });
}
