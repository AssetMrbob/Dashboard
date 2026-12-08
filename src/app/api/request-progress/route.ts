import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { originDitolak } from "@/lib/origin";
import { REQUEST_STATUS_LABEL, REVIEW_STATUS_LABEL, type RequestStatus, type ReviewStatus } from "@/lib/requests";

/**
 * Simpan perubahan request (jadwal, status, crosscheck) lalu kirim email progres ke pemohon
 * dari timkontenmrbob@gmail.com (Gmail App Password di env GMAIL_APP_PASSWORD).
 * Gagal kirim email tidak membatalkan perubahan yang sudah tersimpan.
 */
const SENDER = "timkontenmrbob@gmail.com";
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), id: z.uuid(), status: z.enum(["dijadwalkan", "dikerjakan", "revisi", "selesai"]), expected: z.iso.datetime({ offset: true }).optional() }),
  z.object({ action: z.literal("plan"), id: z.uuid(), date: z.iso.date(), pic: z.uuid(), expected: z.iso.datetime({ offset: true }).optional() }),
  z.object({ action: z.literal("review"), id: z.uuid(), review: z.enum(["disetujui", "perlu_info", "ditolak"]), note: z.string().max(2000).default(""), expected: z.iso.datetime({ offset: true }).optional() }),
]);

const emailValid = (e: string | null | undefined) => !!e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

async function kirim(to: string, subject: string, text: string) {
  const password = process.env.GMAIL_APP_PASSWORD;
  if (!password || !emailValid(to)) return false;
  const transporter = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: SENDER, pass: password.replace(/\s/g, "") } });
  await transporter.sendMail({ from: `Tim Konten Mr.BOB <${SENDER}>`, to: to.trim(), subject, text });
  return true;
}

function isiEmail(title: string, line: string, note: string, link: string) {
  return `Halo,\n\n${line}\n\nRequest: ${title}${note.trim() ? `\nCatatan tim: ${note.trim()}` : ""}\n\nPantau progres: ${link}\n\nTerima kasih,\nTim Konten Mr.BOB`;
}

export async function POST(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (originDitolak(request.headers.get("origin"), host)) return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 0) > 4000) return NextResponse.json({ error: "Data terlalu panjang." }, { status: 413 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Data tidak valid." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  const v = parsed.data;
  const db = await createClient();
  const { data: userData } = await db.auth.getUser();
  if (!userData.user) return NextResponse.json({ error: "Masuk dahulu." }, { status: 401 });
  const { data: allowed, error: permissionError } = await db.rpc("can_manage_marketing_requests");
  if (permissionError || !allowed) return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  const { data: before, error: readError } = await db.from("marketing_requests").select("id,title,requester_email,status,review_status,updated_at").eq("id", v.id).single();
  if (readError || !before) return NextResponse.json({ error: "Request tidak ditemukan." }, { status: 404 });
  if (v.expected && Date.parse(before.updated_at) !== Date.parse(v.expected)) return NextResponse.json({ error: "Request berubah. Muat ulang data." }, { status: 409 });

  const link = `${request.nextUrl.origin}/tracking-request?r=${before.id}`;
  let subject = "", line = "", note = "";
  if (v.action === "plan") {
    if (before.status !== "antrian" && before.status !== "dijadwalkan") return NextResponse.json({ error: "Request tidak dapat dijadwalkan." }, { status: 409 });
    const { error } = await db.rpc("plan_marketing_request", { p_request: before.id, p_date: v.date, p_pic: v.pic });
    if (error) return NextResponse.json({ error: "Penjadwalan gagal." }, { status: 400 });
    if (before.status === "dijadwalkan") return NextResponse.json({ ok: true, emailSent: false });
    subject = `Request dijadwalkan: ${before.title}`;
    line = `Request kamu sudah dijadwalkan pada ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(v.date + "T00:00:00+07:00"))}.`;
  } else if (v.action === "status") {
    if (before.status === v.status) return NextResponse.json({ ok: true, emailSent: false, unchanged: true });
    const { data, error } = await db.from("marketing_requests").update({ status: v.status }).eq("id", before.id).eq("updated_at", before.updated_at).select("id").single();
    if (error || !data) return NextResponse.json({ error: "Status gagal disimpan. Muat ulang data." }, { status: 409 });
    const label = REQUEST_STATUS_LABEL[v.status as RequestStatus];
    subject = `Update request: ${label}`;
    line = v.status === "selesai" ? "Request kamu sudah selesai dikerjakan." : `Status request kamu sekarang: ${label}.`;
  } else {
    if (before.review_status === v.review && !v.note.trim()) return NextResponse.json({ ok: true, emailSent: false, unchanged: true });
    const { data, error } = await db.from("marketing_requests").update({ review_status: v.review, review_note: v.note, reviewed_by: userData.user.id, reviewed_at: new Date().toISOString() }).eq("id", before.id).eq("updated_at", before.updated_at).select("id").single();
    if (error || !data) return NextResponse.json({ error: "Crosscheck gagal disimpan. Muat ulang data." }, { status: 409 });
    const label = REVIEW_STATUS_LABEL[v.review as ReviewStatus];
    subject = `Crosscheck request: ${label}`;
    line = v.review === "disetujui" ? "Request kamu lolos crosscheck dan akan segera dijadwalkan."
      : v.review === "perlu_info" ? "Tim membutuhkan informasi tambahan untuk request kamu. Mohon balas email ini atau hubungi tim."
      : "Mohon maaf, request kamu belum dapat kami proses.";
    note = v.note;
  }

  let emailSent = false;
  try { emailSent = await kirim(before.requester_email, subject, isiEmail(before.title, line, note, link)); }
  catch (error) { console.error("[request-progress] email gagal", error); }
  return NextResponse.json({ ok: true, emailSent });
}
