import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { presignPlayback } from "@/lib/qc-r2";
import { videoKeyFromUrl } from "@/lib/qc-video-key";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: noStore });

/**
 * Link putar sementara untuk video QC di R2. Izin dicek lewat RLS: hanya akun yang bisa
 * melihat putaran QC dengan link karya persis sama yang mendapat link putar.
 */
export async function GET(req: NextRequest) {
  const fileUrl = req.nextUrl.searchParams.get("url") ?? "";
  const key = videoKeyFromUrl(fileUrl);
  if (!key) return fail(400, "Link tidak memuat video R2.");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return fail(401, "Sesi login tidak tersedia.");
  const { data } = await db.from("qc_rounds").select("id").eq("file_url", fileUrl).limit(1).maybeSingle();
  if (!data) return fail(404, "Putaran QC tidak ditemukan untuk akun ini.");
  const url = await presignPlayback(key);
  if (!url) return fail(503, "Penyimpanan video belum diaktifkan di server ini.");
  return NextResponse.json({ url }, { headers: noStore });
}
