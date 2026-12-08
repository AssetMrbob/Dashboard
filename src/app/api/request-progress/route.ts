import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { originDitolak } from "@/lib/origin";
import { REQUEST_STAGE_LABEL, REQUEST_STATUS_LABEL, REVIEW_STATUS_LABEL, requestStage, stageNeedsPic, type RequestStatus, type ReviewStatus } from "@/lib/requests";

/**
 * Simpan perubahan request (jadwal, status, crosscheck) lalu kirim email progres ke pemohon
 * dari timkontenmrbob@gmail.com (Gmail App Password di env GMAIL_APP_PASSWORD).
 * Gagal kirim email tidak membatalkan perubahan yang sudah tersimpan.
 */
const SENDER = "timkontenmrbob@gmail.com";
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), id: z.uuid(), status: z.enum(["dijadwalkan", "dikerjakan", "revisi", "selesai"]), expected: z.iso.datetime({ offset: true }).optional() }),
  z.object({ action: z.literal("plan"), id: z.uuid(), date: z.iso.date(), pic: z.uuid(), expected: z.iso.datetime({ offset: true }).optional() }),
  z.object({ action: z.literal("stage"), id: z.uuid(), stage: z.enum(["waiting", "progress", "revision", "dealdone", "canceled"]), pic: z.uuid().optional(), date: z.iso.date().optional(), note: z.string().max(2000).default(""), expected: z.iso.datetime({ offset: true }).optional() }),
  z.object({ action: z.literal("review"), id: z.uuid(), review: z.enum(["disetujui", "perlu_info", "ditolak"]), note: z.string().max(2000).default(""), expected: z.iso.datetime({ offset: true }).optional() }),
]);

const emailValid = (e: string | null | undefined) => !!e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

type Isi = { name: string; subject: string; badge: string; tone: "ok" | "info" | "warn" | "bad"; line: string; title: string; note: string; link: string };

async function kirim(to: string, isi: Isi) {
  const password = process.env.GMAIL_APP_PASSWORD;
  if (!password || !emailValid(to)) return false;
  const transporter = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: SENDER, pass: password.replace(/\s/g, "") } });
  await transporter.sendMail({ from: `Tim Konten Mr.BOB <${SENDER}>`, to: to.trim(), subject: isi.subject, text: emailTeks(isi), html: emailHtml(isi) });
  return true;
}

function emailTeks({ name, title, line, note, link }: Isi) {
  return `${sapaan(name)}\n\n${line}\n\nRequest: ${title}${note.trim() ? `\nCatatan tim: ${note.trim()}` : ""}\n\nPantau progres: ${link}\n\nTerima kasih,\nTim Konten Mr.BOB`;
}

/** "Halo Bayu," dari nama depan pemohon; tanpa nama menjadi "Halo,". */
const sapaan = (name: string) => { const depan = name.trim().split(/\s+/)[0] ?? ""; return depan ? `Halo ${depan},` : "Halo,"; };

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const TONE = { ok: ["#E7F6EC", "#1E7A3C"], info: ["#E8F0FE", "#1A56DB"], warn: ["#FFF4E0", "#9A5B00"], bad: ["#FDECEC", "#B42318"] } as const;

