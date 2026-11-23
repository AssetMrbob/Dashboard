import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { originDitolak } from "@/lib/origin";

export async function POST(request: NextRequest) {
  // Sama seperti cek CSRF server action Next.js: x-forwarded-host (Vercel) lalu host.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (originDitolak(request.headers.get("origin"), host)) {
    return new NextResponse("Ditolak.", { status: 403 });
  }
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
