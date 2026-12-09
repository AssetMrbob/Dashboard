import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { runMetaSync } from "@/lib/meta/run-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Jalur terjadwal/manual dengan Bearer CRON_SECRET (TIDAK dijadwalkan: tidak ada entri cron).
 * Uji manual lewat halaman admin /preview-dashboard/meta-sync (login Super Admin), tanpa CRON_SECRET.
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
  const out = await runMetaSync(request.nextUrl.searchParams.get("dry") === "1");
  return NextResponse.json(out, { status: out.ok ? 200 : 502 });
}