/** Email HTML sederhana dengan style inline (aman untuk Gmail, Outlook, dan aplikasi email di HP). */
function emailHtml({ name, badge, tone, line, title, note, link }: Isi) {
  const [bg, fg] = TONE[tone];
  const catatan = note.trim()
    ? `<tr><td style="padding:0 32px 20px"><div style="background:#F6F7F9;border-radius:10px;padding:14px 16px"><div style="font-size:12px;font-weight:600;color:#6B7280;margin-bottom:4px">Catatan tim</div><div style="font-size:14px;line-height:1.5;color:#111827;white-space:pre-wrap">${esc(note.trim())}</div></div></td></tr>`
    : "";
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(badge)}</title></head>
<body style="margin:0;padding:0;background:#F2F3F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F3F5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB">
<tr><td style="padding:22px 32px;border-bottom:1px solid #EEF0F3"><span style="font-size:15px;font-weight:700;letter-spacing:.2px">Tim Konten Mr.BOB</span><span style="font-size:13px;color:#6B7280"> · Update request</span></td></tr>
<tr><td style="padding:26px 32px 8px"><span style="display:inline-block;background:${bg};color:${fg};font-size:12px;font-weight:700;padding:5px 11px;border-radius:999px">${esc(badge)}</span></td></tr>
<tr><td style="padding:10px 32px 6px;font-size:20px;line-height:1.35;font-weight:700">${esc(title)}</td></tr>
<tr><td style="padding:6px 32px 20px;font-size:15px;line-height:1.6;color:#374151">${esc(sapaan(name))}<br>${esc(line)}</td></tr>
${catatan}
<tr><td style="padding:4px 32px 28px"><a href="${esc(link)}" style="display:inline-block;background:#111827;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:10px">Pantau progres request</a></td></tr>
<tr><td style="padding:16px 32px;background:#FAFAFB;border-top:1px solid #EEF0F3;font-size:12px;line-height:1.5;color:#6B7280">Email ini dikirim otomatis saat ada perubahan pada request kamu. Ada pertanyaan? Balas email ini.</td></tr>
</table></td></tr></table></body></html>`;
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
  const { data: before, error: readError } = await db.from("marketing_requests").select("id,title,requester_name,requester_email,status,review_status,pic_id,scheduled_date,updated_at").eq("id", v.id).single();
  if (readError || !before) return NextResponse.json({ error: "Request tidak ditemukan." }, { status: 404 });
  if (v.expected && Date.parse(before.updated_at) !== Date.parse(v.expected)) return NextResponse.json({ error: "Request berubah. Muat ulang data." }, { status: 409 });

  const link = `${request.nextUrl.origin}/tracking-request?r=${before.id}`;
  let subject = "", line = "", note = "", badge = "";
  let tone: Isi["tone"] = "info";
  if (v.action === "stage") {
    const from = requestStage(before);
    const replan = !!v.pic && !!v.date && (v.pic !== before.pic_id || v.date !== before.scheduled_date);
    if (from === v.stage && !replan) return NextResponse.json({ ok: true, emailSent: false, unchanged: true });
    const target: Record<string, RequestStatus> = { progress: "dikerjakan", revision: "revisi", dealdone: "selesai" };
    if (v.stage === "waiting") {
      const { data, error } = await db.from("marketing_requests").update({ status: "antrian", review_status: "menunggu" }).eq("id", before.id).eq("updated_at", before.updated_at).select("id").single();
      if (error || !data) return NextResponse.json({ error: "Gagal memindahkan request. Muat ulang data." }, { status: 409 });
      return NextResponse.json({ ok: true, emailSent: false });
    }
    if (v.stage === "canceled") {
      const { data, error } = await db.from("marketing_requests").update({ review_status: "ditolak", review_note: v.note, reviewed_by: userData.user.id, reviewed_at: new Date().toISOString() }).eq("id", before.id).eq("updated_at", before.updated_at).select("id").single();
      if (error || !data) return NextResponse.json({ error: "Gagal membatalkan request. Muat ulang data." }, { status: 409 });
      subject = `Request dibatalkan: ${before.title}`; badge = "Canceled"; tone = "bad"; note = v.note;
      line = "Mohon maaf, request kamu dibatalkan dan tidak dilanjutkan.";
    } else {
      // On Progress / Revision / Dealdone wajib punya PIC + tanggal pengerjaan.
      const needPlan = from === "waiting" || from === "canceled" || !before.pic_id || !before.scheduled_date || replan;
      if (stageNeedsPic(v.stage) && needPlan && (!v.pic || !v.date)) return NextResponse.json({ error: "Pilih PIC dan tanggal pengerjaan." }, { status: 400 });
      if (before.review_status !== "disetujui") {
        const { error } = await db.from("marketing_requests").update({ review_status: "disetujui", reviewed_by: userData.user.id, reviewed_at: new Date().toISOString() }).eq("id", before.id).eq("updated_at", before.updated_at);
        if (error) return NextResponse.json({ error: "Gagal memindahkan request. Muat ulang data." }, { status: 409 });
      }
      if (needPlan) {
        const { error } = await db.rpc("plan_marketing_request", { p_request: before.id, p_date: v.date!, p_pic: v.pic! });
        if (error) return NextResponse.json({ error: "PIC atau tanggal tidak valid." }, { status: 400 });
      }
      const { error } = await db.from("marketing_requests").update({ status: target[v.stage] }).eq("id", before.id);
      if (error) return NextResponse.json({ error: "Status gagal disimpan. Muat ulang data." }, { status: 409 });
      if (from === v.stage) return NextResponse.json({ ok: true, emailSent: false });
      badge = REQUEST_STAGE_LABEL[v.stage];
      tone = v.stage === "dealdone" ? "ok" : v.stage === "revision" ? "warn" : "info";
      subject = `Update request: ${badge}`;
      line = v.stage === "progress" ? `Request kamu sedang dikerjakan tim${v.date ? `, dijadwalkan ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date((v.date ?? "") + "T00:00:00+07:00"))}` : ""}.`
        : v.stage === "revision" ? "Request kamu sedang dalam tahap revisi."
        : "Request kamu sudah selesai dikerjakan (Dealdone).";
    }
  } else if (v.action === "plan") {
    if (before.status !== "antrian" && before.status !== "dijadwalkan") return NextResponse.json({ error: "Request tidak dapat dijadwalkan." }, { status: 409 });
    const { error } = await db.rpc("plan_marketing_request", { p_request: before.id, p_date: v.date, p_pic: v.pic });
    if (error) return NextResponse.json({ error: "Penjadwalan gagal." }, { status: 400 });
    if (before.status === "dijadwalkan") return NextResponse.json({ ok: true, emailSent: false });
    subject = `Request dijadwalkan: ${before.title}`;
    badge = "Dijadwalkan"; tone = "info";
    line = `Request kamu sudah dijadwalkan pada ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(v.date + "T00:00:00+07:00"))}.`;
  } else if (v.action === "status") {
    if (before.status === v.status) return NextResponse.json({ ok: true, emailSent: false, unchanged: true });
    const { data, error } = await db.from("marketing_requests").update({ status: v.status }).eq("id", before.id).eq("updated_at", before.updated_at).select("id").single();
    if (error || !data) return NextResponse.json({ error: "Status gagal disimpan. Muat ulang data." }, { status: 409 });
    const label = REQUEST_STATUS_LABEL[v.status as RequestStatus];
    subject = `Update request: ${label}`;
    badge = label; tone = v.status === "selesai" ? "ok" : v.status === "revisi" ? "warn" : "info";
    line = v.status === "selesai" ? "Request kamu sudah selesai dikerjakan." : `Status request kamu sekarang: ${label}.`;
  } else {
    if (before.review_status === v.review && !v.note.trim()) return NextResponse.json({ ok: true, emailSent: false, unchanged: true });
    const { data, error } = await db.from("marketing_requests").update({ review_status: v.review, review_note: v.note, reviewed_by: userData.user.id, reviewed_at: new Date().toISOString() }).eq("id", before.id).eq("updated_at", before.updated_at).select("id").single();
    if (error || !data) return NextResponse.json({ error: "Crosscheck gagal disimpan. Muat ulang data." }, { status: 409 });
    const label = REVIEW_STATUS_LABEL[v.review as ReviewStatus];
    subject = `Crosscheck request: ${label}`;
    badge = label; tone = v.review === "disetujui" ? "ok" : v.review === "perlu_info" ? "warn" : "bad";
    line = v.review === "disetujui" ? "Request kamu lolos crosscheck dan akan segera dijadwalkan."
      : v.review === "perlu_info" ? "Tim membutuhkan informasi tambahan untuk request kamu. Mohon balas email ini atau hubungi tim."
      : "Mohon maaf, request kamu belum dapat kami proses.";
    note = v.note;
  }

  let emailSent = false;
  try { emailSent = await kirim(before.requester_email, { name: before.requester_name ?? "", subject, badge, tone, line, title: before.title, note, link }); }
  catch (error) { console.error("[request-progress] email gagal", error); }
  return NextResponse.json({ ok: true, emailSent });
}
