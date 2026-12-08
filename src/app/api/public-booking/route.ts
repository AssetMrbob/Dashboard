import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { BOOKING_UNITS } from "@/lib/booking-v3";
import { clientIp, createLimiter } from "@/lib/rate-limit";
import { originDitolak } from "@/lib/origin";

const limiter = createLimiter({ max: 120, windowMs: 15 * 60 * 1000 });
/** Kode akses fungsi database dipegang server (bukan pengunjung). Bisa diganti lewat env PUBLIC_BOOKING_CODE. */
const serverCode = () => process.env.PUBLIC_BOOKING_CODE ?? "0808";
const unit = z.string().refine((value) => BOOKING_UNITS.some((item) => item.id === value));
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list"), from: z.iso.date(), to: z.iso.date() }),
  z.object({ action: z.literal("delete"), id: z.uuid(), name: z.string().trim().min(2).max(80) }),
  z.object({
    action: z.literal("create"),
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
      p_code: serverCode(), p_from: parsed.data.from, p_to: parsed.data.to,
    });
    if (error) return NextResponse.json({ error: "Jadwal belum dapat dimuat." }, { status: 500 });
    return NextResponse.json({ items: data ?? [] });
  }
  if (parsed.data.action === "delete") {
    // Riwayat tersimpan di dashboard tim dan bisa dipulihkan (keputusan Owner 8 Des).
    const { error } = await db.rpc("delete_public_take_booking", { p_code: serverCode(), p_id: parsed.data.id, p_name: parsed.data.name });
    if (error) return NextResponse.json({ error: "Booking belum terhapus. Muat ulang jadwal lalu coba lagi." }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  const value = parsed.data;
  const { data, error } = await db.rpc("create_public_take_booking", {
    p_code: serverCode(), p_name: value.name, p_location: value.location,
    p_purpose: value.purpose, p_start: value.start, p_end: value.end, p_units: value.units,
  });
  if (error) {
    const conflict = error.code === "23P01";
    return NextResponse.json({ error: conflict ? "Alat sudah dibooking pada jam tersebut." : "Booking belum tersimpan. Periksa tanggal, jam, dan alat." }, { status: conflict ? 409 : 400 });
  }
  return NextResponse.json({ ok: true, id: data }, { status: 201 });
}
