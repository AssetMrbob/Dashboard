import { NextRequest, NextResponse } from "next/server";
import { clientIp, createLimiter } from "@/lib/rate-limit";
import { originDitolak } from "@/lib/origin";

const simpanLimiter = createLimiter({ max: 600, windowMs: 15 * 60 * 1000 });
import { TOKEN, anonDb as db } from "@/lib/naskah-bersama";

/** Simpan isi naskah lewat tautan "bisa edit": { token, content, expected }. */
export async function POST(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (originDitolak(request.headers.get("origin"), host)) return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  const ip = clientIp(request.headers);
  if (simpanLimiter.blocked(ip)) return NextResponse.json({ error: "Terlalu sering menyimpan. Tunggu sebentar." }, { status: 429 });
  simpanLimiter.fail(ip);
  if (Number(request.headers.get("content-length") ?? 0) > 1_500_000) return NextResponse.json({ error: "Naskah terlalu panjang." }, { status: 413 });
  let body: { token?: unknown; content?: unknown; expected?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Data tidak valid." }, { status: 400 }); }
  if (typeof body.token !== "string" || !TOKEN.test(body.token) || !Array.isArray(body.content) || typeof body.expected !== "string")
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  const { data, error } = await db().rpc("save_shared_script", { p_token: body.token, p_content: body.content, p_expected: body.expected });
  if (error) {
    const status = error.code === "40001" ? 409 : error.code === "42501" ? 403 : 400;
    const msg = status === 409 ? "Naskah sudah diubah orang lain. Muat ulang halaman." : status === 403 ? "Tautan ini tidak bisa dipakai untuk mengedit." : "Naskah belum tersimpan.";
    return NextResponse.json({ error: msg }, { status });
  }
  return NextResponse.json({ ok: true, updated_at: data });
}
