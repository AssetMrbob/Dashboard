import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { presignUpload, r2Configured } from "@/lib/qc-r2";
import { QC_VIDEO_EXT, QC_VIDEO_MAX_BYTES, isVideoKey, safeVideoName, videoExt } from "@/lib/qc-video-key";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: noStore });

/** Minta link unggah ke R2. Browser lalu mengunggah langsung ke R2 (tidak lewat server Vercel). */
export async function POST(req: NextRequest) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return fail(401, "Sesi login tidak tersedia.");
  const { data: profile } = await db.from("profiles").select("active").eq("id", user.id).maybeSingle();
  if (!profile?.active) return fail(403, "Akses tidak tersedia.");
  if (!r2Configured()) return fail(503, "Penyimpanan video belum diaktifkan di server ini.");

  let body: { name?: unknown; size?: unknown };
  try { body = await req.json(); } catch { return fail(400, "Permintaan tidak valid."); }
  const name = typeof body.name === "string" ? body.name : "";
  const size = typeof body.size === "number" ? body.size : NaN;
  const ext = videoExt(name);
  if (!ext) return fail(400, "Format video harus .mp4, .mov, .m4v, atau .webm.");
  if (!Number.isFinite(size) || size <= 0) return fail(400, "Ukuran berkas tidak valid.");
  if (size > QC_VIDEO_MAX_BYTES) return fail(413, "Video maksimal 2 GB.");

  const key = `qc/${user.id}/${crypto.randomUUID()}-${safeVideoName(name)}`;
  if (!isVideoKey(key)) return fail(400, "Nama berkas tidak valid.");
  const contentType = QC_VIDEO_EXT[ext];
  const url = await presignUpload(key, contentType);
  if (!url) return fail(503, "Penyimpanan video belum diaktifkan di server ini.");
  return NextResponse.json({ key, url, contentType }, { headers: noStore });
}
