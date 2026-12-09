import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { metaConfigFromEnv } from "@/lib/meta/graph";
import { buildInstagramPayload, toShadowPayload } from "@/lib/meta/instagram-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Tarik data Instagram dari Meta Graph API (read only) ke tabel shadow meta_* lewat `ingest_meta_instagram`.
 * Tidak menyentuh data Metricool/KPI. Route ini TIDAK dijadwalkan (tidak ada entri cron); dipanggil manual dengan
 * `Authorization: Bearer $CRON_SECRET`. Menulis ke database butuh akun ingestion khusus (META_INGEST_EMAIL/META_INGEST_PASSWORD, role authenticated tanpa tim) dan secret terpisah META_INGEST_SECRET (bukan CRON_SECRET). Tanpa anon EXECUTE dan tanpa service role.
 * `?dry=1` hanya menarik dan menampilkan ringkasan tanpa menulis.
 */
function secretCocok(header: string | null, secret: string): boolean {
  const a = Buffer.from(header ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  const cron = process.env.CRON_SECRET;
  if (!cron || cron.length < 16) return NextResponse.json({ error: "CRON_SECRET belum dipasang." }, { status: 500 });
  if (!secretCocok(request.headers.get("authorization"), cron)) return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });

  const dry = request.nextUrl.searchParams.get("dry") === "1";
  try {
    const cfg = metaConfigFromEnv();
    const result = await buildInstagramPayload(cfg);
    const payload = toShadowPayload(cfg.igId, cfg.version, result);
    const { summary, warnings } = result;
    if (dry) {
      return NextResponse.json({
        ok: true, dry, summary, warnings,
        contoh: { posts: payload.posts.slice(0, 3).map((p) => ({ ...p, caption: (p.caption ?? "").slice(0, 60) })), accounts: payload.accounts.slice(0, 3) },
      });
    }
    const ingestSecret = process.env.META_INGEST_SECRET;
    if (!ingestSecret || ingestSecret.length < 32 || ingestSecret === cron) {
      return NextResponse.json({ error: "META_INGEST_SECRET belum dipasang (min. 32 karakter, harus berbeda dari CRON_SECRET)." }, { status: 500 });
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) return NextResponse.json({ error: "Supabase belum dikonfigurasi." }, { status: 500 });
    const email = process.env.META_INGEST_EMAIL;
    const password = process.env.META_INGEST_PASSWORD;
    if (!email || !password) return NextResponse.json({ error: "META_INGEST_EMAIL/META_INGEST_PASSWORD belum dipasang." }, { status: 500 });
    const db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const login = await db.auth.signInWithPassword({ email, password });
    if (login.error) return NextResponse.json({ error: "Login akun ingestion gagal.", summary, warnings }, { status: 502 });
    const { data, error } = await db.rpc("ingest_meta_instagram", { p_secret: ingestSecret, payload });
    if (error) return NextResponse.json({ error: `Simpan ke database gagal: ${error.message.slice(0, 200)}`, summary, warnings }, { status: 502 });
    return NextResponse.json({ ok: true, dry, summary, warnings, ingest: data });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message.slice(0, 300) }, { status: 502 });
  }
}
