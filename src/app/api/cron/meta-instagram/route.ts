import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { runMetaSync } from "@/lib/meta/run-sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Jalur terjadwal (vercel.json: harian 16:55 UTC = 23:55 WIB, supaya jumlah followers dan story tercatat untuk hari itu) dan manual, dengan Bearer CRON_SECRET (Vercel mengirimnya otomatis).
 * Menulis hanya ke tabel shadow meta_*; Metricool tidak disentuh.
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
  // Melengkapi riwayat secara manual (pakai ?dry=1 lebih dulu): ?hari=N = hari akun ke belakang (default 7, maks 60), ?posting=N = hari postingan ke belakang (default 21, maks 800), ?dari=N = lewati postingan yang lebih baru dari N hari (untuk menyegarkan arsip bergilir).
  const angkaParam = (nama: string, maks: number) => {
    const n = Math.floor(Number(request.nextUrl.searchParams.get(nama)));
    return Number.isFinite(n) && n > 0 ? Math.min(n, maks) : undefined;
  };
  const out = await runMetaSync(request.nextUrl.searchParams.get("dry") === "1", { dailyDays: angkaParam("hari", 60), windowDays: angkaParam("posting", 800), skipRecentDays: angkaParam("dari", 800) });
  return NextResponse.json(out, { status: out.ok ? 200 : 502 });
}
