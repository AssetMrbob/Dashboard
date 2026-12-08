import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { clientIp, createLimiter } from "@/lib/rate-limit";
import { originDitolak } from "@/lib/origin";
import { PEMOHON_COOKIE, rapikanEmail } from "@/lib/pemohon";

const limiter = createLimiter({ max: 12, windowMs: 15 * 60 * 1000 });
const optionalUrl = z.union([z.literal(""), z.url().max(2000).refine((url) => /^https?:\/\//i.test(url))]);
const schema = z.object({
  requester_name: z.string().trim().min(2).max(120),
  requester_email: z.email().max(200),
  requester_phone: z.string().trim().min(8).max(30),
  division: z.string().trim().min(2).max(80),
  title: z.string().trim().min(3).max(200),
  brief: z.string().trim().min(15).max(10000),
  request_type: z.string().trim().min(2).max(80),
  priority: z.enum(["normal", "tinggi", "mendesak"]),
  quantity: z.string().trim().max(100),
  deliverable: z.string().trim().min(2).max(300),
  purpose: z.string().trim().min(2).max(500),
  reference_url: optionalUrl,
  reference_file_url: optionalUrl,
  requested_deadline: z.union([z.literal(""), z.iso.date()]),
  website: z.string().max(0), // honeypot tersembunyi
});

export async function POST(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (originDitolak(request.headers.get("origin"), host)) return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  const ip = clientIp(request.headers);
  if (limiter.blocked(ip)) return NextResponse.json({ error: "Terlalu banyak request. Coba lagi 15 menit lagi." }, { status: 429 });
  limiter.fail(ip);
  if (Number(request.headers.get("content-length") ?? 0) > 30000) return NextResponse.json({ error: "Brief terlalu panjang." }, { status: 413 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Data form tidak valid." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Lengkapi semua kolom wajib dengan format yang benar." }, { status: 400 });
  const { website: _, requested_deadline, ...fields } = parsed.data;
  // Pemohon yang sudah masuk dengan email: email request selalu email itu (agar muncul di tracking-nya).
  const masuk = rapikanEmail(request.cookies.get(PEMOHON_COOKIE)?.value);
  if (masuk) fields.requester_email = masuk;
  void _;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = crypto.randomUUID();
  const { error } = await supabase.from("marketing_requests").insert({
    id, ...fields, requester_id: null, requested_deadline: requested_deadline || null,
  });
  if (error) {
    console.error("[public-request] insert failed", error.code);
    return NextResponse.json({ error: "Request belum terkirim. Coba lagi sebentar lagi." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
