import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { clientIp, createLimiter } from "@/lib/rate-limit";
import { originDitolak } from "@/lib/origin";
import { PEMOHON_COOKIE, PEMOHON_MAX_AGE, rapikanEmail } from "@/lib/pemohon";

// Batas per IP: ganti email (masuk) lebih ketat daripada membaca daftar request sendiri.
const masukLimiter = createLimiter({ max: 20, windowMs: 15 * 60 * 1000 });
const bacaLimiter = createLimiter({ max: 120, windowMs: 15 * 60 * 1000 });

function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Daftar request milik email yang tersimpan di cookie perangkat ini. */
export async function GET(request: NextRequest) {
  const email = rapikanEmail(request.cookies.get(PEMOHON_COOKIE)?.value);
  if (!email) return NextResponse.json({ error: "Masukkan email dulu." }, { status: 401 });
  const ip = clientIp(request.headers);
  if (bacaLimiter.blocked(ip)) return NextResponse.json({ error: "Terlalu sering. Coba lagi 15 menit lagi." }, { status: 429 });
  bacaLimiter.fail(ip);
  const { data, error } = await db().rpc("requests_for_email", { p_email: email });
  if (error) {
    console.error("[pemohon] gagal memuat", error.code);
    return NextResponse.json({ error: "Request belum bisa dimuat. Coba lagi sebentar lagi." }, { status: 500 });
  }
  return NextResponse.json({ email, rows: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

/** { action: "masuk", email } menyimpan email di perangkat; { action: "keluar" } menghapusnya. */
export async function POST(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (originDitolak(request.headers.get("origin"), host)) return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 0) > 500) return NextResponse.json({ error: "Data terlalu panjang." }, { status: 413 });
  let body: { action?: unknown; email?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Data tidak valid." }, { status: 400 }); }
  if (body.action === "keluar") {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(PEMOHON_COOKIE);
    return res;
  }
  if (body.action !== "masuk") return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  const ip = clientIp(request.headers);
  if (masukLimiter.blocked(ip)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi 15 menit lagi." }, { status: 429 });
  masukLimiter.fail(ip);
  const email = rapikanEmail(body.email);
  if (!email) return NextResponse.json({ error: "Format email belum benar." }, { status: 400 });
  const res = NextResponse.json({ ok: true, email });
  res.cookies.set(PEMOHON_COOKIE, email, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: PEMOHON_MAX_AGE,
  });
  return res;
}
