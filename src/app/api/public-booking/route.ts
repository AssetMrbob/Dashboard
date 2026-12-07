import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { BOOKING_UNITS } from "@/lib/booking-v3";
import { clientIp, createLimiter } from "@/lib/rate-limit";
import { originDitolak } from "@/lib/origin";

const limiter = createLimiter({ max: 120, windowMs: 15 * 60 * 1000 });
const code = z.string().regex(/^\d{4}$/);
const unit = z.string().refine((value) => BOOKING_UNITS.some((item) => item.id === value));
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list"), code, from: z.iso.date(), to: z.iso.date() }),
  z.object({
    action: z.literal("create"), code,
    name: z.string().trim().min(2).max(80),
    location: z.string().trim().min(1).max(120),
    purpose: z.string().trim().min(1).max(75),
    start: z.string().datetime({ offset: true }),
    end: z.string().datetime({ offset: true }),
    units: z.array(unit).min(1).max(7),
  }),
]);

export async function POST(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (originDitolak(request.headers.get("origin"), host)) return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  const ip = clientIp(request.headers);
  if (limiter.blocked(ip)) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi 15 menit lagi." }, { status: 429 });
  limiter.fail(ip);
  if (Number(request.headers.get("content-length") ?? 0) > 3000) return NextResponse.json({ error: "Data terlalu panjang." }, { status: 413 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Data tidak valid." }, { status: 400 }); }
  const parsed = input.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Periksa kembali data booking." }, { status: 400 });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  if (parsed.data.action === "list") {
    const { data, error } = await db.rpc("list_public_take_bookings", {
      p_code: parsed.data.code, p_from: parsed.data.from, p_to: parsed.data.to,
    });
    if (error) return NextResponse.json({ error: error.code === "42501" ? "Kode akses salah." : "Jadwal belum dapat dimuat." }, { status: error.code === "42501" ? 403 : 500 });
    return NextResponse.json({ items: data ?? [] });
  }
  const value = parsed.data;
  const { data, error } = await db.rpc("create_public_take_booking", {
    p_code: value.code, p_name: value.name, p_location: value.location,
    p_purpose: value.purpose, p_start: value.start, p_end: value.end, p_units: value.units,
  });
  if (error) {
    const conflict = error.code === "23P01";
    return NextResponse.json({ error: error.code === "42501" ? "Kode akses salah." : conflict ? "Alat sudah dibooking pada jam tersebut." : "Booking belum tersimpan. Periksa tanggal, jam, dan alat." }, { status: error.code === "42501" ? 403 : conflict ? 409 : 400 });
  }
  return NextResponse.json({ ok: true, id: data }, { status: 201 });
}
