import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { legacyRequests } from "@/lib/legacy-request-import";
import { originDitolak } from "@/lib/origin";

const LEGACY_CSV = "https://docs.google.com/spreadsheets/d/11rh-szHcxA9mdA4XmQ8R6lsWDQQba68FUhrucag2JQ0/export?format=csv&gid=451876461";

export async function POST(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (originDitolak(request.headers.get("origin"), host)) return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan login." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role,team_id,active").eq("id", user.id).single();
  const { data: marketing } = await supabase.from("teams").select("id").eq("slug", "marketing").single();
  if (!profile?.active || !marketing || !(profile.role === "super_admin" || (profile.role === "leader" && profile.team_id === marketing.id)))
    return NextResponse.json({ error: "Hanya leader Marketing yang boleh mengimpor antrean." }, { status: 403 });

  let items: ReturnType<typeof legacyRequests>;
  try {
    const response = await fetch(LEGACY_CSV, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    items = legacyRequests(await response.text());
  } catch {
    return NextResponse.json({ error: "Sheet lama tidak bisa dibaca saat ini." }, { status: 502 });
  }

  const { data: existing, error: readError } = await supabase.from("marketing_requests")
    .select("id,external_id,status,review_status,reviewed_at,scheduled_date")
    .eq("external_source", "sheet_2026");
  if (readError) return NextResponse.json({ error: "Gagal memeriksa request yang sudah diimpor." }, { status: 500 });
  const known = new Map((existing ?? []).map((r) => [r.external_id, r]));
  const deleted = await supabase.rpc("deleted_legacy_request_ids");
  if(deleted.error)return NextResponse.json({error:"Daftar request yang dihapus belum dapat diperiksa."},{status:500});
  const tombstones=new Set((deleted.data??[]) as string[]);
  const fresh = items.filter((r) => !known.has(r.external_id)&&!tombstones.has(r.external_id));
  if (fresh.length) {
    const { error } = await supabase.from("marketing_requests").insert(fresh);
    if (error) {
      console.error("[request-import] insert failed", error.code);
      return NextResponse.json({ error: "Impor gagal disimpan." }, { status: 500 });
    }
  }

  // Perbaiki impor lama yang belum disentuh leader. Jangan timpa review atau jadwal baru.
  const stale = items.filter((item) => {
    const row = known.get(item.external_id);
    return row && row.status === "antrian" && row.review_status === "menunggu" &&
      !row.reviewed_at && !row.scheduled_date;
  });
  let updated = 0;
  for (let i = 0; i < stale.length; i += 5) {
    const batch = await Promise.all(stale.slice(i, i + 5).map(async (item) => {
      const row = known.get(item.external_id)!;
      const { data, error } = await supabase.from("marketing_requests").update({
        status: item.status, legacy_pic_name: item.legacy_pic_name, received_on: item.received_on,
        result_url: item.result_url,
        ...(item.created_at ? { created_at: item.created_at } : {}),
      }).eq("id", row.id).eq("status", "antrian").eq("review_status", "menunggu")
        .is("reviewed_at", null).is("scheduled_date", null).select("id");
      return { count: data?.length ?? 0, error };
    }));
    const failed = batch.find((result) => result.error);
    if (failed?.error) {
      console.error("[request-import] update failed", failed.error.code);
      return NextResponse.json({ error: "Sebagian riwayat belum tersinkron. Coba lagi." }, { status: 500 });
    }
    updated += batch.reduce((sum, result) => sum + result.count, 0);
  }
  return NextResponse.json({ imported: fresh.length, updated, total: items.length,
    completed: items.filter((item) => item.status === "selesai").length });
}
