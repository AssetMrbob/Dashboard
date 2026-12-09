import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { metaConfigFromEnv } from "@/lib/meta/graph";
import { buildInstagramPayload } from "@/lib/meta/instagram-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Tarik data Instagram dari Meta Graph API (read only) dan simpan lewat fungsi database
 * `ingest_instagram_api` (hanya data Instagram, dijaga CRON_SECRET). Dipanggil cron Vercel tiap hari.
 * `?dry=1` hanya menarik dan menampilkan ringkasan tanpa menulis ke database.
 */
function secretCocok(header: string | null, secret: string): boolean {
  const a = Buffer.from(header ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return NextResponse.json({ error: "CRON_SECRET belum dipasang." }, { status: 500 });
  if (!secretCocok(request.headers.get("authorization"), secret)) return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });

  const dry = request.nextUrl.searchParams.get("dry") === "1";
  try {
    const { payload, warnings, summary } = await buildInstagramPayload(metaConfigFromEnv());
    if (dry) {
      return NextResponse.json({
        ok: true, dry, summary, warnings,
        contoh: { posts: payload.posts.slice(0, 3).map((p) => ({ ...p, caption: p.caption.slice(0, 60) })), accounts: payload.accounts.slice(0, 3) },
      });
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) return NextResponse.json({ error: "Supabase belum dikonfigurasi." }, { status: 500 });
    const db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.rpc("ingest_instagram_api", { p_secret: secret, payload });
    if (error) return NextResponse.json({ error: `Simpan ke database gagal: ${error.message.slice(0, 200)}`, summary, warnings }, { status: 502 });
    return NextResponse.json({ ok: true, dry, summary, warnings, ingest: data });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message.slice(0, 300) }, { status: 502 });
  }
}
